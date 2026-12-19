const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "13 Dec 2026" — fixed format so server and browser render the same text. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso.endsWith("Z") || iso.includes("+") ? iso : iso + "Z");
  return `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export const lines = (s?: string | null) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
export const csv = (s?: string | null) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const number = (n: number) => n.toLocaleString("en-US");
/** "title | text" lines from a settings field. */
export const pairs = (s?: string | null) =>
  lines(s).map((l) => {
    const i = l.indexOf("|");
    return i < 0 ? { title: l, text: "" } : { title: l.slice(0, i).trim(), text: l.slice(i + 1).trim() };
  });
