/**
 * The Code with Kapil mark: a K drawn as a stem plus a code chevron "<", with a blinking cursor.
 * K = | + <  — the letter and the language are the same shape.
 */
export function LogoMark({ size = 34, animate = true, className = "" }: { size?: number; animate?: boolean; className?: string }) {
  return (
    <svg className={`logo-mark${animate ? " is-anim" : ""} ${className}`} width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Code with Kapil">
      <rect className="lm-tile" x="1" y="1" width="62" height="62" rx="17" />
      <rect className="lm-stem" x="15" y="13" width="8" height="38" rx="4" />
      <path className="lm-chev" d="M46 14 L28.5 32 L46 50" pathLength="1" />
      <rect className="lm-cursor" x="44" y="46" width="9" height="5" rx="1.5" />
    </svg>
  );
}
