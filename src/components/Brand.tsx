import Link from "next/link";
import type { Settings } from "@/lib/types";

export function Brand({ s, label }: { s: Settings; label?: boolean }) {
  return (
    <Link className="brand" href="/" aria-label={label ? `${s.siteName} home` : undefined}>
      {s.logoImage ? <img src={s.logoImage} alt="" className="brand-img" /> : <span className="brand-mark">{s.logoText}</span>}
      <span className="brand-name">{s.siteName}</span>
    </Link>
  );
}
