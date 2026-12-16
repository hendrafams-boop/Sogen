import React, {useMemo, useState} from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  BioLinkRecord,
  InboxCommentRecord,
  LeadEntryRecord,
  SocialPostRecord,
  WorkspaceMemberRecord,
} from '../types';

interface BusinessTeamViewProps {
  posts: SocialPostRecord[];
  bioLinks: BioLinkRecord[];
  leads: LeadEntryRecord[];
  inboxComments: InboxCommentRecord[];
  members: WorkspaceMemberRecord[];
  brandName: string;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onCreateBioLink: (item: Omit<BioLinkRecord, 'id' | 'ownerUid'>) => Promise<void>;
  onToggleBioLink: (id: string, active: boolean) => Promise<void>;
  onDeleteBioLink: (id: string) => Promise<void>;
  onCreateLead: (lead: Omit<LeadEntryRecord, 'id' | 'ownerUid'>) => Promise<void>;
  onCreateComment: (cmt: Omit<InboxCommentRecord, 'id' | 'ownerUid'>) => Promise<void>;
  onReplyComment: (id: string, replyText: string) => Promise<void>;
  onApprovePost: (postId: string, status: SocialPostRecord['status'], note: string) => Promise<void>;
  onAddMember: (member: {uid: string; displayName: string; role: 'owner' | 'editor' | 'reviewer'}) => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const BusinessTeamView: React.FC<BusinessTeamViewProps> = ({
  posts,
  bioLinks,
  leads,
  inboxComments,
  members,
  brandName,
  isAuthenticated,
  onRequireAuth,
  onCreateBioLink,
  onToggleBioLink,
  onDeleteBioLink,
  onCreateLead,
  onCreateComment,
  onReplyComment,
  onApprovePost,
  onAddMember,
  onNotify,
}) => {
  const [linkForm, setLinkForm] = useState({label: '', url: 'https://', category: 'WhatsApp / Order'});
  const [leadForm, setLeadForm] = useState({
    name: '',
    contact: '',
    sourcePlatform: 'Instagram',
    campaignTitle: '',
    estimatedValueIdr: 150000,
  });
  const [memberForm, setMemberForm] = useState<{
    uid: string;
    displayName: string;
    role: 'owner' | 'editor' | 'reviewer';
  }>({uid: '', displayName: '', role: 'editor'});

  const [newCommentForm, setNewCommentForm] = useState<{
    platform: 'instagram' | 'facebook' | 'tiktok' | 'threads';
    authorHandle: string;
    message: string;
  }>({platform: 'instagram', authorHandle: '@calon_pembeli', message: ''});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [loadingAiReplyId, setLoadingAiReplyId] = useState<string | null>(null);

  const reviewQueue = useMemo(() => posts.filter((p) => p.status === 'in_review'), [posts]);

  const totalRoiIdr = useMemo(() => {
    const bioRev = bioLinks.reduce((s, l) => s + (l.revenueIdr || 0), 0);
    const leadRev = leads.reduce((s, l) => s + (l.estimatedValueIdr || 0), 0);
    return bioRev + leadRev;
  }, [bioLinks, leads]);

  const generateAiReply = async (cmt: InboxCommentRecord) => {
    setLoadingAiReplyId(cmt.id);
    try {
      const res = await fetch('/api/ai-reply-suggestion', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          platform: cmt.platform,
          authorHandle: cmt.authorHandle,
          commentText: cmt.message,
          brandName,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal membuat saran balasan.');
      setReplyDrafts((prev) => ({...prev, [cmt.id]: data.reply}));
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuat saran balasan.');
    } finally {
      setLoadingAiReplyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* ROI Summary Banner */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Estimasi Nilai Konversi & ROI</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-num">
            Rp {totalRoiIdr.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Leads Masuk</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">{leads.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Menunggu Persetujuan Tim</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {reviewQueue.length}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Link in Bio Manager & Lead Tracker */}
        <div className="lg:col-span-6 space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Link in Bio Manager</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kelola tautan WhatsApp, Shopee/Tokopedia, dan katalog produk untuk bio media sosial.
                </p>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                if (!linkForm.label.trim() || !linkForm.url.trim()) return;
                await onCreateBioLink({
                  label: linkForm.label,
                  url: linkForm.url,
                  category: linkForm.category,
                  clicks: 0,
                  conversions: 0,
                  revenueIdr: 0,
                  active: true,
                });
                setLinkForm({label: '', url: 'https://', category: 'WhatsApp / Order'});
                onNotify('success', 'Link in Bio ditambahkan.');
              }}
              className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
            >
              <input
                type="text"
                placeholder="Label (mis: Order via WA)"
                value={linkForm.label}
                onChange={(e) => setLinkForm((p) => ({...p, label: e.target.value}))}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <input
                type="url"
                placeholder="https://wa.me/62..."
                value={linkForm.url}
                onChange={(e) => setLinkForm((p) => ({...p, url: e.target.value}))}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <button
                type="submit"
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Tambah Link
              </button>
            </form>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {bioLinks.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">Belum ada Link in Bio. Tambahkan link toko Anda di atas.</p>
              ) : (
                bioLinks.map((item) => (
                  <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1 hover:underline truncate"
                      >
                        {item.label}
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate font-mono-num">
                        {item.clicks} klik · {item.conversions} konversi · Rp {item.revenueIdr.toLocaleString('id-ID')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleBioLink(item.id, !item.active)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                          item.active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                        }`}
                      >
                        {item.active ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBioLink(item.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                        aria-label="Hapus link"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Lead Capture & ROI */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Lead Generation & ROI Tracker</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Catat prospek pelanggan & nilai transaksi dari tiap kampanye media sosial.
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                if (!leadForm.name.trim() || !leadForm.contact.trim()) return;
                await onCreateLead(leadForm);
                setLeadForm({
                  name: '',
                  contact: '',
                  sourcePlatform: 'Instagram',
                  campaignTitle: '',
                  estimatedValueIdr: 150000,
                });
                onNotify('success', 'Lead baru berhasil dicatat.');
              }}
              className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5"
            >
              <input
                type="text"
                placeholder="Nama Pelanggan"
                value={leadForm.name}
                onChange={(e) => setLeadForm((p) => ({...p, name: e.target.value}))}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <input
                type="text"
                placeholder="No. WA / Email"
                value={leadForm.contact}
                onChange={(e) => setLeadForm((p) => ({...p, contact: e.target.value}))}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <select
                value={leadForm.sourcePlatform}
                onChange={(e) => setLeadForm((p) => ({...p, sourcePlatform: e.target.value}))}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              >
                <option value="Instagram">Sumber: Instagram</option>
                <option value="TikTok">Sumber: TikTok</option>
                <option value="Facebook">Sumber: Facebook</option>
                <option value="Threads">Sumber: Threads</option>
              </select>
              <input
                type="number"
                min={0}
                placeholder="Nilai Transaksi (Rp)"
                value={leadForm.estimatedValueIdr}
                onChange={(e) => setLeadForm((p) => ({...p, estimatedValueIdr: Number(e.target.value)}))}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs font-mono-num"
              />
              <button
                type="submit"
                className="sm:col-span-2 min-h-[42px] rounded-xl bg-slate-900 dark:bg-emerald-600 text-xs font-semibold text-white"
              >
                Simpan Lead & Nilai ROI
              </button>
            </form>

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {leads.slice(0, 6).map((ld) => (
                <div key={ld.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{ld.name}</p>
                    <p className="text-slate-500">
                      {ld.sourcePlatform} · {ld.contact}
                    </p>
                  </div>
                  <span className="font-mono-num font-semibold text-emerald-700 dark:text-emerald-400">
                    Rp {ld.estimatedValueIdr.toLocaleString('id-ID')}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Team Collaboration, Approval Workflow & Unified Inbox */}
        <div className="lg:col-span-6 space-y-6">
          {/* Approval Workflow & Team */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Users className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Kolaborasi Tim & Approval</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Alur persetujuan Draft &rarr; Review &rarr; Approve &rarr; Post.
                </p>
              </div>
            </div>

            {reviewQueue.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">Tidak ada konten yang menunggu review saat ini.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {reviewQueue.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</p>
                      <p className="text-xs text-slate-500 truncate">{item.caption}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await onApprovePost(item.id, 'approved', 'Disetujui oleh Reviewer');
                          onNotify('success', 'Konten disetujui (Approved).');
                        }}
                        className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Setujui
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onApprovePost(item.id, 'draft', 'Perlu revisi copy');
                          onNotify('success', 'Dikembalikan ke Draft.');
                        }}
                        className="min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold"
                      >
                        Revisi
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                if (!memberForm.uid.trim() || !memberForm.displayName.trim()) return;
                await onAddMember(memberForm);
                setMemberForm({uid: '', displayName: '', role: 'editor'});
                onNotify('success', 'Anggota tim ditambahkan.');
              }}
              className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-2"
            >
              <input
                type="text"
                placeholder="Nama Anggota"
                value={memberForm.displayName}
                onChange={(e) => setMemberForm((p) => ({...p, displayName: e.target.value}))}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <input
                type="text"
                placeholder="User ID (UID)"
                value={memberForm.uid}
                onChange={(e) => setMemberForm((p) => ({...p, uid: e.target.value}))}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <select
                value={memberForm.role}
                onChange={(e) =>
                  setMemberForm((p) => ({...p, role: e.target.value as 'owner' | 'editor' | 'reviewer'}))
                }
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              >
                <option value="editor">Editor</option>
                <option value="reviewer">Reviewer</option>
                <option value="owner">Owner</option>
              </select>
              <button
                type="submit"
                className="min-h-[40px] rounded-xl bg-slate-900 dark:bg-emerald-600 px-3 text-xs font-semibold text-white"
              >
                Tambah Tim
              </button>
            </form>

            {members.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
                {members.map((m) => (
                  <span key={m.id}>
                    {m.displayName} ({m.role})
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Unified Comment Inbox */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <MessageSquare className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Unified Comment Inbox</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kelola & balas komentar pelanggan lintas platform dengan bantuan AI.
                </p>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                if (!newCommentForm.message.trim()) return;
                await onCreateComment({
                  platform: newCommentForm.platform,
                  authorHandle: newCommentForm.authorHandle || '@pelanggan',
                  message: newCommentForm.message,
                  replied: false,
                });
                setNewCommentForm((p) => ({...p, message: ''}));
                onNotify('success', 'Komentar dicatat ke Inbox.');
              }}
              className="mt-4 flex flex-wrap gap-2"
            >
              <select
                value={newCommentForm.platform}
                onChange={(e) =>
                  setNewCommentForm((p) => ({
                    ...p,
                    platform: e.target.value as 'instagram' | 'facebook' | 'tiktok' | 'threads',
                  }))
                }
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 text-xs"
              >
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="facebook">Facebook</option>
                <option value="threads">Threads</option>
              </select>
              <input
                type="text"
                placeholder="Catat komentar pelanggan masuk..."
                value={newCommentForm.message}
                onChange={(e) => setNewCommentForm((p) => ({...p, message: e.target.value}))}
                className="flex-1 min-w-[180px] min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <button
                type="submit"
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-semibold"
              >
                Catat
              </button>
            </form>

            <div className="mt-4 space-y-3">
              {inboxComments.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada komentar masuk di inbox.</p>
              ) : (
                inboxComments.map((cmt) => (
                  <div key={cmt.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {cmt.authorHandle} · {cmt.platform.toUpperCase()}
                      </span>
                      <span className={cmt.replied ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-semibold'}>
                        {cmt.replied ? 'Sudah Dibalas' : 'Perlu Balasan'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300">{cmt.message}</p>

                    {cmt.replied && cmt.replyText ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">Balasan Anda: {cmt.replyText}</p>
                    ) : (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          value={replyDrafts[cmt.id] || ''}
                          onChange={(e) => setReplyDrafts((prev) => ({...prev, [cmt.id]: e.target.value}))}
                          placeholder="Tulis balasan..."
                          className="flex-1 min-w-[160px] min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
                        />
                        <button
                          type="button"
                          disabled={loadingAiReplyId === cmt.id}
                          onClick={() => generateAiReply(cmt)}
                          className="min-h-[38px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold"
                        >
                          {loadingAiReplyId === cmt.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                          Saran AI
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const txt = replyDrafts[cmt.id] || '';
                            if (!txt.trim()) return;
                            await onReplyComment(cmt.id, txt);
                            onNotify('success', 'Balasan tersimpan.');
                          }}
                          className="min-h-[38px] rounded-lg bg-slate-900 dark:bg-emerald-600 px-3 text-xs font-semibold text-white"
                        >
                          Kirim
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
