// Small built-in illustrations used when no photo is uploaded.
export function BlocksArt({ className = 'w-[64%]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <ellipse cx="100" cy="178" rx="78" ry="8" fill="rgba(27,43,42,.12)" />
      <g transform="rotate(-7 66 138)"><rect x="30" y="102" width="72" height="72" rx="11" fill="#E4A62C" /><text x="66" y="152" fontSize="40" textAnchor="middle" fill="#fff">A</text></g>
      <g transform="rotate(6 138 140)"><rect x="106" y="108" width="66" height="66" rx="11" fill="#2F746E" /><text x="139" y="153" fontSize="38" textAnchor="middle" fill="#fff">B</text></g>
      <g transform="rotate(-3 100 78)"><rect x="68" y="42" width="64" height="64" rx="11" fill="#D9735E" /><text x="100" y="87" fontSize="36" textAnchor="middle" fill="#fff">C</text></g>
    </svg>
  );
}
export function BookArt({ className = 'w-[60%]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <ellipse cx="100" cy="182" rx="70" ry="8" fill="rgba(27,43,42,.12)" />
      <rect x="48" y="26" width="108" height="150" rx="6" fill="#F2E6C8" /><rect x="42" y="20" width="108" height="150" rx="8" fill="#2F746E" />
      <rect x="42" y="20" width="12" height="150" rx="6" fill="#1F4B47" /><circle cx="104" cy="74" r="22" fill="#F1D9A0" />
      <path d="M62 128c14-22 30-22 42-8 12-14 26-14 36 4v28H62z" fill="#7FB5A4" />
    </svg>
  );
}
export function BearArt({ className = 'w-[58%]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <ellipse cx="100" cy="184" rx="60" ry="7" fill="rgba(27,43,42,.12)" />
      <circle cx="62" cy="52" r="20" fill="#C98F66" /><circle cx="138" cy="52" r="20" fill="#C98F66" /><circle cx="62" cy="52" r="10" fill="#E8BE9C" /><circle cx="138" cy="52" r="10" fill="#E8BE9C" />
      <ellipse cx="100" cy="150" rx="46" ry="34" fill="#D9A27A" /><circle cx="100" cy="86" r="44" fill="#D9A27A" /><ellipse cx="100" cy="102" rx="19" ry="14" fill="#F1D3B8" />
      <ellipse cx="100" cy="96" rx="6" ry="4.5" fill="#3A2A22" /><circle cx="84" cy="80" r="4.5" fill="#3A2A22" /><circle cx="116" cy="80" r="4.5" fill="#3A2A22" />
      <path d="M92 108q8 6 16 0" stroke="#3A2A22" strokeWidth="2.5" fill="none" strokeLinecap="round" /><path d="M82 128q18 10 36 0l-4 14h-28z" fill="#D9735E" />
    </svg>
  );
}
export function RattleArt({ className = 'w-[56%]' }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <ellipse cx="100" cy="184" rx="56" ry="7" fill="rgba(27,43,42,.12)" />
      <circle cx="100" cy="72" r="44" fill="none" stroke="#E9A3B4" strokeWidth="16" /><rect x="92" y="112" width="16" height="58" rx="8" fill="#F1D9A0" />
      <circle cx="100" cy="172" r="12" fill="#E9A3B4" /><circle cx="100" cy="28" r="9" fill="#2F746E" /><circle cx="56" cy="72" r="9" fill="#E4A62C" /><circle cx="144" cy="72" r="9" fill="#7FB5A4" />
    </svg>
  );
}
const ARTS = [BookArt, BlocksArt, BearArt, RattleArt];
export function ArtByIndex({ i, className }: { i: number; className?: string }) {
  const A = ARTS[i % ARTS.length];
  return <A className={className} />;
}
export function HeroScene() {
  return (
    <svg viewBox="0 0 520 600" className="h-full w-full" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id="hn-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F8E9CF" /><stop offset="1" stopColor="#F2D5CF" /></linearGradient></defs>
      <rect width="520" height="600" fill="url(#hn-g)" />
      <circle cx="330" cy="190" r="86" fill="#F4C987" opacity=".9" /><circle cx="330" cy="190" r="132" fill="#F4C987" opacity=".25" />
      <path d="M0 430q120-60 260-20t260-30v220H0z" fill="#CFE0D6" /><path d="M0 480q140-50 270-10t250-20v150H0z" fill="#9FC4B5" />
      <g transform="translate(60 290)"><circle cx="46" cy="30" r="16" fill="#C98F66" /><circle cx="124" cy="30" r="16" fill="#C98F66" /><ellipse cx="85" cy="170" rx="56" ry="44" fill="#D9A27A" /><circle cx="85" cy="92" r="54" fill="#D9A27A" /><ellipse cx="85" cy="112" rx="23" ry="17" fill="#F1D3B8" /><ellipse cx="85" cy="104" rx="7" ry="5" fill="#3A2A22" /><circle cx="64" cy="86" r="5.5" fill="#3A2A22" /><circle cx="106" cy="86" r="5.5" fill="#3A2A22" /><path d="M75 120q10 7 20 0" stroke="#3A2A22" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M60 148q25 14 50 0l-6 18h-38z" fill="#D9735E" /></g>
      <g transform="translate(250 360) rotate(-6)"><rect width="130" height="170" rx="8" fill="#1F4B47" /><rect width="14" height="170" rx="7" fill="#143532" /><circle cx="76" cy="62" r="24" fill="#F1D9A0" /><path d="M26 130c20-26 40-26 52-8 14-18 30-16 42 4v44H26z" fill="#7FB5A4" /></g>
      <g transform="translate(386 430)"><rect x="0" y="40" width="70" height="70" rx="11" fill="#E4A62C" /><rect x="14" y="-26" width="64" height="64" rx="11" fill="#D9735E" transform="rotate(8 46 6)" /></g>
    </svg>
  );
}
