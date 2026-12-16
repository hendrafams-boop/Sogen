import React, {useState} from 'react';
import {CheckCircle2, HelpCircle, X} from 'lucide-react';
import type {Language} from '../types';

export const HelpTip: React.FC<{text: string}> = ({text}) => {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 180)}
        aria-label="Bantuan"
        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-emerald-600"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-40 mb-2 w-60 -translate-x-1/2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs font-normal leading-relaxed text-slate-700 dark:text-slate-200 shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
};

export const OnboardingModal: React.FC<{
  open: boolean;
  onClose: () => void;
  language: Language;
}> = ({open, onClose, language}) => {
  const [step, setStep] = useState(0);

  if (!open) return null;

  const steps =
    language === 'en'
      ? [
          {
            title: '1. Input Your Product or Idea',
            body: 'Fill in a short title (max 100 chars) and description (max 500 chars), choose your post category and media format, or upload your own photo/video.',
          },
          {
            title: '2. Generate & Edit Live Previews',
            body: 'Click Generate AI Content to get captions, 3 A/B variations, Indonesian hashtags, a CTA, and a 30s video script. Customize overlays, filters, and Brand Kit watermarks in real time.',
          },
          {
            title: '3. Schedule, Collaborate & Track ROI',
            body: 'Publish across TikTok, Instagram, Facebook, and Threads, manage team approvals, reply in the unified inbox, and monitor leads & conversions.',
          },
        ]
      : [
          {
            title: '1. Masukkan Ide atau Produk Anda',
            body: 'Isi judul singkat (maks 100 karakter) dan deskripsi (maks 500 karakter), pilih jenis konten serta rasio media, atau unggah foto/video produk sendiri.',
          },
          {
            title: '2. Generate & Edit Preview Real-time',
            body: 'Klik Generate Konten AI untuk mendapatkan caption utama, 3 variasi A/B testing, hashtag lokal, CTA, dan skrip video. Atur teks overlay, filter, dan watermark Brand Kit secara langsung.',
          },
          {
            title: '3. Jadwalkan, Kolaborasi & Pantau ROI',
            body: 'Publikasikan atau jadwalkan ke TikTok, Instagram, Facebook, dan Threads, kelola persetujuan tim, balas komentar dari satu kotak masuk, dan pantau konversi penjualan.',
          },
        ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {language === 'en' ? 'Quick Start Guide — SocialGen Pro' : 'Panduan Singkat — SocialGen Pro'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {steps.map((item, idx) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setStep(idx)}
              className={`w-full text-left rounded-xl border p-4 transition-colors ${
                step === idx
                  ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/30'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-2.5 font-semibold text-sm text-slate-900 dark:text-slate-100">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    step === idx ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <span>{item.title}</span>
              </div>
              <p className="mt-1.5 pl-6 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {item.body}
              </p>
            </button>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-slate-900 dark:bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
          >
            {language === 'en' ? 'Start Creating' : 'Mulai Buat Konten'}
          </button>
        </div>
      </div>
    </div>
  );
};
