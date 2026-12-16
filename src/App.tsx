import {onAuthStateChanged, signInWithPopup, signOut, type User} from 'firebase/auth';
import {
  Briefcase,
  CalendarDays,
  CheckCircle2,
  FolderOpen,
  HelpCircle,
  LogOut,
  Moon,
  PenSquare,
  Sun,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {BusinessTeamView} from './components/BusinessTeamView';
import {CalendarAnalyticsView} from './components/CalendarAnalyticsView';
import {OnboardingModal} from './components/HelpTooltip';
import {LibraryView} from './components/LibraryView';
import {OfflineIndicator, PWAInstallButton} from './components/PWABanner';
import {type StudioDraftState, StudioView} from './components/StudioView';
import {TrendAiView} from './components/TrendAiView';
import {TRANSLATIONS} from './constants';
import {auth, googleProvider} from './lib/firebase';
import {
  addMember,
  createAccount,
  createBioLink,
  createInboxComment,
  createLead,
  createTemplate,
  deleteAccount,
  deleteBioLink,
  deletePost,
  deleteTemplate,
  ensureUserWorkspace,
  getBrandKit,
  listAccounts,
  listBioLinks,
  listInboxComments,
  listLeads,
  listMembers,
  listPosts,
  listTemplates,
  listUserWorkspaces,
  replyInboxComment,
  saveBrandKit,
  saveSocialPost,
  updateBioLinkStats,
  updatePostApproval,
  updatePostMetrics,
} from './lib/workspaceService';
import type {
  AppTab,
  BioLinkRecord,
  BrandKitRecord,
  ConnectedAccountRecord,
  InboxCommentRecord,
  Language,
  LeadEntryRecord,
  SavedTemplateRecord,
  SocialPostRecord,
  ThemeMode,
  WorkspaceMemberRecord,
} from './types';

const DRAFT_STORAGE_KEY = 'socialgen_draft_v1';

const DEFAULT_DRAFT: StudioDraftState = {
  title: '',
  description: '',
  postType: 'Iklan/Promosi',
  mediaType: 'image',
  aspectRatio: '1:1',
  platforms: ['instagram_feed', 'tiktok'],
  tone: 'Casual',
  caption: '',
  captionVariations: [],
  hashtags: ['#UMKMIndonesia', '#BisnisLokal', '#KontenKreator'],
  cta: 'Klik link di bio untuk pesan sekarang!',
  templateId: 'tpl-kopi-umkm',
  textOverlay: '',
  filterPreset: 'warm',
  videoScript: '',
  productTag: '',
  scheduledAt: '',
  bestPostingTimes: [],
};

function loadInitialDraft(): StudioDraftState {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return DEFAULT_DRAFT;
    return {...DEFAULT_DRAFT, ...JSON.parse(raw)};
  } catch {
    return DEFAULT_DRAFT;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('studio');
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem('socialgen_lang');
    return saved === 'en' ? 'en' : 'id';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('socialgen_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [workspaceId, setWorkspaceId] = useState<string>('');
  const [workspaces, setWorkspaces] = useState<Array<{id: string; name: string}>>([]);

  const [draft, setDraft] = useState<StudioDraftState>(loadInitialDraft);
  const [posts, setPosts] = useState<SocialPostRecord[]>([]);
  const [brandKit, setBrandKit] = useState<BrandKitRecord>({
    id: 'default',
    brandName: 'Kopi Nusantara',
    primaryColor: '#059669',
    secondaryColor: '#0f172a',
    fontPreference: 'Bricolage Grotesque',
    watermarkText: '@kopinusantara.id',
    autoWatermark: true,
    ownerUid: '',
  });
  const [templates, setTemplates] = useState<SavedTemplateRecord[]>([]);
  const [accounts, setAccounts] = useState<ConnectedAccountRecord[]>([]);
  const [bioLinks, setBioLinks] = useState<BioLinkRecord[]>([]);
  const [leads, setLeads] = useState<LeadEntryRecord[]>([]);
  const [inboxComments, setInboxComments] = useState<InboxCommentRecord[]>([]);
  const [members, setMembers] = useState<WorkspaceMemberRecord[]>([]);

  const [showOnboarding, setShowOnboarding] = useState(false);
  const [toast, setToast] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const t = TRANSLATIONS[language];

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    setToast({type, text});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('socialgen_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('socialgen_lang', language);
  }, [language]);

  // Persist active draft locally for offline resilience
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage quota
    }
  }, [draft]);

  const loadWorkspaceData = useCallback(async (wsId: string) => {
    const [pList, bKit, tList, aList, bioList, ldList, cmtList, memList] = await Promise.all([
      listPosts(wsId),
      getBrandKit(wsId),
      listTemplates(wsId),
      listAccounts(wsId),
      listBioLinks(wsId),
      listLeads(wsId),
      listInboxComments(wsId),
      listMembers(wsId),
    ]);
    setPosts(pList);
    if (bKit) setBrandKit(bKit);
    setTemplates(tList);
    setAccounts(aList);
    setBioLinks(bioList);
    setLeads(ldList);
    setInboxComments(cmtList);
    setMembers(memList);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        try {
          const ws = await ensureUserWorkspace(
            firebaseUser.uid,
            firebaseUser.displayName || 'Kreator',
            firebaseUser.email
          );
          setWorkspaceId(ws.workspaceId);
          const allWs = await listUserWorkspaces(firebaseUser.uid);
          setWorkspaces(allWs.length > 0 ? allWs : [{id: ws.workspaceId, name: ws.workspaceName}]);
          await loadWorkspaceData(ws.workspaceId);
        } catch (err) {
          console.error(err);
        }
      } else {
        setWorkspaceId('');
        setWorkspaces([]);
        setPosts([]);
        setTemplates([]);
        setAccounts([]);
        setBioLinks([]);
        setLeads([]);
        setInboxComments([]);
        setMembers([]);
      }
    });
    return unsub;
  }, [loadWorkspaceData]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('success', 'Berhasil masuk dengan akun Google.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    notify('success', 'Anda telah keluar dari sesi.');
  };

  const navItems: Array<{id: AppTab; label: string; icon: React.ReactNode}> = [
    {id: 'studio', label: t.navStudio, icon: <PenSquare className="h-5 w-5" />},
    {id: 'calendar', label: t.navCalendar, icon: <CalendarDays className="h-5 w-5" />},
    {id: 'trends', label: t.navTrends, icon: <TrendingUp className="h-5 w-5" />},
    {id: 'library', label: t.navLibrary, icon: <FolderOpen className="h-5 w-5" />},
    {id: 'business', label: t.navBusiness, icon: <Briefcase className="h-5 w-5" />},
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 md:pb-8">
      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-[54px] md:h-16 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <a
            href="#studio"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('studio');
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            SocialGen Pro
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                  activeTab === item.id
                    ? 'border-emerald-600 text-slate-900 dark:text-white'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {authReady && user ? (
              <button
                type="button"
                onClick={() => {
                  setDraft(DEFAULT_DRAFT);
                  setActiveTab('studio');
                }}
                className="min-h-[38px] md:min-h-[40px] rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0"
              >
                {t.createBtn}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="min-h-[38px] md:min-h-[40px] rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0"
              >
                {t.signInGoogle}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Workspace Control Strip (Below Header) */}
      <div className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 min-w-0">
            {user ? (
              <>
                <span className="font-semibold text-slate-900 dark:text-white truncate">
                  {user.displayName || user.email}
                </span>
                {workspaces.length > 0 && (
                  <select
                    aria-label="Pilih Workspace"
                    value={workspaceId}
                    onChange={async (e) => {
                      const nextId = e.target.value;
                      setWorkspaceId(nextId);
                      await loadWorkspaceData(nextId);
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-xs font-medium"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name}
                      </option>
                    ))}
                  </select>
                )}
              </>
            ) : (
              <span>Mode Draf Lokal — Masuk Google untuk sinkronisasi cloud, kalender & kolaborasi tim.</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() => setLanguage((l) => (l === 'id' ? 'en' : 'id'))}
              className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {language.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={() => setTheme((m) => (m === 'light' ? 'dark' : 'light'))}
              aria-label="Ganti tema gelap atau terang"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              aria-label="Panduan penggunaan"
              className="min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Panduan</span>
            </button>

            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label={t.signOut}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'studio' && (
          <StudioView
            draft={draft}
            setDraft={setDraft}
            brandKit={brandKit}
            accounts={accounts}
            language={language}
            isAuthenticated={Boolean(user)}
            onRequireAuth={handleSignIn}
            onSavePost={async (payload, existingId) => {
              if (!user || !workspaceId) throw new Error('Silakan masuk terlebih dahulu.');
              const savedId = await saveSocialPost(workspaceId, user.uid, payload, existingId);
              await loadWorkspaceData(workspaceId);
              return savedId;
            }}
            onSaveTemplate={async (tpl) => {
              if (!user || !workspaceId) return;
              await createTemplate(workspaceId, user.uid, tpl);
              await loadWorkspaceData(workspaceId);
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarAnalyticsView
            posts={posts}
            onLoadIntoStudio={(post) => {
              setDraft({
                editingId: post.id,
                title: post.title,
                description: post.description,
                postType: post.postType,
                mediaType: post.mediaType,
                aspectRatio: post.aspectRatio,
                platforms: post.platforms,
                tone: post.tone,
                caption: post.caption,
                captionVariations: [],
                hashtags: post.hashtags,
                cta: post.cta,
                templateId: post.templateId || 'tpl-kopi-umkm',
                textOverlay: post.textOverlay || post.title,
                filterPreset: post.filterPreset || 'warm',
                videoScript: post.videoScript || '',
                productTag: post.productTag || '',
                scheduledAt: post.scheduledAt || '',
                bestPostingTimes: [],
              });
              setActiveTab('studio');
              notify('success', 'Konten dimuat ke Studio.');
            }}
            onUpdateMetrics={async (postId, metrics) => {
              if (!workspaceId) return;
              await updatePostMetrics(workspaceId, postId, metrics);
              await loadWorkspaceData(workspaceId);
            }}
            onDeletePost={async (postId) => {
              if (!workspaceId) return;
              await deletePost(workspaceId, postId);
              await loadWorkspaceData(workspaceId);
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'trends' && (
          <TrendAiView
            onUseTrendIdea={(title, description) => {
              setDraft((prev) => ({
                ...prev,
                title,
                description,
                postType: 'Isu Viral/Trending',
              }));
              setActiveTab('studio');
              notify('success', 'Ide tren dipindahkan ke Studio.');
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'library' && (
          <LibraryView
            brandKit={brandKit}
            templates={templates}
            accounts={accounts}
            isAuthenticated={Boolean(user)}
            onRequireAuth={handleSignIn}
            onSaveBrandKit={async (kit) => {
              if (!user || !workspaceId) return;
              await saveBrandKit(workspaceId, user.uid, kit);
              await loadWorkspaceData(workspaceId);
            }}
            onUseTemplate={(tpl) => {
              setDraft((prev) => ({
                ...prev,
                postType: (tpl.postType as StudioDraftState['postType']) || prev.postType,
                tone: (tpl.tone as StudioDraftState['tone']) || prev.tone,
                templateId: tpl.templateStyle || prev.templateId,
                caption: tpl.captionTemplate || prev.caption,
                hashtags: tpl.hashtagSet.length > 0 ? tpl.hashtagSet : prev.hashtags,
              }));
              setActiveTab('studio');
              notify('success', `Template "${tpl.name}" diterapkan di Studio.`);
            }}
            onDeleteTemplate={async (id) => {
              if (!workspaceId) return;
              await deleteTemplate(workspaceId, id);
              await loadWorkspaceData(workspaceId);
            }}
            onAddAccount={async (acc) => {
              if (!user || !workspaceId) return;
              await createAccount(workspaceId, user.uid, acc);
              await loadWorkspaceData(workspaceId);
            }}
            onDeleteAccount={async (id) => {
              if (!workspaceId) return;
              await deleteAccount(workspaceId, id);
              await loadWorkspaceData(workspaceId);
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'business' && (
          <BusinessTeamView
            posts={posts}
            bioLinks={bioLinks}
            leads={leads}
            inboxComments={inboxComments}
            members={members}
            brandName={brandKit.brandName}
            isAuthenticated={Boolean(user)}
            onRequireAuth={handleSignIn}
            onCreateBioLink={async (item) => {
              if (!user || !workspaceId) return;
              await createBioLink(workspaceId, user.uid, item);
              await loadWorkspaceData(workspaceId);
            }}
            onToggleBioLink={async (id, active) => {
              if (!workspaceId) return;
              await updateBioLinkStats(workspaceId, id, {active});
              await loadWorkspaceData(workspaceId);
            }}
            onDeleteBioLink={async (id) => {
              if (!workspaceId) return;
              await deleteBioLink(workspaceId, id);
              await loadWorkspaceData(workspaceId);
            }}
            onCreateLead={async (lead) => {
              if (!user || !workspaceId) return;
              await createLead(workspaceId, user.uid, lead);
              await loadWorkspaceData(workspaceId);
            }}
            onCreateComment={async (cmt) => {
              if (!user || !workspaceId) return;
              await createInboxComment(workspaceId, user.uid, cmt);
              await loadWorkspaceData(workspaceId);
            }}
            onReplyComment={async (id, replyText) => {
              if (!workspaceId) return;
              await replyInboxComment(workspaceId, id, replyText);
              await loadWorkspaceData(workspaceId);
            }}
            onApprovePost={async (postId, status, note) => {
              if (!workspaceId) return;
              await updatePostApproval(workspaceId, postId, status, note);
              await loadWorkspaceData(workspaceId);
            }}
            onAddMember={async (member) => {
              if (!user || !workspaceId) return;
              await addMember(workspaceId, user.uid, member);
              await loadWorkspaceData(workspaceId);
            }}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (combined sticky height <= 15% of mobile viewport) */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-5 h-full items-center">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-semibold tracking-tight transition-colors ${
                  active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="mt-0.5 truncate max-w-[64px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification (explicit icon + text) */}
      {toast && (
        <div
          role="alert"
          className={`fixed top-16 right-4 z-50 flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-semibold shadow-lg border ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-rose-600 text-white border-rose-500'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <OfflineIndicator label={t.offlineBanner} />
      <OnboardingModal open={showOnboarding} onClose={() => setShowOnboarding(false)} language={language} />
    </div>
  );
}
