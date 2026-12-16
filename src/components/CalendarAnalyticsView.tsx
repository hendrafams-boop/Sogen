import React, {useMemo, useState} from 'react';
import {
  BarChart3,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Search,
  Trash2,
} from 'lucide-react';
import type {SocialPostRecord} from '../types';

interface CalendarAnalyticsViewProps {
  posts: SocialPostRecord[];
  onLoadIntoStudio: (post: SocialPostRecord) => void;
  onUpdateMetrics: (postId: string, metrics: {views: number; likes: number; comments: number; shares: number}) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const CalendarAnalyticsView: React.FC<CalendarAnalyticsViewProps> = ({
  posts,
  onLoadIntoStudio,
  onUpdateMetrics,
  onDeletePost,
  onNotify,
}) => {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [editingMetricsPost, setEditingMetricsPost] = useState<SocialPostRecord | null>(null);
  const [metricForm, setMetricForm] = useState({views: 0, likes: 0, comments: 0, shares: 0});
  const [benchmarkNote, setBenchmarkNote] = useState<string>('');

  const metricsSummary = useMemo(() => {
    const totals = posts.reduce(
      (acc, p) => ({
        views: acc.views + (p.views || 0),
        likes: acc.likes + (p.likes || 0),
        comments: acc.comments + (p.comments || 0),
        shares: acc.shares + (p.shares || 0),
      }),
      {views: 0, likes: 0, comments: 0, shares: 0}
    );
    const engagementRate =
      totals.views > 0
        ? (((totals.likes + totals.comments + totals.shares) / totals.views) * 100).toFixed(2)
        : '0.00';

    const bestPost = [...posts].sort(
      (a, b) =>
        (b.likes || 0) + (b.comments || 0) + (b.shares || 0) - ((a.likes || 0) + (a.comments || 0) + (a.shares || 0))
    )[0];

    return {...totals, engagementRate, bestPost};
  }, [posts]);

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{day: number | null; dateStr: string; items: SocialPostRecord[]}> = [];
    for (let i = 0; i < firstDayIdx; i++) {
      cells.push({day: null, dateStr: '', items: []});
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const dateStr = `${year}-${mm}-${dd}`;
      const items = posts.filter((p) => p.scheduledAt && p.scheduledAt.startsWith(dateStr));
      cells.push({day: d, dateStr, items});
    }
    return cells;
  }, [currentMonth, posts]);

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.postType.toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [posts, searchQuery, statusFilter]);

  const openMetricsEditor = async (post: SocialPostRecord) => {
    setEditingMetricsPost(post);
    setMetricForm({
      views: post.views || 0,
      likes: post.likes || 0,
      comments: post.comments || 0,
      shares: post.shares || 0,
    });
    try {
      const res = await fetch(
        `/api/analytics/${encodeURIComponent(post.id)}?views=${post.views || 0}&likes=${post.likes || 0}&comments=${post.comments || 0}&shares=${post.shares || 0}`
      );
      if (res.ok) {
        const data = await res.json();
        setBenchmarkNote(`${data.engagementRate}% ER — ${data.benchmarkId}`);
      }
    } catch {
      setBenchmarkNote('');
    }
  };

  const monthTitle = currentMonth.toLocaleDateString('id-ID', {month: 'long', year: 'numeric'});

  return (
    <div className="space-y-6">
      {/* KPI Metrics Row */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Tayangan (Views)</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {metricsSummary.views.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Suka (Likes)</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {metricsSummary.likes.toLocaleString('id-ID')}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Komentar & Bagikan</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono-num">
            {(metricsSummary.comments + metricsSummary.shares).toLocaleString('id-ID')}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Engagement Rate</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-num">
            {metricsSummary.engagementRate}%
          </p>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Konten Terbaik</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
            {metricsSummary.bestPost ? metricsSummary.bestPost.title : 'Belum ada data'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {metricsSummary.bestPost ? metricsSummary.bestPost.postType : 'Buat konten pertama'}
          </p>
        </div>
      </section>

      {/* Content Calendar */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <CalendarIcon className="h-5 w-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Kalender Konten</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
              }
              aria-label="Bulan sebelumnya"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 min-w-[140px] text-center capitalize">
              {monthTitle}
            </span>
            <button
              type="button"
              onClick={() =>
                setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
              }
              aria-label="Bulan berikutnya"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
          {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((cell, idx) => (
            <div
              key={idx}
              className={`min-h-[74px] sm:min-h-[92px] rounded-xl border p-1.5 text-xs ${
                cell.day
                  ? 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50'
                  : 'border-transparent bg-transparent'
              }`}
            >
              {cell.day && (
                <>
                  <div className="font-mono-num text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {cell.day}
                  </div>
                  <div className="mt-1 space-y-1">
                    {cell.items.slice(0, 2).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onLoadIntoStudio(item)}
                        className="w-full text-left rounded bg-emerald-600/10 dark:bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-200 truncate hover:bg-emerald-600/20"
                      >
                        {item.title}
                      </button>
                    ))}
                    {cell.items.length > 2 && (
                      <div className="text-[10px] text-slate-500 font-mono-num">+{cell.items.length - 2} lagi</div>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Content History Table / List */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Riwayat & Performa Konten</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Kelola konten tersimpan, muat ulang ke Studio, atau catat metrik performa aktual.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul atau tipe..."
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {['all', 'published', 'scheduled', 'in_review', 'draft'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {st === 'all' ? 'Semua' : st.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Belum ada konten yang cocok dengan filter ini.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Buat konten baru di Studio lalu klik Posting Sekarang atau Jadwalkan.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
            {filteredPosts.map((post) => {
              const er =
                post.views > 0
                  ? (((post.likes + post.comments + post.shares) / post.views) * 100).toFixed(1)
                  : '0.0';
              return (
                <div
                  key={post.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400 uppercase">
                        {post.status.replace('_', ' ')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{post.postType}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{post.aspectRatio}</span>
                      {post.scheduledAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{post.scheduledAt.replace('T', ' ')}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white truncate">{post.title}</h3>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 line-clamp-1">{post.caption}</p>
                    <div className="mt-1.5 flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                      <span>{(post.views || 0).toLocaleString('id-ID')} views</span>
                      <span>{(post.likes || 0).toLocaleString('id-ID')} likes</span>
                      <span>{er}% ER</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openMetricsEditor(post)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      Metrik
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoadIntoStudio(post)}
                      className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeletePost(post.id);
                        onNotify('success', 'Konten dihapus dari riwayat.');
                      }}
                      aria-label="Hapus konten"
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Metrics Modal */}
      {editingMetricsPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Perbarui Metrik Performa</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">{editingMetricsPost.title}</p>
            {benchmarkNote && (
              <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {benchmarkNote}
              </p>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3">
              {(['views', 'likes', 'comments', 'shares'] as const).map((field) => (
                <div key={field}>
                  <label className="block text-xs font-semibold capitalize text-slate-700 dark:text-slate-200 mb-1">
                    {field}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={metricForm[field]}
                    onChange={(e) =>
                      setMetricForm((prev) => ({...prev, [field]: Math.max(0, Number(e.target.value))}))
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono-num"
                  />
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingMetricsPost(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onUpdateMetrics(editingMetricsPost.id, metricForm);
                  setEditingMetricsPost(null);
                  onNotify('success', 'Metrik analitik berhasil diperbarui.');
                }}
                className="min-h-[42px] rounded-xl bg-slate-900 dark:bg-emerald-600 px-5 py-2 text-sm font-semibold text-white"
              >
                Simpan Metrik
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
