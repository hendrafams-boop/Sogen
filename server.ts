import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client (Interactions API)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {'User-Agent': 'aistudio-build'},
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {'User-Agent': 'aistudio-build'},
  },
});

function extractApiError(err: unknown): {status: number; message: string} {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('API key')) {
    return {
      status: 403,
      message: 'Kunci API Gemini belum aktif atau tidak valid. Silakan periksa pengaturan Secrets pada AI Studio.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Kuota permintaan AI sedang penuh. Mohon tunggu sebentar lalu coba lagi.',
    };
  }
  return {
    status: 500,
    message: 'Layanan AI sedang mengalami gangguan sementara. Silakan coba lagi beberapa saat.',
  };
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < retries) {
        await new Promise((r) => setTimeout(r, 500 * (i + 1)));
      }
    }
  }
  throw lastErr;
}

const app = express();
app.use(express.json({limit: '12mb'}));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ok: true, service: 'SocialGen Pro API'});
});

// 1. Generate Social Content (Caption, Variations, Hashtags, CTA, Video Script, Optimal Time)
app.post('/api/generate-content', async (req, res) => {
  try {
    const {
      title,
      description,
      postType,
      mediaType,
      aspectRatio,
      platforms,
      tone,
      language = 'id',
      brandName,
    } = req.body ?? {};

    if (!title || typeof title !== 'string' || title.trim().length === 0 || title.length > 100) {
      res.status(400).json({error: 'Judul wajib diisi (maksimal 100 karakter).'});
      return;
    }
    if (!description || typeof description !== 'string' || description.trim().length === 0 || description.length > 500) {
      res.status(400).json({error: 'Deskripsi wajib diisi (maksimal 500 karakter).'});
      return;
    }

    const targetLang = language === 'en' ? 'English' : 'Bahasa Indonesia (natural, relevan dengan pasar & UMKM Indonesia)';
    const platformList = Array.isArray(platforms) && platforms.length > 0 ? platforms.join(', ') : 'Instagram Feed, TikTok';

    const promptText = `Buatkan paket konten media sosial lengkap untuk:
- Brand/Toko: ${brandName || 'Bisnis Lokal'}
- Judul/Topik: ${title.trim()}
- Deskripsi: ${description.trim()}
- Kategori Post: ${postType || 'Iklan/Promosi'}
- Format Media: ${mediaType || 'image'} (${aspectRatio || '1:1'})
- Platform Target: ${platformList}
- Gaya Bahasa (Tone): ${tone || 'Casual'}
- Bahasa Output: ${targetLang}

Pastikan CTA sesuai jenis post, hashtag 6-10 buah yang relevan untuk audiens Indonesia, skrip video ringkas 3 babak (Hook 0-3s, Isi 3-20s, CTA 20-30s), 3 variasi caption untuk A/B testing, rekomendasi waktu posting terbaik dalam WIB, serta headline singkat 4-7 kata untuk text overlay visual.`;

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'Anda adalah Senior Social Media Strategist & Copywriter spesialis UMKM, kreator, dan digital marketing Indonesia. Hasilkan copy yang tajam, autentik, bebas klise berlebihan, dan sesuai aturan karakter tiap platform.',
        input: promptText,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              caption: {type: 'string', description: 'Caption utama siap posting'},
              captionVariations: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    angle: {type: 'string'},
                    text: {type: 'string'},
                  },
                  required: ['angle', 'text'],
                },
              },
              hashtags: {
                type: 'array',
                items: {type: 'string'},
              },
              cta: {type: 'string'},
              visualOverlayHeadline: {type: 'string'},
              videoScript: {type: 'string'},
              bestPostingTimes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    platform: {type: 'string'},
                    windowWib: {type: 'string'},
                    reason: {type: 'string'},
                  },
                  required: ['platform', 'windowWib', 'reason'],
                },
              },
            },
            required: [
              'caption',
              'captionVariations',
              'hashtags',
              'cta',
              'visualOverlayHeadline',
              'videoScript',
              'bestPostingTimes',
            ],
          },
        },
      })
    );

    const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
    res.json(parsed);
  } catch (err) {
    const mapped = extractApiError(err);
    res.status(mapped.status).json({error: mapped.message});
  }
});

// 2. Trend Analyzer Indonesia (Google Search Grounding)
app.get('/api/trending-topics', async (req, res) => {
  try {
    const niche = typeof req.query.niche === 'string' && req.query.niche.trim() ? req.query.niche.trim() : 'UMKM, kuliner, fashion, dan bisnis digital Indonesia';
    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'Riset topik dan tren media sosial yang sedang ramai di Indonesia saat ini menggunakan pencarian web. Berikan ringkasan yang praktis untuk kreator dan UMKM dalam Bahasa Indonesia.',
        input: `Apa 5 topik atau format konten yang sedang tren di media sosial Indonesia saat ini untuk niche: ${niche}? Untuk setiap tren, berikan judul ide konten, alasan relevan, dan contoh hashtag yang cocok.`,
        tools: [{type: 'google_search'}],
        store: false,
      })
    );

    const sources: Array<{url: string; title?: string}> = [];
    for (const step of interaction.steps ?? []) {
      if (step.type === 'model_output') {
        for (const block of step.content ?? []) {
          if (block.type === 'text') {
            for (const ann of block.annotations ?? []) {
              if (ann.type === 'url_citation' && ann.url) {
                sources.push({url: ann.url, title: ann.title});
              }
            }
          }
        }
      }
    }

    res.json({
      summary: interaction.output_text ?? '',
      sources,
      niche,
    });
  } catch (err) {
    const mapped = extractApiError(err);
    res.status(mapped.status).json({error: mapped.message});
  }
});

