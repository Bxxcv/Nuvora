import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { FileText, Loader2, MessageCircle, Paperclip, RefreshCw, Search, Send, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import supabase from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { formatDateTime, timeAgo } from '../lib/format';
import { EmptyState, ErrorState, PageHeader, useToast } from '../components/UI';

type SupportAttachment = {
  id: number;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  url?: string | null;
};

type SupportMessage = {
  id: number;
  sender: 'user' | 'support';
  body: string;
  created_at: string;
  author_name?: string;
  attachments: SupportAttachment[];
};

type SupportThread = {
  tenant_id: string;
  user_id: string;
  tenant_name: string;
  user_name: string;
  user_email: string;
  user_role: string;
  message_count: number;
  last_message_at: string;
  last_sender: 'user' | 'support';
  last_body: string;
};

type SupportThreadDetail = {
  tenant_id: string;
  user_id: string;
  tenant_name: string;
  user_name: string;
  user_email: string;
  user_role: string;
  messages: SupportMessage[];
};

type SelectedThread = { tenant_id: string; user_id: string };

type PendingFile = {
  id: string;
  file: File;
  previewUrl: string;
};

const MAX_FILES = 3;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const FILE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};
const FILE_ACCEPT = Object.keys(FILE_TYPES).join(',');

function makeStorageKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || '').join('');
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
}

