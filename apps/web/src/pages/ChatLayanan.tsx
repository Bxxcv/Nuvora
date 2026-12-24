import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { ArrowUp, FileText, Loader2, MessageCircle, Paperclip, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { AppError, supabase } from '../lib/api';
import { WIB_TIME_ZONE, makeIdempotencyKey, todayISO } from '../lib/format';
import { NuvoraMascotAvatar } from '../components/NuvoraLogo';

type SupportAttachment = {
  id: number;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
};

type SupportMessage = {
  id: number;
  sender: 'user' | 'support';
  body: string;
  created_at: string;
  support_attachments?: SupportAttachment[] | null;
};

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

const QUICK_QUESTIONS = [
  'Cara menambah produk dan foto?',
  'Struk tidak tercetak, bagaimana?',
  'Bagaimana cara restok produk?',
];

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: WIB_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const sameDay = dateKey === todayISO();
  const time = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: WIB_TIME_ZONE });
  return sameDay ? time : `${date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: WIB_TIME_ZONE })} ${time}`;
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('id-ID', { maximumFractionDigits: 1 })} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;
}

export default function ChatLayanan() {
  const { profile, session, connection, showError, showToast } = usePos();
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [supportTyping, setSupportTyping] = useState(false);
  const messagesScrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const signedCacheRef = useRef<Map<string, { url: string; expiresAt: number }>>(new Map());
  const typingChannelRef = useRef<RealtimeChannel | null>(null);
  const typingHideRef = useRef<number | null>(null);
  const lastTypingSentRef = useRef(0);

  const fetchMessages = useCallback(async (notify = false) => {
    const { data, error } = await supabase
      .from('support_messages')
      .select('id, sender, body, created_at, support_attachments(id, file_name, mime_type, size_bytes, storage_path)')
      .order('created_at', { ascending: true })
      .limit(200);
    if (error) {
      setLoadError(true);
      if (notify) showError('Gagal memuat chat layanan', error);
    } else {
      const rows = ((data || []) as unknown as SupportMessage[]).map((row) => ({
        ...row,
        support_attachments: row.support_attachments || [],
      }));
      setMessages(rows);
      setLoadError(false);

      const paths = Array.from(new Set(rows.flatMap((m) => (m.support_attachments || []).map((a) => a.storage_path))));
      const now = Date.now();
      const missing = paths.filter((p) => {
        const cached = signedCacheRef.current.get(p);
        return !cached || cached.expiresAt - now < 60_000;
      });
      if (missing.length > 0) {
        const { data: signed } = await supabase.storage.from('support-attachments').createSignedUrls(missing, 3600);
        for (const item of signed || []) {
          if (item.path && item.signedUrl && !item.error) {
            signedCacheRef.current.set(item.path, { url: item.signedUrl, expiresAt: now + 3600_000 });
          }
        }
      }
      const nextUrls: Record<string, string> = {};
      for (const p of paths) {
        const cached = signedCacheRef.current.get(p);
        if (cached) nextUrls[p] = cached.url;
      }
      setUrls(nextUrls);
    }
    setLoading(false);
  }, [showError]);

  useEffect(() => {
    const initial = window.setTimeout(() => void fetchMessages(false), 0);
    const timer = window.setInterval(() => void fetchMessages(false), 5000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
    };
  }, [fetchMessages]);

  useEffect(() => {
    const el = messagesScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, supportTyping]);

  useEffect(() => {
    const tenantId = profile?.tenant_id;
    const userId = session?.user.id;
    if (!tenantId || !userId) return;
    const channel = supabase.channel(`support-typing:${tenantId}:${userId}`, {
      config: { broadcast: { self: false } },
    });
    typingChannelRef.current = channel;
    channel.on('broadcast', { event: 'typing' }, (message) => {
      const payload = message.payload as { sender?: string; typing?: boolean } | undefined;
      if (payload?.sender !== 'support') return;
      if (typingHideRef.current) window.clearTimeout(typingHideRef.current);
      if (payload.typing === false) {
        setSupportTyping(false);
        typingHideRef.current = null;
        return;
      }
      setSupportTyping(true);
      typingHideRef.current = window.setTimeout(() => {
        setSupportTyping(false);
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
  }, [profile?.tenant_id, session?.user.id]);

  const sendTyping = (typing: boolean, force = false) => {
    const channel = typingChannelRef.current;
    if (!channel) return;
    const now = Date.now();
    if (typing && !force && now - lastTypingSentRef.current < 1200) return;
    lastTypingSentRef.current = now;
    void channel.send({ type: 'broadcast', event: 'typing', payload: { sender: 'user', typing } });
  };

  const offline = connection === 'offline';

  const handleFiles = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    const next = [...pendingFiles];
    for (const file of Array.from(incoming)) {
      if (next.length >= MAX_FILES) {
        showError('Lampiran terlalu banyak', new AppError({
          code: 'SYS-00',
          what: 'Lampiran terlalu banyak',
          cause: 'Maksimal 3 file untuk setiap pesan.',
          nextLabel: 'Hapus salah satu lampiran lalu tambah lagi',
        }));
        break;
      }
      if (!FILE_TYPES[file.type]) {
        showError('Format lampiran tidak didukung', new AppError({
          code: 'SYS-00',
          what: 'Format lampiran tidak didukung',
          cause: 'Gunakan gambar PNG, JPG, WebP, atau dokumen PDF.',
          nextLabel: 'Pilih file lain',
        }));
        continue;
      }
      if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
        showError('Ukuran lampiran tidak sesuai', new AppError({
          code: 'SYS-00',
          what: 'Ukuran lampiran tidak sesuai',
          cause: 'Ukuran setiap file harus lebih dari 0 dan maksimal 5 MB.',
          nextLabel: 'Pilih file yang lebih kecil',
        }));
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

  const sendMessage = async (body: string) => {
    const trimmed = body.trim();
    if ((!trimmed && pendingFiles.length === 0) || sending || !profile || !session?.user.id) return;
    if (offline) {
      showError('Pesan belum terkirim', new AppError({
        code: 'SYNC-01',
        what: 'Pesan belum terkirim',
        cause: 'Perangkat sedang offline atau koneksi ke server terputus.',
        nextLabel: 'Sambungkan internet lalu kirim ulang',
      }));
      return;
    }
    setSending(true);
    sendTyping(false, true);
    const uploaded: { storage_path: string; file_name: string; mime_type: string; size_bytes: number }[] = [];
    try {
      for (const pending of pendingFiles) {
        const ext = FILE_TYPES[pending.file.type];
        const path = `${profile.tenant_id}/${session.user.id}/${makeIdempotencyKey()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('support-attachments')
          .upload(path, pending.file, { contentType: pending.file.type, upsert: false });
        if (uploadError) throw uploadError;
        uploaded.push({
          storage_path: path,
          file_name: pending.file.name.slice(0, 180),
          mime_type: pending.file.type,
          size_bytes: pending.file.size,
        });
      }
      const { error } = await supabase.rpc('send_support_message', {
        p_body: trimmed.slice(0, 2000),
        p_attachments: uploaded,
      });
      if (error) throw error;
      setText('');
      for (const pending of pendingFiles) {
        if (pending.previewUrl) URL.revokeObjectURL(pending.previewUrl);
      }
      setPendingFiles([]);
      await fetchMessages(true);
      showToast({
        type: 'success',
        title: uploaded.length ? 'Pesan dan lampiran terkirim' : 'Pesan terkirim',
        message: 'Tim support Nuvora akan membalas di halaman ini.',
      });
    } catch (error) {
      if (uploaded.length > 0) {
        void supabase.storage.from('support-attachments').remove(uploaded.map((u) => u.storage_path));
      }
      showError(uploaded.length ? 'Gagal mengirim pesan atau lampiran' : 'Gagal mengirim pesan', error);
    } finally {
      setSending(false);
    }
  };

  const canSend = !sending && !offline && (Boolean(text.trim()) || pendingFiles.length > 0);

  return (
    <div className="scroll-thin h-full overflow-y-auto bg-[#F7F8FC] p-3 sm:p-5 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden lg:p-7">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 lg:h-full lg:min-h-0 lg:flex-1">
        <div className="animate-fade-up flex shrink-0 flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Chat Layanan</h1>
            <p className="mt-1 text-xs text-slate-500">Tanya tim support Nuvora soal produk, transaksi, atau kendala aplikasi.</p>
          </div>
          <button type="button" onClick={() => { setLoading(true); void fetchMessages(true); }} disabled={loading} className="btn-ghost inline-flex items-center gap-2 px-3 py-2 text-xs disabled:opacity-60">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
          </button>
        </div>

        <div className="grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_280px] lg:grid-rows-[minmax(0,1fr)]">
          <section className="animate-fade-up flex h-[62dvh] min-h-[440px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:h-auto lg:min-h-0" style={{ animationDelay: '60ms' }}>
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <NuvoraMascotAvatar size={36} className="rounded-xl" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">Support Nuvora</p>
                <p className="text-[11px] text-slate-500">Balasan muncul di halaman ini</p>
              </div>
              <span className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                offline ? 'bg-amber-50 text-amber-800' : loadError ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
              }`}>
                <span className={`h-1.5 w-1.5 rounded-full ${offline ? 'bg-amber-500' : loadError ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                {offline ? 'Offline' : loadError ? 'Gagal memuat' : 'Terhubung'}
              </span>
            </div>

            <div ref={messagesScrollRef} className="scroll-thin min-h-0 flex-1 overflow-y-auto bg-[#FBFCFE] px-4 py-5 sm:px-5">
              {loading ? (
                <div className="flex h-full min-h-[280px] items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin" /> Memuat percakapan…
                </div>
              ) : loadError ? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center px-6 text-center">
                  <p className="text-sm font-bold text-slate-800">Percakapan belum bisa dimuat</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">Koneksi ke server chat gagal. Periksa internet, lalu tekan Muat ulang.</p>
                  <button type="button" onClick={() => { setLoading(true); void fetchMessages(true); }} className="btn-primary mt-4 px-4 py-2 text-xs">Coba Lagi</button>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <MessageCircle className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-sm font-bold text-slate-800">Belum ada percakapan</p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">Tulis pertanyaan pertama di bawah. Pesan tersimpan di akun usaha ini.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg) => {
                    const isUser = msg.sender === 'user';
                    const attachments = msg.support_attachments || [];
                    return (
                      <div key={msg.id} className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
                        {!isUser && <NuvoraMascotAvatar size={28} className="mb-0.5 rounded-lg" />}
                        <div className={`min-w-0 max-w-[86%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed sm:max-w-[72%] ${isUser ? 'rounded-br-sm bg-blue-600 text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700'}`}>
                          {msg.body && <p className="whitespace-pre-wrap break-words">{msg.body}</p>}
                          {attachments.length > 0 && (
                            <div className={`space-y-2 ${msg.body ? 'mt-2' : ''}`}>
                              {attachments.map((att) => {
                                const url = urls[att.storage_path];
                                const isImage = att.mime_type.startsWith('image/');
                                if (isImage) {
                                  return (
                                    <div key={att.id} className="space-y-1">
                                      {url ? (
                                        <a href={url} target="_blank" rel="noreferrer" title={`Buka ${att.file_name}`} className="block overflow-hidden rounded-lg border border-black/10">
                                          <img src={url} alt={att.file_name} loading="lazy" className="max-h-56 w-full max-w-[280px] object-cover" />
                                        </a>
                                      ) : (
                                        <div className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-semibold ${isUser ? 'border-blue-400/50 bg-blue-500/40 text-blue-50' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                                          <FileText className="h-4 w-4 shrink-0" /> Lampiran belum bisa dibuka
                                        </div>
                                      )}
                                      <p className={`truncate text-[10px] ${isUser ? 'text-blue-100' : 'text-slate-400'}`}>{att.file_name} · {formatBytes(att.size_bytes)}</p>
                                    </div>
                                  );
                                }
                                return url ? (
                                  <a key={att.id} href={url} target="_blank" rel="noreferrer" className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${isUser ? 'border-blue-400/50 bg-blue-500/40 text-white hover:bg-blue-500/60' : 'border-slate-200 bg-slate-50 text-blue-700 hover:border-blue-300'}`}>
                                    <FileText className="h-4 w-4 shrink-0" />
                                    <span className="min-w-0 flex-1 truncate">{att.file_name}</span>
                                    <span className={`shrink-0 text-[10px] font-medium ${isUser ? 'text-blue-100' : 'text-slate-400'}`}>{formatBytes(att.size_bytes)}</span>
                                  </a>
                                ) : (
                                  <div key={att.id} className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-semibold ${isUser ? 'border-blue-400/50 bg-blue-500/40 text-blue-50' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                                    <FileText className="h-4 w-4 shrink-0" />
                                    <span className="min-w-0 flex-1 truncate">{att.file_name}</span>
                                    <span className="shrink-0 text-[10px] font-medium opacity-75">Belum bisa dibuka</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          <p className={`mt-1 text-[10px] ${isUser ? 'text-blue-100' : 'text-slate-400'}`}>{formatTime(msg.created_at)}</p>
                        </div>
                      </div>
                    );
                  })}
                  {supportTyping && (
                    <div className="flex animate-fade-up items-end justify-start gap-2" role="status" aria-live="polite">
                      <NuvoraMascotAvatar size={28} className="mb-0.5 rounded-lg" />
                      <div className="flex items-center gap-1 rounded-xl rounded-bl-sm border border-slate-200 bg-white px-3.5 py-3">
                        <span className="sr-only">Support sedang mengetik</span>
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s] motion-reduce:animate-none" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s] motion-reduce:animate-none" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 motion-reduce:animate-none" />
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 bg-white px-4 py-3.5 sm:px-5">
              {offline && (
                <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800" role="status">
                  Perangkat offline. Pesan bisa ditulis, tetapi pengiriman dinonaktifkan sampai koneksi kembali.
                </p>
              )}
              {pendingFiles.length > 0 && (
                <div className="mb-2.5 space-y-1.5">
                  {pendingFiles.map((pending) => (
                    <div key={pending.id} className="flex items-center gap-2.5 rounded-xl border border-blue-100 bg-blue-50/60 px-2.5 py-2">
                      {pending.previewUrl ? (
                        <img src={pending.previewUrl} alt={pending.file.name} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 ring-1 ring-blue-100"><FileText className="h-5 w-5" /></span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11px] font-semibold text-slate-700">{pending.file.name}</p>
                        <p className="text-[10px] text-slate-400">{formatBytes(pending.file.size)}</p>
                      </div>
                      <button type="button" onClick={() => removePendingFile(pending.id)} disabled={sending} aria-label={`Hapus lampiran ${pending.file.name}`} className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-rose-600 disabled:opacity-50">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="mb-2 flex flex-wrap gap-1.5">
                {QUICK_QUESTIONS.map((q) => (
                  <button key={q} type="button" disabled={sending || offline} onClick={() => { setText(q); sendTyping(true, true); }} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50">
                    {q}
                  </button>
                ))}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); void sendMessage(text); }} className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={FILE_ACCEPT}
                  multiple
                  aria-label="Pilih lampiran chat"
                  className="hidden"
                  onChange={(e) => handleFiles(e.target.files)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sending || offline || pendingFiles.length >= MAX_FILES}
                  title={offline ? 'Offline — lampiran belum dapat diunggah' : 'Tambah lampiran (gambar/PDF, maks. 5 MB, maks. 3 file)'}
                  aria-label="Tambah lampiran"
                  className="inline-flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-40"
                >
                  <Paperclip className="h-4 w-4" />
                </button>
                <textarea
                  name="message"
                  autoComplete="off"
                  autoCapitalize="sentences"
                  enterKeyHint="send"
                  value={text}
                  onChange={(e) => {
                    setText(e.target.value);
                    if (e.target.value.trim() && !sending && !offline) sendTyping(true);
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendMessage(text); } }}
                  rows={2}
                  maxLength={2000}
                  placeholder={offline ? 'Offline — pesan belum dapat dikirim…' : 'Tulis pesan untuk support Nuvora…'}
                  aria-label="Pesan chat layanan"
                  className="input min-h-[44px] flex-1 resize-none py-2.5 disabled:bg-slate-50 disabled:text-slate-400"
                />
                <button type="submit" disabled={!canSend} title={offline ? 'Offline — tidak dapat mengirim pesan' : 'Kirim pesan'} className="btn-primary inline-flex h-11 w-11 shrink-0 items-center justify-center p-0 disabled:opacity-50" aria-label={offline ? 'Kirim pesan (offline)' : 'Kirim pesan'}>
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
                </button>
              </form>
            </div>
          </section>

          <aside className="animate-fade-up min-h-0 space-y-4 lg:overflow-y-auto lg:pr-1" style={{ animationDelay: '120ms' }}>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900"><ShieldCheck className="h-4 w-4 text-blue-600" /> Tentang layanan ini</div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">Pesan dan lampiran hanya terlihat oleh Anda dan tim support Nuvora. Jangan kirim password atau data sensitif.</p>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">Lampiran: gambar PNG/JPG/WebP atau PDF, maksimal 5 MB per file dan 3 file per pesan.</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold text-slate-900">Supaya cepat dibantu</p>
              <ul className="mt-2 space-y-2 text-[11.5px] leading-relaxed text-slate-500">
                <li>• Sebutkan nama produk atau nomor struk.</li>
                <li>• Jelaskan langkah yang sudah dicoba.</li>
                <li>• Sertakan pesan error dan kodenya bila ada.</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
