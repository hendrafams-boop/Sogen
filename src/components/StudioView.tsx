import React, {useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Mic,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  FILTER_PRESETS,
  PLATFORM_SPECS,
  POST_TYPES,
  STUDIO_TEMPLATES,
  TONE_OPTIONS,
} from '../constants';
import {exportVisualAsPng} from '../lib/canvasExporter';
import type {
  AspectRatio,
  BrandKitRecord,
  CaptionVariation,
  ConnectedAccountRecord,
  Language,
  MediaType,
  PostingTimeSuggestion,
  PostStatus,
  PostType,
  SocialPlatformId,
  SocialPostRecord,
  ToneType,
} from '../types';
import {HelpTip} from './HelpTooltip';

export interface StudioDraftState {
  editingId?: string;
  title: string;
  description: string;
  postType: PostType;
  mediaType: MediaType;
  aspectRatio: AspectRatio;
  platforms: SocialPlatformId[];
  tone: ToneType;
  caption: string;
  captionVariations: CaptionVariation[];
  hashtags: string[];
  cta: string;
  templateId: string;
  textOverlay: string;
  filterPreset: string;
  videoScript: string;
  productTag: string;
  scheduledAt: string;
  bestPostingTimes: PostingTimeSuggestion[];
}

interface StudioViewProps {
  draft: StudioDraftState;
  setDraft: React.Dispatch<React.SetStateAction<StudioDraftState>>;
  brandKit: BrandKitRecord;
  accounts: ConnectedAccountRecord[];
  language: Language;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onSavePost: (payload: Omit<SocialPostRecord, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<string>;
  onSaveTemplate: (tpl: {
    name: string;
    postType: string;
    tone: string;
    templateStyle: string;
    captionTemplate: string;
    hashtagSet: string[];
  }) => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const StudioView: React.FC<StudioViewProps> = ({
  draft,
  setDraft,
  brandKit,
  accounts,
  language,
  isAuthenticated,
  onRequireAuth,
  onSavePost,
  onSaveTemplate,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string>('');
  const [uploadedFileKind, setUploadedFileKind] = useState<'image' | 'video' | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [previewPlatform, setPreviewPlatform] = useState<SocialPlatformId>(draft.platforms[0] || 'instagram_feed');
  const [activeEditorTab, setActiveEditorTab] = useState<'copy' | 'visual' | 'audio'>('copy');

  const [newTagInput, setNewTagInput] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || 'default-local');
  const [publishMode, setPublishMode] = useState<'now' | 'schedule' | 'review'>('now');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [copiedCopy, setCopiedCopy] = useState(false);

  // Voice-over state
  const [voiceName, setVoiceName] = useState<'Kore' | 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir'>('Kore');
  const [generatingAudio, setGeneratingAudio] = useState(false);
  const [audioDataUrl, setAudioDataUrl] = useState<string>('');
  const [audioError, setAudioError] = useState<string | null>(null);

  const activeTemplate = useMemo(
    () => STUDIO_TEMPLATES.find((t) => t.id === draft.templateId) || STUDIO_TEMPLATES[0],
    [draft.templateId]
  );

  const activeFilterCss = useMemo(
    () => FILTER_PRESETS.find((f) => f.id === draft.filterPreset)?.cssFilter || 'none',
    [draft.filterPreset]
  );

  const previewSpec = useMemo(
    () => PLATFORM_SPECS.find((p) => p.id === previewPlatform) || PLATFORM_SPECS[0],
    [previewPlatform]
  );

  const fullCaptionPreview = useMemo(() => {
    const tags = draft.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ');
    return [draft.caption, draft.cta, tags].filter(Boolean).join('\n\n');
  }, [draft.caption, draft.cta, draft.hashtags]);

  const isCaptionOverLimit = fullCaptionPreview.length > previewSpec.maxCaptionChars;

  const handleFileUpload = async (file: File) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'];
    if (!allowed.includes(file.type)) {
      onNotify('error', 'Format file tidak didukung. Gunakan JPG, PNG, WebP, MP4, MOV, atau WebM.');
      return;
    }

    try {
      const res = await fetch('/api/upload-media', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({fileName: file.name, mimeType: file.type, sizeBytes: file.size}),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify('error', data.error || 'Gagal memvalidasi media.');
        return;
      }
    } catch {
      // Allow local offline preview even when offline
    }

    if (uploadedFileUrl) URL.revokeObjectURL(uploadedFileUrl);
    const url = URL.createObjectURL(file);
    const kind = file.type.startsWith('video/') ? 'video' : 'image';
    setUploadedFileUrl(url);
    setUploadedFileKind(kind);
    setUploadedFileName(file.name);
    setDraft((prev) => ({
      ...prev,
      mediaType: kind,
    }));
  };

  const togglePlatform = (id: SocialPlatformId) => {
    setDraft((prev) => {
      const exists = prev.platforms.includes(id);
      const next = exists ? prev.platforms.filter((p) => p !== id) : [...prev.platforms, id];
      if (next.length === 0) return prev;
      const spec = PLATFORM_SPECS.find((p) => p.id === id);
      const nextRatio = !exists && spec ? spec.recommendedRatio : prev.aspectRatio;
      const nextMediaType: MediaType = !exists && spec?.supportsVideoOnly ? 'video' : prev.mediaType;
      return {
        ...prev,
        platforms: next,
        aspectRatio: nextRatio,
        mediaType: nextMediaType,
      };
    });
    if (!draft.platforms.includes(id)) {
      setPreviewPlatform(id);
    }
  };

  const handleGenerateAI = async () => {
    if (!draft.title.trim() || !draft.description.trim()) {
      setGenerateError('Mohon isi Judul dan Deskripsi Singkat terlebih dahulu.');
      return;
    }
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await fetch('/api/generate-content', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          title: draft.title,
          description: draft.description,
          postType: draft.postType,
          mediaType: draft.mediaType,
          aspectRatio: draft.aspectRatio,
          platforms: draft.platforms.map((id) => PLATFORM_SPECS.find((p) => p.id === id)?.label || id),
          tone: draft.tone,
          language,
          brandName: brandKit.brandName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghasilkan konten AI.');
      }

      setDraft((prev) => ({
        ...prev,
        caption: data.caption || prev.caption,
        captionVariations: Array.isArray(data.captionVariations) ? data.captionVariations : [],
        hashtags: Array.isArray(data.hashtags)
          ? data.hashtags.map((h: string) => (h.startsWith('#') ? h : `#${h}`)).slice(0, 10)
          : prev.hashtags,
        cta: data.cta || prev.cta,
        textOverlay: data.visualOverlayHeadline || prev.title,
        videoScript: data.videoScript || prev.videoScript,
        bestPostingTimes: Array.isArray(data.bestPostingTimes) ? data.bestPostingTimes : [],
      }));
      onNotify('success', 'Konten AI berhasil dibuat dan siap diedit.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal terhubung ke layanan AI.';
      setGenerateError(msg);
      onNotify('error', msg);
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateVoiceOver = async () => {
    const scriptText = draft.videoScript.trim() || `${draft.title}. ${draft.description}. ${draft.cta}`;
    if (!scriptText) {
      setAudioError('Tulis skrip atau deskripsi terlebih dahulu untuk diubah menjadi suara.');
      return;
    }
    setGeneratingAudio(true);
    setAudioError(null);
    try {
      const res = await fetch('/api/generate-voiceover', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          text: scriptText.slice(0, 1400),
          voice: voiceName,
          style: 'Natural, engaging Indonesian social media creator voiceover',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat voice-over.');
      }
      setAudioDataUrl(data.audioDataUrl);
      onNotify('success', 'Voice-over Bahasa Indonesia berhasil dibuat.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Layanan voice-over sedang sibuk.';
      setAudioError(msg);
      onNotify('error', msg);
    } finally {
      setGeneratingAudio(false);
    }
  };

  const handleConfirmPublish = async () => {
    if (!isAuthenticated) {
      setShowConfirmModal(false);
      onRequireAuth();
      return;
    }

    setSavingPost(true);
    try {
      const targetStatus: PostStatus =
        publishMode === 'schedule' ? 'scheduled' : publishMode === 'review' ? 'in_review' : 'published';

      if (publishMode === 'schedule') {
        const schedRes = await fetch('/api/schedule-post', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({scheduledAt: draft.scheduledAt, platforms: draft.platforms}),
        });
        const schedJson = await schedRes.json();
        if (!schedRes.ok) {
          throw new Error(schedJson.error || 'Jadwal tidak valid.');
        }
      }

      await onSavePost(
        {
          title: draft.title || 'Konten Tanpa Judul',
          description: draft.description || 'Deskripsi konten media sosial',
          postType: draft.postType,
          mediaType: draft.mediaType,
          aspectRatio: draft.aspectRatio,
          platforms: draft.platforms,
          caption: draft.caption,
          hashtags: draft.hashtags,
          cta: draft.cta,
          tone: draft.tone,
          templateId: draft.templateId,
          textOverlay: draft.textOverlay,
          filterPreset: draft.filterPreset,
          visualPresetUrl: activeTemplate.imageUrl,
          isAiVisual: !uploadedFileUrl,
          videoScript: draft.videoScript,
          productTag: draft.productTag,
          scheduledAt: draft.scheduledAt,
          status: targetStatus,
          views: 0,
          likes: 0,
          comments: 0,
          shares: 0,
        },
        draft.editingId
      );

      setShowConfirmModal(false);
      onNotify(
        'success',
        targetStatus === 'scheduled'
          ? 'Konten berhasil dijadwalkan ke kalender.'
          : targetStatus === 'in_review'
            ? 'Konten dikirim ke antrean Review Tim.'
            : 'Konten berhasil dipublikasikan dan tersimpan di riwayat.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan konten.';
      onNotify('error', msg);
    } finally {
      setSavingPost(false);
    }
  };

  const handleCopyAll = async () => {
    await navigator.clipboard.writeText(fullCaptionPreview);
    setCopiedCopy(true);
    setTimeout(() => setCopiedCopy(false), 1800);
    onNotify('success', 'Caption & hashtag berhasil disalin.');
  };

  const handleExportPng = async () => {
    await exportVisualAsPng(
      {
        aspectRatio: draft.aspectRatio,
        imageUrl: uploadedFileKind === 'image' ? uploadedFileUrl : activeTemplate.imageUrl,
        filterPreset: draft.filterPreset,
        headline: draft.textOverlay || draft.title || 'Promo Spesial Hari Ini',
        subline: draft.productTag || draft.description.slice(0, 75),
        cta: draft.cta.slice(0, 40),
        primaryColor: brandKit.primaryColor,
        secondaryColor: brandKit.secondaryColor,
        watermarkText: brandKit.watermarkText || `@${brandKit.brandName}`,
        autoWatermark: brandKit.autoWatermark,
        darkTemplate: draft.templateId === 'tpl-typographic-dark',
      },
      `socialgen-${draft.aspectRatio.replace(':', 'x')}.png`
    );
    onNotify('success', 'Visual PNG resolusi HD berhasil diunduh.');
  };

  const aspectBoxClass =
    draft.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-w-[280px]'
      : draft.aspectRatio === '4:5'
        ? 'aspect-[4/5] max-w-[330px]'
        : draft.aspectRatio === '16:9'
          ? 'aspect-video max-w-full'
          : 'aspect-square max-w-[340px]';

  const visualBgUrl = uploadedFileKind === 'image' ? uploadedFileUrl : activeTemplate.imageUrl;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT COLUMN: Input Konten + Platform Selector */}
      <div className="lg:col-span-5 space-y-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {language === 'en' ? '1. Content Input' : '1. Input Konten'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Isi detail singkat untuk diracik AI menjadi konten siap tayang.
              </p>
            </div>
            <HelpTip text="Masukkan judul singkat dan deskripsi produk/pesan utama Anda. AI akan otomatis menyesuaikan gaya bahasa untuk pasar Indonesia." />
          </div>

          <div className="mt-5 space-y-4">
            {/* Judul */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                <label htmlFor="post-title">Judul Konten</label>
                <span
                  className={`font-mono-num ${
                    draft.title.length >= 95 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
                  }`}
                >
                  {draft.title.length}/100
                </span>
              </div>
              <input
                id="post-title"
                type="text"
                maxLength={100}
                value={draft.title}
                onChange={(e) => setDraft((prev) => ({...prev, title: e.target.value}))}
                placeholder="Contoh: Promo Kopi Susu Gula Aren Beli 2 Gratis 1"
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {/* Deskripsi */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                <label htmlFor="post-desc">Deskripsi Singkat</label>
                <span
                  className={`font-mono-num ${
                    draft.description.length >= 475 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
                  }`}
                >
                  {draft.description.length}/500
                </span>
              </div>
              <textarea
                id="post-desc"
                rows={3}
                maxLength={500}
                value={draft.description}
                onChange={(e) => setDraft((prev) => ({...prev, description: e.target.value}))}
                placeholder="Jelaskan keunggulan produk, promo, target pembeli, atau pesan utama yang ingin disampaikan..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {/* Jenis Post & Tone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="post-type"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Jenis Post
                </label>
                <select
                  id="post-type"
                  value={draft.postType}
                  onChange={(e) => setDraft((prev) => ({...prev, postType: e.target.value as PostType}))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                >
                  {POST_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="tone-select"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Gaya Bahasa (Tone)
                </label>
                <select
                  id="tone-select"
                  value={draft.tone}
                  onChange={(e) => setDraft((prev) => ({...prev, tone: e.target.value as ToneType}))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                >
                  {TONE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Jenis Media & Aspect Ratio */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="media-type"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Jenis Media
                </label>
                <select
                  id="media-type"
                  value={draft.mediaType}
                  onChange={(e) => {
                    const mt = e.target.value as MediaType;
                    setDraft((prev) => ({
                      ...prev,
                      mediaType: mt,
                      aspectRatio: mt === 'video' && prev.aspectRatio === '4:5' ? '9:16' : prev.aspectRatio,
                    }));
                  }}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                >
                  <option value="image">Image / Carousel (1:1, 4:5, 16:9)</option>
                  <option value="video">Video / Reels (9:16, 1:1, 16:9)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="aspect-ratio"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Rasio Aspek
                </label>
                <select
                  id="aspect-ratio"
                  value={draft.aspectRatio}
                  onChange={(e) => setDraft((prev) => ({...prev, aspectRatio: e.target.value as AspectRatio}))}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                >
                  {draft.mediaType === 'video' ? (
                    <>
                      <option value="9:16">9:16 (Vertikal TikTok/Reels)</option>
                      <option value="1:1">1:1 (Persegi Feed)</option>
                      <option value="16:9">16:9 (Lanskap YouTube/FB)</option>
                    </>
                  ) : (
                    <>
                      <option value="1:1">1:1 (Persegi IG Feed)</option>
                      <option value="4:5">4:5 (Potret IG Feed)</option>
                      <option value="9:16">9:16 (Story Vertikal)</option>
                      <option value="16:9">16:9 (Lanskap FB/LinkedIn)</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* Drag & Drop Media Upload */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                <span>Upload Media (Opsional)</span>
                <span className="text-slate-500 dark:text-slate-400 font-medium">
                  {uploadedFileUrl ? uploadedFileName : 'AI Generated Studio'}
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFileUpload(file);
                }}
                className={`rounded-xl border border-dashed p-4 transition-colors ${
                  isDragging
                    ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                  }}
                />

                {uploadedFileUrl ? (
                  <div className="flex items-center gap-3">
                    {uploadedFileKind === 'video' ? (
                      <div className="h-16 w-16 rounded-lg bg-slate-900 flex items-center justify-center text-white shrink-0">
                        <Film className="h-6 w-6" />
                      </div>
                    ) : (
                      <img
                        src={uploadedFileUrl}
                        alt="Media terunggah"
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {uploadedFileName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Siap dipratinjau & diekspor
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(uploadedFileUrl);
                        setUploadedFileUrl('');
                        setUploadedFileKind(null);
                        setUploadedFileName('');
                      }}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      aria-label="Hapus media"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center py-2 text-center"
                  >
                    <Upload className="h-5 w-5 text-slate-400 mb-1.5" />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Seret foto/video ke sini atau ketuk untuk pilih file
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Kosongkan jika ingin memakai Visual Studio AI Generated
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Multi-Platform Selector */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                2. Target Platform
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rasio aspek & panjang teks otomatis disesuaikan.
              </p>
            </div>
            <HelpTip text="Pilih satu atau beberapa platform sekaligus. Sistem akan memperingatkan jika caption melewati batas karakter platform." />
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PLATFORM_SPECS.map((spec) => {
              const checked = draft.platforms.includes(spec.id);
              return (
                <label
                  key={spec.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer min-h-[44px] transition-colors ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePlatform(spec.id)}
                    className="h-4 w-4 accent-emerald-600 rounded"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {spec.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num">
                      {spec.recommendedRatio} · maks {spec.maxCaptionChars} kar
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Primary Generate CTA */}
          {generateError && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p>{generateError}</p>
                <button
                  type="button"
                  onClick={handleGenerateAI}
                  className="mt-1.5 inline-flex items-center gap-1 font-semibold underline"
                >
                  <RefreshCw className="h-3 w-3" /> Coba Lagi
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateAI}
            className="mt-5 w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:opacity-95 active:scale-[0.99] disabled:opacity-60 transition"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Meracik Caption, Hashtag & Skrip AI...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{language === 'en' ? 'Generate AI Content' : 'Generate Konten AI'}</span>
              </>
            )}
          </button>
        </section>
      </div>

      {/* RIGHT COLUMN: Real-Time Preview, Editor & Publish */}
      <div className="lg:col-span-7 space-y-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                3. Preview Real-time & Editor
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sesuaikan visual, teks overlay, variasi caption, dan audio sebelum tayang.
              </p>
            </div>

            {/* Platform Preview Switcher */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {draft.platforms.map((pid) => {
                const spec = PLATFORM_SPECS.find((p) => p.id === pid);
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setPreviewPlatform(pid)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      previewPlatform === pid
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {spec?.shortLabel || pid}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visual Mockup + Optimization Strip */}
          <div className="mt-5 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Live Visual Frame */}
            <div className="xl:col-span-6 flex flex-col items-center">
              <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
                {/* Mock Social Header */}
                <div className="flex items-center justify-between text-xs pb-2.5 mb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="h-7 w-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{backgroundColor: brandKit.primaryColor}}
                    >
                      {brandKit.brandName.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {brandKit.brandName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {previewSpec.label} · {draft.aspectRatio}
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                    {uploadedFileUrl ? 'Media Anda' : 'AI Generated'}
                  </span>
                </div>

                {/* Aspect Container */}
                <div
                  className={`relative mx-auto w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 ${aspectBoxClass} ${
                    draft.templateId === 'tpl-typographic-dark'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900'
                  }`}
                >
                  {uploadedFileKind === 'video' && uploadedFileUrl ? (
                    <video
                      src={uploadedFileUrl}
                      controls
                      className="h-full w-full object-cover"
                      style={{filter: activeFilterCss}}
                    />
                  ) : visualBgUrl ? (
                    <>
                      <img
                        src={visualBgUrl}
                        alt={draft.title || 'Preview visual konten'}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                        style={{filter: activeFilterCss}}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
                    </>
                  ) : (
                    <div className="absolute inset-0 flex flex-col justify-between p-5">
                      <div
                        className="h-1.5 w-16 rounded-full"
                        style={{backgroundColor: brandKit.primaryColor}}
                      />
                    </div>
                  )}

                  {/* Watermark */}
                  {brandKit.autoWatermark && (
                    <div className="absolute top-3 right-3 text-[11px] font-semibold tracking-tight px-2 py-0.5 rounded bg-black/40 text-white backdrop-blur-xs">
                      {brandKit.watermarkText || `@${brandKit.brandName}`}
                    </div>
                  )}

                  {/* Text Overlay & Product Tag */}
                  <div
                    className={`absolute inset-x-0 p-4 flex flex-col gap-2 ${
                      activeTemplate.overlayPosition === 'top'
                        ? 'top-8'
                        : activeTemplate.overlayPosition === 'center'
                          ? 'top-1/2 -translate-y-1/2'
                          : 'bottom-0'
                    }`}
                  >
                    {draft.productTag && (
                      <span className="self-start text-[11px] font-semibold px-2 py-0.5 rounded bg-white/90 text-slate-900">
                        Produk: {draft.productTag}
                      </span>
                    )}
                    <p
                      className={`font-display text-lg sm:text-xl font-bold leading-snug ${
                        visualBgUrl || draft.templateId === 'tpl-typographic-dark'
                          ? 'text-white'
                          : 'text-slate-900'
                      }`}
                    >
                      {draft.textOverlay || draft.title || 'Judul Visual Konten Anda'}
                    </p>
                    {draft.cta && (
                      <span
                        className="self-start rounded-lg px-3 py-1 text-xs font-semibold text-white"
                        style={{backgroundColor: brandKit.primaryColor}}
                      >
                        {draft.cta.slice(0, 38)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Mock Caption Preview */}
                <div className="mt-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line line-clamp-4">
                  {fullCaptionPreview || 'Caption dan hashtag akan muncul di sini setelah Anda klik Generate Konten AI.'}
                </div>
              </div>

              {/* Export Actions */}
              <div className="mt-3 flex flex-wrap items-center gap-2 w-full">
                <button
                  type="button"
                  onClick={handleExportPng}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Unduh PNG
                </button>
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
                >
                  {copiedCopy ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCopy ? 'Tersalin' : 'Salin Teks'}
                </button>
              </div>
            </div>

            {/* Editor Tabs (Copywriting / Visual & Filter / Script & Voice-over) */}
            <div className="xl:col-span-6 space-y-4">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveEditorTab('copy')}
                  className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeEditorTab === 'copy'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Caption & CTA
                </button>
                <button
                  type="button"
                  onClick={() => setActiveEditorTab('visual')}
                  className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeEditorTab === 'visual'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Template & Filter
                </button>
                <button
                  type="button"
                  onClick={() => setActiveEditorTab('audio')}
                  className={`flex-1 py-2 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeEditorTab === 'audio'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Skrip & Suara
                </button>
              </div>

              {activeEditorTab === 'copy' && (
                <div className="space-y-4">
                  {/* A/B Caption Variations */}
                  {draft.captionVariations.length > 0 && (
                    <div>
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                        Variasi A/B Testing (Klik untuk pakai)
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {draft.captionVariations.map((v, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setDraft((prev) => ({...prev, caption: v.text}))}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-400"
                          >
                            Variasi {i + 1}: {v.angle}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Caption Textarea */}
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                      <label htmlFor="caption-editor" className="text-slate-700 dark:text-slate-200">
                        Caption Utama
                      </label>
                      <span
                        className={`font-mono-num ${
                          isCaptionOverLimit ? 'text-rose-600 font-bold' : 'text-slate-400'
                        }`}
                      >
                        {fullCaptionPreview.length}/{previewSpec.maxCaptionChars}
                      </span>
                    </div>
                    <textarea
                      id="caption-editor"
                      rows={5}
                      value={draft.caption}
                      onChange={(e) => setDraft((prev) => ({...prev, caption: e.target.value}))}
                      placeholder="Caption Anda..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                    />
                    {isCaptionOverLimit && (
                      <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                        Peringatan: Panjang caption melebihi batas {previewSpec.label} ({previewSpec.maxCaptionChars}{' '}
                        karakter).
                      </p>
                    )}
                  </div>

                  {/* CTA & Product Tag */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="cta-input"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                      >
                        CTA (Call-to-Action)
                      </label>
                      <input
                        id="cta-input"
                        type="text"
                        maxLength={200}
                        value={draft.cta}
                        onChange={(e) => setDraft((prev) => ({...prev, cta: e.target.value}))}
                        placeholder="Klik link di bio sekarang!"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="product-tag"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                      >
                        Tag Produk E-Commerce
                      </label>
                      <input
                        id="product-tag"
                        type="text"
                        maxLength={120}
                        value={draft.productTag}
                        onChange={(e) => setDraft((prev) => ({...prev, productTag: e.target.value}))}
                        placeholder="Contoh: Paket Bundling Rp49rb"
                        className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Hashtags */}
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Hashtag ({draft.hashtags.length}/15)
                    </span>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {draft.hashtags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({...prev, hashtags: prev.hashtags.filter((h) => h !== tag)}))
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600"
                          title="Klik untuk hapus"
                        >
                          <span>{tag}</span>
                          <span aria-hidden="true">×</span>
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newTagInput.trim()) {
                            e.preventDefault();
                            const clean = newTagInput.trim().startsWith('#')
                              ? newTagInput.trim()
                              : `#${newTagInput.trim().replace(/\s+/g, '')}`;
                            if (!draft.hashtags.includes(clean) && draft.hashtags.length < 15) {
                              setDraft((prev) => ({...prev, hashtags: [...prev.hashtags, clean]}));
                            }
                            setNewTagInput('');
                          }
                        }}
                        placeholder="Tambah #hashtag lalu Enter"
                        className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTagInput.trim()) return;
                          const clean = newTagInput.trim().startsWith('#')
                            ? newTagInput.trim()
                            : `#${newTagInput.trim().replace(/\s+/g, '')}`;
                          if (!draft.hashtags.includes(clean) && draft.hashtags.length < 15) {
                            setDraft((prev) => ({...prev, hashtags: [...prev.hashtags, clean]}));
                          }
                          setNewTagInput('');
                        }}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeEditorTab === 'visual' && (
                <div className="space-y-4">
                  {/* Text Overlay */}
                  <div>
                    <label
                      htmlFor="text-overlay"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Teks Overlay Visual
                    </label>
                    <input
                      id="text-overlay"
                      type="text"
                      maxLength={160}
                      value={draft.textOverlay}
                      onChange={(e) => setDraft((prev) => ({...prev, textOverlay: e.target.value}))}
                      placeholder="Headline singkat di atas gambar/video..."
                      className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* Template Selector */}
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Template Desain
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {STUDIO_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              templateId: tpl.id,
                              filterPreset: tpl.defaultFilter,
                            }))
                          }
                          className={`text-left rounded-xl border p-2.5 transition-colors ${
                            draft.templateId === tpl.id
                              ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {tpl.imageUrl ? (
                              <img
                                src={tpl.imageUrl}
                                alt={tpl.name}
                                referrerPolicy="no-referrer"
                                className="h-9 w-9 rounded-lg object-cover shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0">
                                <ImageIcon className="h-4 w-4 text-slate-500" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {tpl.name}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{tpl.category}</p>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Filter & Effects */}
                  <div>
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Filter & Efek Visual
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {FILTER_PRESETS.map((flt) => (
                        <button
                          key={flt.id}
                          type="button"
                          onClick={() => setDraft((prev) => ({...prev, filterPreset: flt.id}))}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                            draft.filterPreset === flt.id
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {flt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeEditorTab === 'audio' && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="video-script"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                    >
                      Skrip Video Pendek (TikTok / Reels)
                    </label>
                    <textarea
                      id="video-script"
                      rows={5}
                      value={draft.videoScript}
                      onChange={(e) => setDraft((prev) => ({...prev, videoScript: e.target.value}))}
                      placeholder="[0-3s Hook] ... [3-20s Isi] ... [20-30s CTA] ..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs leading-relaxed text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50 dark:bg-slate-950">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Volume2 className="h-4 w-4 text-emerald-600" />
                        Voice-Over AI (Bahasa Indonesia)
                      </span>
                      <select
                        value={voiceName}
                        onChange={(e) =>
                          setVoiceName(e.target.value as 'Kore' | 'Puck' | 'Zephyr' | 'Charon' | 'Fenrir')
                        }
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium"
                      >
                        <option value="Kore">Suara Kore (Jelas & Ramah)</option>
                        <option value="Puck">Suara Puck (Energik)</option>
                        <option value="Zephyr">Suara Zephyr (Lembut)</option>
                        <option value="Charon">Suara Charon (Tegas)</option>
                        <option value="Fenrir">Suara Fenrir (Berat/Promo)</option>
                      </select>
                    </div>

                    {audioError && <p className="text-xs text-rose-600 mb-2">{audioError}</p>}

                    <button
                      type="button"
                      disabled={generatingAudio}
                      onClick={handleGenerateVoiceOver}
                      className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60"
                    >
                      {generatingAudio ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Membuat Audio Voice-Over...</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Generate Voice-Over (.WAV)</span>
                        </>
                      )}
                    </button>

                    {audioDataUrl && (
                      <div className="mt-3 space-y-2">
                        <audio controls src={audioDataUrl} className="w-full h-9" />
                        <a
                          href={audioDataUrl}
                          download="socialgen-voiceover.wav"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          <Download className="h-3.5 w-3.5" /> Unduh Audio Voice-Over (.wav)
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Platform Best Practice Guidance */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-3.5 text-xs">
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  Optimasi {previewSpec.label}
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  Jam terbaik: <span className="font-mono-num font-medium">{previewSpec.bestTimeWib}</span>
                </p>
                <p className="mt-1 text-slate-600 dark:text-slate-400">{previewSpec.bestPractice}</p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: Account, Scheduling & Publish */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                4. Jadwal & Publikasi
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pilih akun tujuan, waktu posting optimal, atau simpan sebagai template.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                await onSaveTemplate({
                  name: draft.title || 'Template Baru',
                  postType: draft.postType,
                  tone: draft.tone,
                  templateStyle: draft.templateId,
                  captionTemplate: draft.caption,
                  hashtagSet: draft.hashtags,
                });
                onNotify('success', 'Template berhasil disimpan ke Pustaka.');
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Simpan Jadi Template
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="account-select"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Akun Media Sosial Tujuan
              </label>
              <select
                id="account-select"
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-slate-100"
              >
                {accounts.length > 0 ? (
                  accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountName} ({acc.handle} · {acc.platform})
                    </option>
                  ))
                ) : (
                  <option value="default-local">Akun Bisnis Default (Tambahkan di Pustaka)</option>
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="schedule-picker"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Tanggal & Jam Jadwal (WIB)
              </label>
              <div className="flex gap-2">
                <input
                  id="schedule-picker"
                  type="datetime-local"
                  value={draft.scheduledAt}
                  onChange={(e) => setDraft((prev) => ({...prev, scheduledAt: e.target.value}))}
                  className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs text-slate-900 dark:text-slate-100 font-mono-num"
                />
                <button
                  type="button"
                  onClick={() => {
                    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
                    tomorrow.setHours(19, 0, 0, 0);
                    const localIso = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000)
                      .toISOString()
                      .slice(0, 16);
                    setDraft((prev) => ({...prev, scheduledAt: localIso}));
                    setPublishMode('schedule');
                  }}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 whitespace-nowrap"
                >
                  19:00 WIB
                </button>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setPublishMode('now');
                setShowConfirmModal(true);
              }}
              className="flex-1 min-w-[160px] min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
            >
              <Send className="h-4 w-4" />
              Posting Sekarang
            </button>

            <button
              type="button"
              onClick={() => {
                setPublishMode('schedule');
                setShowConfirmModal(true);
              }}
              className="flex-1 min-w-[150px] min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700"
            >
              <CalendarClock className="h-4 w-4" />
              Jadwalkan
            </button>

            <button
              type="button"
              onClick={() => {
                setPublishMode('review');
                setShowConfirmModal(true);
              }}
              className="min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Kirim Review Tim
            </button>
          </div>
        </section>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {publishMode === 'schedule'
                ? 'Konfirmasi Jadwal Konten'
                : publishMode === 'review'
                  ? 'Kirim ke Antrean Review Tim'
                  : 'Konfirmasi Publikasi Konten'}
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Konten <strong>{draft.title || 'Tanpa Judul'}</strong> akan{' '}
              {publishMode === 'schedule'
                ? `dijadwalkan untuk ${draft.scheduledAt ? draft.scheduledAt.replace('T', ' ') : 'waktu terpilih'}`
                : publishMode === 'review'
                  ? 'ditandai menunggu persetujuan tim (In Review)'
                  : 'disimpan dan dipublikasikan'}{' '}
              ke {draft.platforms.length} platform terpilih.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingPost}
                onClick={handleConfirmPublish}
                className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
              >
                {savingPost && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Ya, Lanjutkan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