export default function SupportChatPage() {
  const { toast } = useToast();
  const { admin } = useAuth();
  const adminName = admin?.name || 'Support Nuvora';
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(true);
  const [threadsError, setThreadsError] = useState('');
  const [search, setSearch] = useState('');

  const [selected, setSelected] = useState<SelectedThread | null>(null);
  const selectedRef = useRef<SelectedThread | null>(null);
  const [detail, setDetail] = useState<SupportThreadDetail | null>(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [threadError, setThreadError] = useState('');

  const [reply, setReply] = useState('');
  const [replyError, setReplyError] = useState('');
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [sending, setSending] = useState(false);
  const [userTyping, setUserTyping] = useState(false);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingChannelRef = useRef<RealtimeChannel | null>(null);
  const typingHideRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);

  const loadThreads = useCallback(async (term: string, showLoading: boolean) => {
    if (showLoading) setLoadingThreads(true);
    try {
      const qs = new URLSearchParams();
      if (term.trim()) qs.set('search', term.trim());
      const res = await apiRequest<SupportThread[]>(`/api/support?${qs.toString()}`);
      setThreads(res || []);
      setThreadsError('');
    } catch (err) {
      setThreadsError((err as Error).message);
    } finally {
      setLoadingThreads(false);
    }
  }, []);

  const loadDetail = useCallback(async (target: SelectedThread, showLoading: boolean) => {
    if (showLoading) setLoadingThread(true);
    try {
      const qs = new URLSearchParams({ view: 'thread', tenant_id: target.tenant_id, user_id: target.user_id });
      const res = await apiRequest<SupportThreadDetail>(`/api/support?${qs.toString()}`);
      if (selectedRef.current?.tenant_id !== target.tenant_id || selectedRef.current?.user_id !== target.user_id) return;
      setDetail(res);
      setThreadError('');
    } catch (err) {
      if (selectedRef.current?.tenant_id === target.tenant_id && selectedRef.current?.user_id === target.user_id) {
        setThreadError((err as Error).message);
      }
    } finally {
      if (showLoading) setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadThreads(search, false), 300);
    return () => window.clearTimeout(timer);
  }, [search, loadThreads]);

  useEffect(() => {
    const timer = window.setInterval(() => void loadThreads(search, false), 10000);
    return () => window.clearInterval(timer);
  }, [search, loadThreads]);

  useEffect(() => {
    selectedRef.current = selected;
    if (!selected) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadDetail(selected, true);
    const timer = window.setInterval(() => void loadDetail(selected, false), 6000);
    return () => window.clearInterval(timer);
  }, [selected, loadDetail]);

  useEffect(() => {
    if (!selected) return;
    const channel = supabase.channel(`support-typing:${selected.tenant_id}:${selected.user_id}`, {
      config: { broadcast: { self: false } },
    });
    typingChannelRef.current = channel;
    channel.on('broadcast', { event: 'typing' }, (message) => {
      const payload = message.payload as { sender?: string; typing?: boolean } | undefined;
      if (payload?.sender !== 'user') return;
      if (typingHideRef.current) window.clearTimeout(typingHideRef.current);
      if (payload.typing === false) {
        setUserTyping(false);
        typingHideRef.current = null;
        return;
      }
      setUserTyping(true);
      typingHideRef.current = window.setTimeout(() => {
        setUserTyping(false);
        typingHideRef.current = null;
      }, 3000);
    }).subscribe();
    return () => {
      if (typingHideRef.current) {
        window.clearTimeout(typingHideRef.current);
        typingHideRef.current = null;
      }
      typingChannelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [selected]);

  const sendTyping = (typing: boolean, force = false) => {
    const channel = typingChannelRef.current;
    if (!channel) return;
    const now = Date.now();
    if (typing && !force && now - lastTypingSentRef.current < 1200) return;
    lastTypingSentRef.current = now;
    void channel.send({
      type: 'broadcast',
      event: 'typing',
      payload: { sender: 'support', typing, name: adminName },
    });
  };

  const detailKey = detail ? `${detail.tenant_id}:${detail.user_id}` : '';
  const messageCount = detail?.messages.length ?? 0;
  useEffect(() => {
    const el = messagesScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [detailKey, messageCount, userTyping]);

  const clearPendingFiles = () => {
    setPendingFiles((prev) => {
      for (const file of prev) {
        if (file.previewUrl) URL.revokeObjectURL(file.previewUrl);
      }
      return [];
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const selectThread = (thread: SupportThread) => {
    if (sending) return;
    const target = { tenant_id: thread.tenant_id, user_id: thread.user_id };
    selectedRef.current = target;
    setSelected(target);
    setDetail(null);
    setThreadError('');
    setReply('');
    setReplyError('');
    setUserTyping(false);
    if (typingHideRef.current) {
      window.clearTimeout(typingHideRef.current);
      typingHideRef.current = null;
    }
    clearPendingFiles();
    setLoadingThread(true);
  };

  const handleFiles = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    const next = [...pendingFiles];
    for (const file of Array.from(incoming)) {
      if (next.length >= MAX_FILES) {
        toast('Lampiran terlalu banyak. Maksimal 3 file untuk setiap balasan.', 'error');
        break;
      }
      if (!FILE_TYPES[file.type]) {
        toast('Format lampiran tidak didukung. Gunakan gambar PNG, JPG, WebP, atau PDF.', 'error');
        continue;
      }
      if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
        toast('Ukuran lampiran tidak sesuai. Setiap file harus lebih dari 0 dan maksimal 5 MB.', 'error');
        continue;
      }
      next.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
      });
    }
    setPendingFiles(next);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removePendingFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleReply = async () => {
    if (sending) return;
    if (!selected) {
      setReplyError('Pilih percakapan terlebih dahulu sebelum mengirim balasan. Klik salah satu percakapan di daftar kiri.');
      return;
    }
    if (!reply.trim() && pendingFiles.length === 0) {
      setReplyError('Tulis isi balasan atau tambahkan minimal satu lampiran sebelum mengirim.');
      return;
    }
    setReplyError('');
    const target = selected;
    const files = pendingFiles;
    setSending(true);
    sendTyping(false, true);
    const uploaded: { storage_path: string; file_name: string; mime_type: string; size_bytes: number }[] = [];
    try {
      for (const pending of files) {
        const ext = FILE_TYPES[pending.file.type];
        const path = `${target.tenant_id}/${target.user_id}/${makeStorageKey()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('support-attachments')
          .upload(path, pending.file, { contentType: pending.file.type, upsert: false });
        if (uploadError) throw new Error('Gagal mengunggah lampiran. Periksa koneksi lalu coba lagi.');
        uploaded.push({
          storage_path: path,
          file_name: pending.file.name.slice(0, 180),
          mime_type: pending.file.type,
          size_bytes: pending.file.size,
        });
      }
      await apiRequest('/api/support', {
        method: 'POST',
        body: JSON.stringify({
          action: 'reply',
          tenant_id: target.tenant_id,
          user_id: target.user_id,
          body: reply.trim(),
          attachments: uploaded,
        }),
      });
      setReply('');
      setReplyError('');
      for (const pending of files) {
        if (pending.previewUrl) URL.revokeObjectURL(pending.previewUrl);
      }
      setPendingFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadDetail(target, false);
      await loadThreads(search, false);
      toast(uploaded.length ? 'Balasan dan lampiran terkirim ke pengguna.' : 'Balasan terkirim ke pengguna.', 'success');
    } catch (err) {
      if (uploaded.length > 0) {
        void supabase.storage.from('support-attachments').remove(uploaded.map((u) => u.storage_path));
      }
      const failureMessage = (err as Error).message || 'Balasan gagal dikirim. Periksa koneksi lalu coba lagi.';
      setReplyError(`${failureMessage} Tulis ulang balasan lalu coba kirim lagi.`);
      toast(failureMessage, 'error');
    } finally {
      setSending(false);
    }
  };

  const refreshAll = () => {
    void loadThreads(search, true);
    if (selected) {
      setLoadingThread(true);
      void loadDetail(selected, false).finally(() => setLoadingThread(false));
    }
  };

  return (
    <div>
      <PageHeader
        title="Chat Layanan"
        subtitle="Inbox percakapan pengguna dan balasan tim support Nuvora."
        actions={
          <button
            type="button"
            onClick={refreshAll}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingThreads ? 'animate-spin' : ''}`} /> Muat ulang
          </button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <aside className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                name="support_search"
                maxLength={80}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pengguna, usaha, atau pesan..."
                aria-label="Cari percakapan"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-[#0047FF] focus:bg-white"
              />
            </div>
            <p className="mt-2 px-1 text-[10.5px] text-slate-400">
              {threads.length} percakapan · diperbarui otomatis
            </p>
          </div>

          <div className="scroll-thin max-h-[calc(100dvh-290px)] min-h-[280px] overflow-y-auto">
            {loadingThreads ? (
              <div className="flex min-h-[200px] items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" /> Memuat percakapan…
              </div>
            ) : threadsError ? (
              <div className="p-3"><ErrorState message={threadsError} onRetry={() => void loadThreads(search, true)} /></div>
            ) : threads.length === 0 ? (
              <div className="p-3">
                <EmptyState
                  title={search.trim() ? 'Tidak ada percakapan cocok' : 'Belum ada percakapan'}
                  description={search.trim() ? 'Coba kata kunci lain atau kosongkan pencarian.' : 'Pesan dari halaman Chat Layanan pengguna akan muncul di sini.'}
                />
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {threads.map((thread) => {
                  const active = selected?.tenant_id === thread.tenant_id && selected?.user_id === thread.user_id;
                  const awaitingReply = thread.last_sender === 'user';
                  const preview = thread.last_body?.trim() || 'Lampiran';
                  return (
                    <button
                      key={`${thread.tenant_id}-${thread.user_id}`}
                      type="button"
                      onClick={() => selectThread(thread)}
                      disabled={sending}
                      className={`flex w-full items-start gap-3 px-3.5 py-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${active ? 'bg-[#EFF4FF]' : 'bg-white hover:bg-slate-50'}`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold ${awaitingReply ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                        {initials(thread.user_name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-slate-900">{thread.user_name}</span>
                          <span className="shrink-0 text-[10px] text-slate-400">{timeAgo(thread.last_message_at)}</span>
                        </span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-slate-500">
                          <span className="truncate">{thread.tenant_name}</span>
                          {awaitingReply ? (
                            <span className="shrink-0 rounded-full bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 ring-1 ring-amber-200">Perlu dibalas</span>
                          ) : (
                            <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 ring-1 ring-emerald-200">Sudah dibalas</span>
                          )}
                        </span>
                        <span className="mt-1 line-clamp-2 block text-[11px] leading-snug text-slate-500">
                          {thread.last_sender === 'support' ? 'Support: ' : ''}{preview}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        <section className="flex min-h-[600px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#0047FF]"><MessageCircle className="h-6 w-6" /></span>
              <h3 className="mt-3 text-sm font-bold text-slate-800">Pilih percakapan</h3>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">Pilih pengguna di daftar kiri untuk membaca pesan dan lampiran, lalu balas dari sini.</p>
            </div>
          ) : loadingThread && !detail ? (
            <div className="flex flex-1 items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" /> Memuat percakapan…
            </div>
          ) : threadError && !detail ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <div className="w-full max-w-lg"><ErrorState message={threadError} onRetry={() => { setLoadingThread(true); void loadDetail(selected, false).finally(() => setLoadingThread(false)); }} /></div>
            </div>
          ) : detail ? (
            <>
              <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF4FF] text-xs font-extrabold text-[#0047FF]">{initials(detail.user_name)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-slate-900">{detail.user_name}</p>
                    {detail.user_role && (
                      <span className={`rounded-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider ${detail.user_role === 'owner' ? 'bg-[#EEF3FF] text-[#0047FF]' : 'bg-slate-100 text-slate-600'}`}>
                        {detail.user_role === 'owner' ? 'Pemilik' : 'Karyawan'}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-slate-500">{detail.tenant_name} · {detail.user_email || 'Email tidak tersedia'}</p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10.5px] font-semibold text-slate-600">{detail.messages.length} pesan</span>
              </div>

              <div ref={messagesScrollRef} className="scroll-thin flex-1 space-y-4 overflow-y-auto bg-slate-50/60 px-4 py-4 sm:px-5" style={{ maxHeight: 'calc(100dvh - 430px)', minHeight: 300 }}>
                {detail.messages.map((message) => {
                  const isSupport = message.sender === 'support';
                  return (
                    <div key={message.id} className={`flex ${isSupport ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs sm:max-w-[76%] ${isSupport ? 'rounded-br-sm bg-[#0047FF] text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700'}`}>
                        <div className={`mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-bold ${isSupport ? 'text-blue-100' : 'text-slate-500'}`}>
                          <span>{isSupport ? `${message.author_name || 'Support Nuvora'} · Support` : (message.author_name || detail.user_name)}</span>
                          <span className={`font-medium ${isSupport ? 'text-blue-200' : 'text-slate-400'}`}>{formatDateTime(message.created_at)}</span>
                        </div>
                        {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
                        {message.attachments.length > 0 && (
                          <div className={`space-y-2 ${message.body ? 'mt-2' : ''}`}>
                            {message.attachments.map((att) => {
                              const isImage = att.mime_type.startsWith('image/');
                              if (isImage) {
                                return (
                                  <div key={att.id} className="space-y-1">
                                    {att.url ? (
                                      <a href={att.url} target="_blank" rel="noreferrer" title={`Buka ${att.file_name}`} className="block overflow-hidden rounded-xl border border-black/10 bg-white/10">
                                        <img src={att.url} alt={att.file_name} loading="lazy" className="max-h-64 w-full max-w-[320px] object-cover" />
                                      </a>
                                    ) : (
                                      <div className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${isSupport ? 'border-blue-300/40 bg-blue-500/30 text-blue-50' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                                        <FileText className="h-4 w-4 shrink-0" /> Tautan lampiran belum tersedia
                                      </div>
                                    )}
                                    <p className={`truncate text-[10px] ${isSupport ? 'text-blue-100' : 'text-slate-400'}`}>{att.file_name} · {formatBytes(att.size_bytes)}</p>
                                  </div>
                                );
                              }
                              return att.url ? (
                                <a key={att.id} href={att.url} target="_blank" rel="noreferrer" className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition ${isSupport ? 'border-blue-300/40 bg-blue-500/30 text-white hover:bg-blue-500/50' : 'border-slate-200 bg-slate-50 text-[#0047FF] hover:border-blue-300'}`}>
                                  <FileText className="h-4 w-4 shrink-0" />
                                  <span className="min-w-0 flex-1 truncate">{att.file_name}</span>
                                  <span className={`shrink-0 text-[10px] font-medium ${isSupport ? 'text-blue-100' : 'text-slate-400'}`}>{formatBytes(att.size_bytes)}</span>
                                </a>
                              ) : (
                                <div key={att.id} className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${isSupport ? 'border-blue-300/40 bg-blue-500/30 text-white' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                                  <FileText className="h-4 w-4 shrink-0" />
                                  <span className="min-w-0 flex-1 truncate">{att.file_name}</span>
                                  <span className="shrink-0 text-[10px] font-medium opacity-80">Tautan belum tersedia</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {userTyping && (
                  <div className="flex animate-fade-up justify-start" role="status" aria-live="polite">
                    <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-3 shadow-xs">
                      <span className="sr-only">Pengguna sedang mengetik</span>
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s] motion-reduce:animate-none" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s] motion-reduce:animate-none" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 motion-reduce:animate-none" />
                    </div>
                  </div>
                )}
              </div>

              {threadError && (
                <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-[11px] font-medium text-amber-800">{threadError}</div>
              )}

              <form
                onSubmit={(e) => { e.preventDefault(); void handleReply(); }}
                noValidate
                className="border-t border-slate-100 bg-white px-4 py-3.5 sm:px-5"
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="support-reply" className="text-[11px] font-bold text-slate-700">Balas sebagai Support Nuvora</label>
                  <span className="text-[10px] text-slate-400">Lampiran: gambar/PDF, maks. 5 MB, 3 file</span>
                </div>
                {replyError && (
                  <div id="support-reply-error" role="alert" className="mb-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                    {replyError}
                  </div>
                )}
                {pendingFiles.length > 0 && (
                  <div className="mb-2.5 grid gap-1.5 sm:grid-cols-2">
                    {pendingFiles.map((pending) => (
                      <div key={pending.id} className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/60 px-2.5 py-2">
                        {pending.previewUrl ? (
                          <img src={pending.previewUrl} alt={pending.file.name} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
                        ) : (
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#0047FF] ring-1 ring-blue-100"><FileText className="h-4 w-4" /></span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-semibold text-slate-700">{pending.file.name}</p>
                          <p className="text-[10px] text-slate-400">{formatBytes(pending.file.size)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removePendingFile(pending.id)}
                          disabled={sending}
                          aria-label={`Hapus lampiran ${pending.file.name}`}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-rose-600 disabled:opacity-50"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    name="support_attachments"
                    accept={FILE_ACCEPT}
                    multiple
                    aria-label="Pilih lampiran balasan"
                    className="hidden"
                    onChange={(e) => { handleFiles(e.target.files); setReplyError(''); }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sending || pendingFiles.length >= MAX_FILES}
                    title="Tambah lampiran (gambar/PDF, maks. 5 MB, maks. 3 file)"
                    aria-label="Tambah lampiran balasan"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-[#0047FF]/40 hover:text-[#0047FF] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <textarea
                    id="support-reply"
                    name="reply"
                    rows={3}
                    maxLength={2000}
                    autoComplete="off"
                    enterKeyHint="send"
                    aria-invalid={Boolean(replyError)}
                    aria-describedby={replyError ? 'support-reply-error' : undefined}
                    value={reply}
                    onChange={(e) => {
                      setReply(e.target.value);
                      setReplyError('');
                      if (e.target.value.trim() && !sending) sendTyping(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleReply();
                      }
                    }}
                    placeholder="Tulis balasan untuk pengguna… (Enter untuk kirim, Shift+Enter baris baru)"
                    className="min-h-[76px] min-w-0 flex-1 resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-xs leading-relaxed text-slate-800 outline-none transition focus:border-[#0047FF] focus:ring-2 focus:ring-[#0047FF]/20"
                  />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] text-slate-400">{reply.length}/2000 karakter · balasan muncul di halaman Chat Layanan pengguna.</span>
                  <button
                    type="submit"
                    disabled={sending || (!reply.trim() && pendingFiles.length === 0)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0047FF] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0038CC] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    {sending ? 'Mengirim…' : 'Kirim Balasan'}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-xs text-slate-400">Pilih percakapan untuk melihat pesan.</div>
          )}
        </section>
      </div>
    </div>
  );
}
