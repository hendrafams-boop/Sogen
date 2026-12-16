export type Language = 'id' | 'en';
export type ThemeMode = 'light' | 'dark';
export type AppTab = 'studio' | 'calendar' | 'trends' | 'library' | 'business';

export type PostType =
  | 'Iklan/Promosi'
  | 'Berita/Informasi'
  | 'Isu Viral/Trending'
  | 'Edukasi/Tips'
  | 'Hiburan/Meme'
  | 'Islami'
  | 'Motivasi'
  | 'Romantis';

export type MediaType = 'image' | 'video';
export type AspectRatio = '1:1' | '4:5' | '9:16' | '16:9';
export type ToneType = 'Formal' | 'Casual' | 'Humorous' | 'Professional';
export type PostStatus = 'draft' | 'in_review' | 'approved' | 'scheduled' | 'published' | 'failed' | 'archived';

export type SocialPlatformId =
  | 'tiktok'
  | 'instagram_feed'
  | 'instagram_reels'
  | 'instagram_stories'
  | 'facebook_post'
  | 'facebook_reels'
  | 'threads';

export interface PlatformSpec {
  id: SocialPlatformId;
  label: string;
  shortLabel: string;
  recommendedRatio: AspectRatio;
  maxCaptionChars: number;
  bestTimeWib: string;
  bestPractice: string;
  supportsVideoOnly?: boolean;
}

export interface CaptionVariation {
  angle: string;
  text: string;
}

export interface PostingTimeSuggestion {
  platform: string;
  windowWib: string;
  reason: string;
}

export interface SocialPostRecord {
  id: string;
  title: string;
  description: string;
  postType: PostType;
  mediaType: MediaType;
  aspectRatio: AspectRatio;
  platforms: SocialPlatformId[];
  caption: string;
  captionVariations?: CaptionVariation[];
  hashtags: string[];
  cta: string;
  tone: ToneType;
  templateId: string;
  textOverlay: string;
  filterPreset: string;
  visualPresetUrl: string;
  isAiVisual: boolean;
  videoScript: string;
  productTag: string;
  scheduledAt: string;
  status: PostStatus;
  reviewNote?: string;
  authorUid: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BrandKitRecord {
  id: string;
  brandName: string;
  primaryColor: string;
  secondaryColor: string;
  fontPreference: string;
  watermarkText: string;
  autoWatermark: boolean;
  ownerUid: string;
}

export interface SavedTemplateRecord {
  id: string;
  name: string;
  postType: string;
  tone: string;
  templateStyle: string;
  captionTemplate: string;
  hashtagSet: string[];
  authorUid: string;
}

export interface ConnectedAccountRecord {
  id: string;
  platform: 'instagram' | 'facebook' | 'tiktok' | 'threads';
  handle: string;
  accountName: string;
  followersCount: number;
  status: 'connected' | 'disconnected';
  ownerUid: string;
}

export interface BioLinkRecord {
  id: string;
  label: string;
  url: string;
  category: string;
  clicks: number;
  conversions: number;
  revenueIdr: number;
  active: boolean;
  ownerUid: string;
}

export interface LeadEntryRecord {
  id: string;
  name: string;
  contact: string;
  sourcePlatform: string;
  campaignTitle: string;
  estimatedValueIdr: number;
  ownerUid: string;
}

export interface InboxCommentRecord {
  id: string;
  platform: 'instagram' | 'facebook' | 'tiktok' | 'threads';
  authorHandle: string;
  message: string;
  replyText?: string;
  replied: boolean;
  ownerUid: string;
}

export interface WorkspaceMemberRecord {
  id: string;
  uid: string;
  displayName: string;
  role: 'owner' | 'editor' | 'reviewer';
  addedBy: string;
}
