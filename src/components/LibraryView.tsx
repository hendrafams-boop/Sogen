import React, {useState} from 'react';
import {Bookmark, Check, Link2, Palette, Plus, Trash2} from 'lucide-react';
import {STUDIO_TEMPLATES} from '../constants';
import type {BrandKitRecord, ConnectedAccountRecord, SavedTemplateRecord} from '../types';

interface LibraryViewProps {
  brandKit: BrandKitRecord;
  templates: SavedTemplateRecord[];
  accounts: ConnectedAccountRecord[];
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onSaveBrandKit: (kit: Omit<BrandKitRecord, 'id' | 'ownerUid'>) => Promise<void>;
  onUseTemplate: (tpl: SavedTemplateRecord) => void;
  onDeleteTemplate: (id: string) => Promise<void>;
  onAddAccount: (acc: Omit<ConnectedAccountRecord, 'id' | 'ownerUid'>) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  brandKit,
  templates,
  accounts,
  isAuthenticated,
  onRequireAuth,
  onSaveBrandKit,
  onUseTemplate,
  onDeleteTemplate,
  onAddAccount,
  onDeleteAccount,
  onNotify,
}) => {
  const [kitForm, setKitForm] = useState({
    brandName: brandKit.brandName,
    primaryColor: brandKit.primaryColor,
    secondaryColor: brandKit.secondaryColor,
    fontPreference: brandKit.fontPreference,
    watermarkText: brandKit.watermarkText,
    autoWatermark: brandKit.autoWatermark,
  });

  const [accForm, setAccForm] = useState<{
    platform: 'instagram' | 'facebook' | 'tiktok' | 'threads';
    handle: string;
    accountName: string;
    followersCount: number;
  }>({
    platform: 'instagram',
    handle: '',
    accountName: '',
    followersCount: 1200,
  });
  const [oauthStatusNote, setOauthStatusNote] = useState<string>('');

  const handleConnectAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!accForm.handle.trim() || !accForm.accountName.trim()) {
      onNotify('error', 'Isi nama akun dan handle media sosial.');
      return;
    }
    try {
      const res = await fetch('/api/connect-account', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(accForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menghubungkan akun.');

      await onAddAccount({
        ...accForm,
        status: 'connected',
      });
      setOauthStatusNote(
        data.oauthConfigured
          ? 'Kredensial OAuth terdeteksi di server.'
          : 'Akun disimpan ke workspace (untuk auto-posting langsung, tambahkan Meta/TikTok OAuth key di environment server).'
      );
      setAccForm({platform: 'instagram', handle: '', accountName: '', followersCount: 1200});
      onNotify('success', 'Akun media sosial berhasil ditambahkan ke workspace.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah akun.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Brand Kit */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
            <Palette className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Brand Kit</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Warna, font, dan watermark otomatis diterapkan ke visual Studio.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">Nama Brand / Toko</label>
              <input
                type="text"
                maxLength={80}
                value={kitForm.brandName}
                onChange={(e) => setKitForm((p) => ({...p, brandName: e.target.value}))}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Warna Utama</label>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
                  <input
                    type="color"
                    value={kitForm.primaryColor}
                    onChange={(e) => setKitForm((p) => ({...p, primaryColor: e.target.value}))}
                    className="h-7 w-9 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono-num">{kitForm.primaryColor}</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Warna Sekunder</label>
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5">
                  <input
                    type="color"
                    value={kitForm.secondaryColor}
                    onChange={(e) => setKitForm((p) => ({...p, secondaryColor: e.target.value}))}
                    className="h-7 w-9 rounded border-0 bg-transparent cursor-pointer"
                  />
                  <span className="text-xs font-mono-num">{kitForm.secondaryColor}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Preferensi Font Visual</label>
              <select
                value={kitForm.fontPreference}
                onChange={(e) => setKitForm((p) => ({...p, fontPreference: e.target.value}))}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              >
                <option value="Bricolage Grotesque">Bricolage Grotesque (Modern UMKM)</option>
                <option value="Plus Jakarta Sans">Plus Jakarta Sans (Bersih & Profesional)</option>
                <option value="Playfair Display">Playfair Display (Elegan & Fashion)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Teks Watermark</label>
              <input
                type="text"
                maxLength={60}
                value={kitForm.watermarkText}
                onChange={(e) => setKitForm((p) => ({...p, watermarkText: e.target.value}))}
                placeholder="@namatoko.id"
                className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={kitForm.autoWatermark}
                onChange={(e) => setKitForm((p) => ({...p, autoWatermark: e.target.checked}))}
                className="h-4 w-4 accent-emerald-600"
              />
              Terapkan watermark otomatis pada preview & ekspor PNG
            </label>

            <button
              type="button"
              onClick={async () => {
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                await onSaveBrandKit(kitForm);
                onNotify('success', 'Brand Kit berhasil disimpan.');
              }}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 dark:bg-emerald-600 px-4 text-sm font-semibold text-white hover:opacity-90"
            >
              <Check className="h-4 w-4" />
              Simpan Brand Kit
            </button>
          </div>
        </section>

        {/* Connected Accounts & Saved Templates */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Link2 className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Akun Media Sosial Terhubung</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kelola kanal Instagram Business, Facebook Page, TikTok Business, dan Threads.
                </p>
              </div>
            </div>

            <form onSubmit={handleConnectAccount} className="mt-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <select
                value={accForm.platform}
                onChange={(e) =>
                  setAccForm((p) => ({
                    ...p,
                    platform: e.target.value as 'instagram' | 'facebook' | 'tiktok' | 'threads',
                  }))
                }
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs font-semibold"
              >
                <option value="instagram">Instagram Business</option>
                <option value="tiktok">TikTok Business</option>
                <option value="facebook">Facebook Page</option>
                <option value="threads">Threads</option>
              </select>
              <input
                type="text"
                placeholder="Nama Bisnis"
                value={accForm.accountName}
                onChange={(e) => setAccForm((p) => ({...p, accountName: e.target.value}))}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <input
                type="text"
                placeholder="@handle"
                value={accForm.handle}
                onChange={(e) => setAccForm((p) => ({...p, handle: e.target.value}))}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
              />
              <button
                type="submit"
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-emerald-600 px-3 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" /> Hubungkan
              </button>
            </form>

            {oauthStatusNote && (
              <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">{oauthStatusNote}</p>
            )}

            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {accounts.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">Belum ada akun terhubung. Tambahkan kanal di atas.</p>
              ) : (
                accounts.map((acc) => (
                  <div key={acc.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {acc.accountName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {acc.platform.toUpperCase()} · {acc.handle} ·{' '}
                        <span className="font-mono-num">{acc.followersCount.toLocaleString('id-ID')}</span> pengikut
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteAccount(acc.id)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      aria-label="Putuskan akun"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Saved Templates & Hashtag Sets */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <div className="flex items-center gap-2.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              <Bookmark className="h-5 w-5 text-emerald-600" />
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Template Tersimpan & Aset Media</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Pakai ulang struktur caption, set hashtag, atau latar studio kurasi.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {templates.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  Belum ada template tersimpan. Klik &ldquo;Simpan Jadi Template&rdquo; di Studio untuk menyimpannya di sini.
                </p>
              ) : (
                templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{tpl.name}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tpl.postType} · {tpl.tone} · {tpl.hashtagSet.length} hashtag
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUseTemplate(tpl)}
                        className="min-h-[36px] px-3 rounded-lg bg-slate-900 dark:bg-emerald-600 text-xs font-semibold text-white"
                      >
                        Pakai
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTemplate(tpl.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        aria-label="Hapus template"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Curated Studio Media Assets */}
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">
                Pustaka Latar Studio Kurasi
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {STUDIO_TEMPLATES.filter((t) => Boolean(t.imageUrl)).map((tpl) => (
                  <div
                    key={tpl.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950"
                  >
                    <img
                      src={tpl.imageUrl}
                      alt={tpl.name}
                      referrerPolicy="no-referrer"
                      className="h-24 w-full object-cover"
                    />
                    <div className="p-2">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">{tpl.name}</p>
                      <p className="text-[10px] text-slate-500 truncate">{tpl.category}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
