import type {PlatformSpec, PostType, ToneType} from './types';

export const POST_TYPES: PostType[] = [
  'Iklan/Promosi',
  'Berita/Informasi',
  'Isu Viral/Trending',
  'Edukasi/Tips',
  'Hiburan/Meme',
  'Islami',
  'Motivasi',
  'Romantis',
];

export const TONE_OPTIONS: ToneType[] = ['Casual', 'Professional', 'Formal', 'Humorous'];

export const PLATFORM_SPECS: PlatformSpec[] = [
  {
    id: 'instagram_feed',
    label: 'Instagram Feed',
    shortLabel: 'IG Feed',
    recommendedRatio: '4:5',
    maxCaptionChars: 2200,
    bestTimeWib: '11:30 – 13:00 & 19:00 – 21:00 WIB',
    bestPractice: 'Gunakan format 4:5 agar memenuhi layar mobile dan simpan CTA di 2 baris pertama.',
  },
  {
    id: 'instagram_reels',
    label: 'Instagram Reels',
    shortLabel: 'IG Reels',
    recommendedRatio: '9:16',
    maxCaptionChars: 2200,
    bestTimeWib: '12:00 – 13:30 & 18:30 – 20:30 WIB',
    bestPractice: 'Tarik perhatian dalam 3 detik pertama dengan teks hook besar di tengah atas.',
    supportsVideoOnly: true,
  },
  {
    id: 'instagram_stories',
    label: 'Instagram Stories',
    shortLabel: 'IG Story',
    recommendedRatio: '9:16',
    maxCaptionChars: 250,
    bestTimeWib: '08:00 – 09:30 & 20:00 – 21:30 WIB',
    bestPractice: 'Sisakan ruang 15% di atas dan bawah untuk stiker link, polling, atau profil.',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    shortLabel: 'TikTok',
    recommendedRatio: '9:16',
    maxCaptionChars: 2200,
    bestTimeWib: '12:00 – 14:00 & 19:00 – 22:00 WIB',
    bestPractice: 'Video vertikal 9:16 maks 10 menit; 15–35 detik memiliki tingkat selesai tonton tertinggi.',
    supportsVideoOnly: true,
  },
  {
    id: 'facebook_post',
    label: 'Facebook Post',
    shortLabel: 'FB Post',
    recommendedRatio: '16:9',
    maxCaptionChars: 2000,
    bestTimeWib: '09:00 – 11:00 & 19:30 – 21:00 WIB',
    bestPractice: 'Sertakan pertanyaan pemicu diskusi dan tautan toko atau WhatsApp yang jelas.',
  },
  {
    id: 'facebook_reels',
    label: 'Facebook Reels',
    shortLabel: 'FB Reels',
    recommendedRatio: '9:16',
    maxCaptionChars: 1500,
    bestTimeWib: '18:00 – 21:00 WIB',
    bestPractice: 'Cross-post video vertikal dengan teks besar yang mudah dibaca tanpa suara.',
    supportsVideoOnly: true,
  },
  {
    id: 'threads',
    label: 'Threads',
    shortLabel: 'Threads',
    recommendedRatio: '1:1',
    maxCaptionChars: 500,
    bestTimeWib: '08:00 – 10:00 & 20:00 – 22:00 WIB',
    bestPractice: 'Fokus pada teks singkat maks 500 karakter yang memicu balasan natural.',
  },
];

export interface StudioTemplate {
  id: string;
  name: string;
  category: string;
  imageUrl: string;
  overlayPosition: 'bottom' | 'center' | 'top';
  defaultFilter: string;
}

export const STUDIO_TEMPLATES: StudioTemplate[] = [
  {
    id: 'tpl-kopi-umkm',
    name: 'Kuliner & UMKM Lokal',
    category: 'F&B / Promo',
    imageUrl: '/src/assets/images/preset_umkm_coffee_1797420431853.jpg',
    overlayPosition: 'bottom',
    defaultFilter: 'warm',
  },
  {
    id: 'tpl-fashion-clean',
    name: 'Fashion Editorial',
    category: 'Retail / Lookbook',
    imageUrl: '/src/assets/images/preset_fashion_minimal_1797420432890.jpg',
    overlayPosition: 'top',
    defaultFilter: 'crisp',
  },
  {
    id: 'tpl-islami-serene',
    name: 'Islami & Ramadan',
    category: 'Hikmah / Ucapan',
    imageUrl: '/src/assets/images/preset_ramadan_islamic_1797420431255.jpg',
    overlayPosition: 'center',
    defaultFilter: 'golden',
  },
  {
    id: 'tpl-creator-edu',
    name: 'Kreator & Edukasi',
    category: 'Tips / Bisnis',
    imageUrl: '/src/assets/images/preset_tech_creator_1797420432274.jpg',
    overlayPosition: 'bottom',
    defaultFilter: 'none',
  },
  {
    id: 'tpl-typographic-dark',
    name: 'Tipografi Gelap Minimalis',
    category: 'Quotes / Threads',
    imageUrl: '',
    overlayPosition: 'center',
    defaultFilter: 'none',
  },
  {
    id: 'tpl-typographic-light',
    name: 'Kartu Promo Bersih',
    category: 'Flash Sale / Info',
    imageUrl: '',
    overlayPosition: 'center',
    defaultFilter: 'none',
  },
];

export const FILTER_PRESETS: Array<{id: string; label: string; cssFilter: string}> = [
  {id: 'none', label: 'Original', cssFilter: 'none'},
  {id: 'warm', label: 'Warm UMKM', cssFilter: 'sepia(0.18) saturate(1.15) brightness(1.03)'},
  {id: 'crisp', label: 'Crisp Studio', cssFilter: 'contrast(1.1) saturate(1.08)'},
  {id: 'golden', label: 'Golden Hour', cssFilter: 'sepia(0.25) contrast(1.06) brightness(1.04)'},
  {id: 'mono', label: 'Editorial Mono', cssFilter: 'grayscale(1) contrast(1.15)'},
];

export const TRANSLATIONS = {
  id: {
    navStudio: 'Studio',
    navCalendar: 'Kalender',
    navTrends: 'Riset AI',
    navLibrary: 'Pustaka',
    navBusiness: 'Bisnis',
    createBtn: 'Konten Baru',
    signInGoogle: 'Masuk Google',
    signOut: 'Keluar',
    offlineBanner: 'Mode Offline — Draf disimpan lokal dan akan siap saat online.',
    generateAi: 'Generate Konten AI',
    generating: 'Meracik Konten...',
    publishNow: 'Posting Sekarang',
    scheduleLater: 'Jadwalkan',
  },
  en: {
    navStudio: 'Studio',
    navCalendar: 'Calendar',
    navTrends: 'AI Trends',
    navLibrary: 'Library',
    navBusiness: 'Business',
    createBtn: 'New Post',
    signInGoogle: 'Google Sign In',
    signOut: 'Sign Out',
    offlineBanner: 'Offline Mode — Drafts saved locally.',
    generateAi: 'Generate AI Content',
    generating: 'Generating...',
    publishNow: 'Post Now',
    scheduleLater: 'Schedule',
  },
} as const;
