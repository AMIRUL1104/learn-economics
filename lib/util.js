export const ytIdFrom = (s = "") => {
  const t = String(s);
  const m = t.match(/(?:embed\/|v=|youtu\.be\/|shorts\/)([\w-]{11})/) || t.trim().match(/^([\w-]{11})$/);
  return m ? m[1] : "";
};
export const thumb = (id) => `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
export const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const withId = (d) => { const { _id, createdAt, ...r } = d; return { ...r, id: String(_id) }; };
export const fmtCount = (n) => {
  n = Number(n) || 0;
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "K";
  return String(n);
};
export const fmtDur = (s) => {
  s = Number(s) || 0;
  if (!s) return "";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n) => String(n).padStart(2, "0");
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`;
};
