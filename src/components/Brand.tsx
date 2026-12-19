import Link from "next/link";
import type { Settings } from "@/lib/types";
import { LogoMark } from "./LogoMark";

export function Brand({ s, label }: { s: Settings; label?: boolean }) {
  return (
    <Link className="brand" href="/" aria-label={label ? `${s.siteName} home` : undefined}>
      {s.logoImage ? <img src={s.logoImage} alt="" className="brand-img" /> : <LogoMark />}
      <Wordmark name={s.siteName} />
    </Link>
  );
}

/** "Code with Kapil" → codewith·kapil: one lowercase word, the lead-in light, the name bold. */
export function Wordmark({ name }: { name: string }) {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return <span className="brand-name">{name.toLowerCase()}</span>;
  const last = words.pop()!;
  return <span className="brand-name wordmark-2" aria-label={name}><span className="wm-lead">{words.join("").toLowerCase()}</span><span className="wm-name">{last.toLowerCase()}</span></span>;
}
