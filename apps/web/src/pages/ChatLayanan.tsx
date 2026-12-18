import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, MessageCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { usePos } from '../contexts/PosContext';
import { supabase } from '../lib/api';
import { NuvoraMascotAvatar } from '../components/NuvoraLogo';

type SupportMessage = {
  id: number;
  sender: 'user' | 'support';
  body: string;
  created_at: string;
};

const QUICK_QUESTIONS = [
  'Cara menambah produk dan foto?',
  'Struk tidak tercetak, bagaimana?',
  'Bagaimana mengundang karyawan?',
];

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return sameDay ? time : `${date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} ${time}`;
}

export default function ChatLayanan() {
  const { profile, session, connection, showError, showToast } = usePos();
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const fetchMessages = useCallback(async (notify = false) => {
    const { data, error } = await supabase
      .from('support_messages')
      .select('id, sender, body, created_at')
      .order('created_at', { ascending: true })
      .limit(200);
    if (error) {
      setLoadError(true);
      if (notify) showError('Gagal memuat chat layanan', error);
    } else {
      setMessages((data || []) as SupportMessage[]);
      setLoadError(false);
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
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const sendMessage = async (body: string) => {
    const trimmed = body.trim();
    if (!trimmed || sending || !profile || !session?.user.id) return;
    setSending(true);
    try {
      const { error } = await supabase.from('support_messages').insert({
        tenant_id: profile.tenant_id,
        user_id: session.user.id,
        sender: 'user',
        body: trimmed.slice(0, 2000),
      });
      if (error) throw error;
      setText('');
      await fetchMessages(true);
      showToast({ type: 'success', title: 'Pesan terkirim', message: 'Tim support Nuvora akan membalas di halaman ini.' });
    } catch (error) {
      showError('Gagal mengirim pesan', error);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="scroll-thin h-full overflow-y-auto bg-[#F7F8FC] p-3 sm:p-5 lg:p-7">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="animate-fade-up flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Chat Layanan</h1>
            <p className="mt-1 text-xs text-slate-500">Tanya tim support Nuvora soal produk, transaksi, atau kendala aplikasi.</p>
          </div>
          <button type="button" onClick={() => { setLoading(true); void fetchMessages(true); }} disabled={loading} className="btn-ghost inline-flex items-center gap-2 px-3 py-2 text-xs disabled:opacity-60">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section className="animate-fade-up flex min-h-[560px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white" style={{ animationDelay: '60ms' }}>
            <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <NuvoraMascotAvatar size={36} className="rounded-xl" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">Support Nuvora</p>
                <p className="text-[11px] text-slate-500">Balasan muncul di halaman ini</p>
              </div>
              <span className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                connection === 'online' && !loadError ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'
              }`}>
                <span className={`h-1.5 w-1.5 rounded-full ${connection === 'online' && !loadError ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {connection === 'online' && !loadError ? 'Terhubung' : 'Belum tersambung'}
              </span>
            </div>

            <div className="scroll-thin flex-1 overflow-y-auto bg-[#FBFCFE] px-4 py-5 sm:px-5">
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
                    return (
                      <div key={msg.id} className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
                        {!isUser && <NuvoraMascotAvatar size={28} className="mb-0.5 rounded-lg" />}
                        <div className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed sm:max-w-[70%] ${isUser ? 'rounded-br-sm bg-blue-600 text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700'}`}>
                          <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                          <p className={`mt-1 text-[10px] ${isUser ? 'text-blue-100' : 'text-slate-400'}`}>{formatTime(msg.created_at)}</p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={endRef} />
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 bg-white px-4 py-3.5 sm:px-5">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {QUICK_QUESTIONS.map((q) => (
                  <button key={q} type="button" disabled={sending} onClick={() => setText(q)} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] font-semibold text-slate-600 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50">
                    {q}
                  </button>
                ))}
              </div>
              <form onSubmit={(e) => { e.preventDefault(); void sendMessage(text); }} className="flex items-end gap-2">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendMessage(text); } }}
                  rows={2}
                  maxLength={2000}
                  placeholder="Tulis pesan untuk support Nuvora…"
                  aria-label="Pesan chat layanan"
                  className="input min-h-[44px] flex-1 resize-none py-2.5"
                />
                <button type="submit" disabled={sending || !text.trim()} className="btn-primary inline-flex h-11 w-11 shrink-0 items-center justify-center p-0 disabled:opacity-50" aria-label="Kirim pesan">
                  {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
                </button>
              </form>
            </div>
          </section>

          <aside className="animate-fade-up space-y-4" style={{ animationDelay: '120ms' }}>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900"><ShieldCheck className="h-4 w-4 text-blue-600" /> Tentang layanan ini</div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-slate-500">Pesan hanya terlihat oleh Anda dan tim support Nuvora. Jangan kirim password atau data sensitif.</p>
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