// 3. Indonesian Voice-Over Generator (Gemini 3.8 Flash Lite TTS)
app.post('/api/generate-voiceover', async (req, res) => {
  try {
    const {text, voice = 'Kore', style = 'Energetic and warm Indonesian content creator'} = req.body ?? {};
    if (!text || typeof text !== 'string' || text.trim().length === 0 || text.length > 1500) {
      res.status(400).json({error: 'Teks skrip voice-over wajib diisi (maksimal 1500 karakter).'});
      return;
    }

    const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
    const selectedVoice = allowedVoices.includes(voice) ? voice : 'Kore';

    const interaction = await withRetry(() =>
      audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: text.trim(),
            annotations: [
              {
                type: 'speech_metadata',
                style: typeof style === 'string' ? style : 'Natural Indonesian voiceover',
              },
            ],
          },
        ],
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [
            {
              language: 'id-ID',
              voice: selectedVoice,
            },
          ],
        },
        store: false,
      })
    );

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({error: 'Audio voice-over tidak berhasil dibuat oleh layanan AI.'});
      return;
    }

    res.json({
      audioDataUrl: `data:${audio.mime_type || 'audio/wav'};base64,${audio.data}`,
      voice: selectedVoice,
    });
  } catch (err) {
    const mapped = extractApiError(err);
    res.status(mapped.status).json({error: mapped.message});
  }
});

// 4. Unified Inbox AI Reply Suggestion
app.post('/api/ai-reply-suggestion', async (req, res) => {
  try {
    const {platform, authorHandle, commentText, brandName} = req.body ?? {};
    if (!commentText || typeof commentText !== 'string') {
      res.status(400).json({error: 'Komentar tidak boleh kosong.'});
      return;
    }

    const interaction = await withRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'Tulis balasan komentar media sosial yang ramah, singkat, profesional, dan mendorong konversi untuk bisnis di Indonesia.',
        input: `Brand: ${brandName || 'Toko Kami'}\nPlatform: ${platform || 'Instagram'}\nKomentar dari ${authorHandle || 'pelanggan'}: "${commentText}"\nBerikan 1 balasan siap kirim (maks 200 karakter).`,
        store: false,
      })
    );

    res.json({reply: interaction.output_text?.trim() || ''});
  } catch (err) {
    const mapped = extractApiError(err);
    res.status(mapped.status).json({error: mapped.message});
  }
});

// 5. Upload Media Metadata Validation
app.post('/api/upload-media', (req, res) => {
  const {fileName, mimeType, sizeBytes} = req.body ?? {};
  if (!fileName || !mimeType) {
    res.status(400).json({error: 'Metadata file media tidak lengkap.'});
    return;
  }
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'];
  if (!allowed.includes(mimeType)) {
    res.status(400).json({error: 'Format media harus JPG, PNG, WebP, MP4, MOV, atau WebM.'});
    return;
  }
  if (typeof sizeBytes === 'number' && sizeBytes > 100 * 1024 * 1024) {
    res.status(400).json({error: 'Ukuran file maksimal 100MB.'});
    return;
  }
  res.json({
    accepted: true,
    fileName,
    mimeType,
    mediaKind: mimeType.startsWith('video/') ? 'video' : 'image',
  });
});

// 6. Schedule Post Validation
app.post('/api/schedule-post', (req, res) => {
  const {scheduledAt, platforms} = req.body ?? {};
  if (!Array.isArray(platforms) || platforms.length === 0) {
    res.status(400).json({error: 'Pilih minimal 1 platform media sosial.'});
    return;
  }
  if (scheduledAt) {
    const dt = new Date(scheduledAt);
    if (Number.isNaN(dt.getTime())) {
      res.status(400).json({error: 'Format jadwal tanggal dan waktu tidak valid.'});
      return;
    }
  }
  res.json({
    validated: true,
    scheduledAt: scheduledAt || new Date().toISOString(),
    platforms,
  });
});

// 7. Post Analytics Benchmark
app.get('/api/analytics/:postId', (req, res) => {
  const views = Number(req.query.views || 0);
  const likes = Number(req.query.likes || 0);
  const comments = Number(req.query.comments || 0);
  const shares = Number(req.query.shares || 0);
  const engagementRate = views > 0 ? Number((((likes + comments + shares) / views) * 100).toFixed(2)) : 0;
  res.json({
    postId: req.params.postId,
    engagementRate,
    benchmarkId: engagementRate >= 4.5 ? 'Di atas rata-rata UMKM Indonesia (3.2%)' : 'Peluang optimasi Hook 3 detik pertama',
  });
});

// 8. Connect Social Account OAuth Readiness
app.post('/api/connect-account', (req, res) => {
  const {platform, handle, accountName} = req.body ?? {};
  if (!['instagram', 'facebook', 'tiktok', 'threads'].includes(platform)) {
    res.status(400).json({error: 'Platform tidak didukung.'});
    return;
  }
  if (!handle || !accountName) {
    res.status(400).json({error: 'Nama akun dan handle wajib diisi.'});
    return;
  }
  const hasMetaCreds = Boolean(process.env.META_APP_ID && process.env.META_APP_SECRET);
  const hasTiktokCreds = Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);
  const oauthConfigured = platform === 'tiktok' ? hasTiktokCreds : hasMetaCreds;
  res.json({
    platform,
    handle,
    accountName,
    oauthConfigured,
    mode: oauthConfigured ? 'oauth_ready' : 'workspace_channel',
  });
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {server: httpServer},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SocialGen Pro server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
