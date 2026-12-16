import React, {useState} from 'react';
import {ArrowRight, ExternalLink, Loader2, Mic, RefreshCw, Search, TrendingUp} from 'lucide-react';

interface TrendAiViewProps {
  onUseTrendIdea: (title: string, description: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const QUICK_NICHES = [
  'Kuliner & F&B UMKM',
  'Fashion & Hijab Lokal',
  'Skincare & Kecantikan',
  'Produk Digital & Edukasi',
  'Islami & Ramadan',
];

export const TrendAiView: React.FC<TrendAiViewProps> = ({onUseTrendIdea, onNotify}) => {
  const [niche, setNiche] = useState('Kuliner & F&B UMKM');
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [trendResult, setTrendResult] = useState<{
    summary: string;
    sources: Array<{url: string; title?: string}>;
  } | null>(null);
  const [trendError, setTrendError] = useState<string | null>(null);

  // Standalone Voice-over studio
  const [scriptInput, setScriptInput] = useState(
    'Halo Sobat UMKM! Lagi cari kopi susu gula aren yang creamy tapi harganya ramah di kantong? Cobain paket hemat kami hari ini, beli 2 gratis 1 khusus pemesanan lewat link di bio!'
  );
  const [voice, setVoice] = useState('Kore');
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');

  const scanTrends = async (targetNiche = niche) => {
    setLoadingTrends(true);
    setTrendError(null);
    try {
      const res = await fetch(`/api/trending-topics?niche=${encodeURIComponent(targetNiche)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat tren Indonesia.');
      }
      setTrendResult({summary: data.summary, sources: data.sources || []});
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal terhubung ke layanan riset tren.';
      setTrendError(msg);
      onNotify('error', msg);
    } finally {
      setLoadingTrends(false);
    }
  };

  const generateVoice = async () => {
    setLoadingAudio(true);
    try {
      const res = await fetch('/api/generate-voiceover', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({text: scriptInput, voice}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat audio.');
      setAudioUrl(data.audioDataUrl);
      onNotify('success', 'Audio voice-over berhasil dibuat.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat suara.');
    } finally {
      setLoadingAudio(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Trend Analyzer Indonesia */}
      <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
          <TrendingUp className="h-5 w-5 text-emerald-600" />
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Trend Analyzer Indonesia (Live Search)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pindai topik viral & format konten terhangat di Indonesia sesuai niche bisnis Anda.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {QUICK_NICHES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setNiche(item);
                scanTrends(item);
              }}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                niche === item
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="Masukkan industri atau topik riset..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={loadingTrends}
            onClick={() => scanTrends()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
          >
            {loadingTrends ? <Loader2 className="h-4 w-4 animate-spin" /> : <TrendingUp className="h-4 w-4" />}
            Pindai Tren
          </button>
        </div>

        {trendError && (
          <div className="mt-4 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
            {trendError}{' '}
            <button type="button" onClick={() => scanTrends()} className="underline font-semibold ml-2">
              <RefreshCw className="inline h-3 w-3 mr-0.5" /> Coba Lagi
            </button>
          </div>
        )}

        {trendResult ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-line">
              {trendResult.summary}
            </div>

            {trendResult.sources.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">Sumber Referensi Web:</p>
                <div className="flex flex-wrap gap-2">
                  {trendResult.sources.slice(0, 6).map((src, i) => (
                    <a
                      key={i}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {src.title || new URL(src.url).hostname}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onUseTrendIdea(
                  `Konten Tren: ${niche}`.slice(0, 100),
                  trendResult.summary.slice(0, 480)
                )
              }
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-emerald-600 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
            >
              <span>Bawa Hasil Riset ke Studio Konten</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Klik &ldquo;Pindai Tren&rdquo; untuk membaca isu viral terbaru di Indonesia
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Didukung pencarian web real-time agar ide konten Anda selalu relevan hari ini.
            </p>
          </div>
        )}
      </section>

      {/* Indonesian TTS Voice-Over Studio */}
      <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
          <Mic className="h-5 w-5 text-emerald-600" />
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Studio Voice-Over ID</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ubah naskah video menjadi narasi audio Bahasa Indonesia siap pakai.
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Pilih Karakter Suara
            </label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
            >
              <option value="Kore">Kore — Ramah & Jelas</option>
              <option value="Puck">Puck — Energik & Cepat</option>
              <option value="Zephyr">Zephyr — Tenang & Edukatif</option>
              <option value="Charon">Charon — Tegas & Informatif</option>
              <option value="Fenrir">Fenrir — Berat & Berwibawa</option>
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <label htmlFor="standalone-tts">Naskah Narasi</label>
              <span className="font-mono-num text-slate-400">{scriptInput.length}/1500</span>
            </div>
            <textarea
              id="standalone-tts"
              rows={5}
              maxLength={1500}
              value={scriptInput}
              onChange={(e) => setScriptInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
            />
          </div>

          <button
            type="button"
            disabled={loadingAudio}
            onClick={generateVoice}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {loadingAudio ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
            Buat Audio Voice-Over (.WAV)
          </button>

          {audioUrl && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950 space-y-2">
              <audio controls src={audioUrl} className="w-full" />
              <a
                href={audioUrl}
                download="socialgen-narasi.wav"
                className="block text-center text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                Unduh File Audio (.wav)
              </a>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
