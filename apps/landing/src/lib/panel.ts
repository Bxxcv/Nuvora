const configured = (import.meta.env.VITE_PANEL_URL as string | undefined)?.trim().replace(/\/+$/, "");
const fallback = import.meta.env.DEV ? "http://127.0.0.1:4174" : "";

export function panelUrl(path: "/daftar" | "/login") {
  return `${configured || fallback}${path}`;
}
