import { useId } from 'react';

const c = (n: string) => `rgb(var(--c-${n}))`;

// Logo Kerabat Jurnal tanpa tulisan: koin dilintasi panah naik. Warna dari token --c-logo-*; sumber SVG: build/icon.svg.
export function BrandLogo({ size = 40, className }: { size?: number; className?: string }) {
  const id = useId();
  const bg = `${id}-bg`;
  const coin = `${id}-coin`;
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: c('logo-a') }} /><stop offset="1" style={{ stopColor: c('logo-b') }} /></linearGradient>
        <linearGradient id={coin} x1="0" y1="1" x2="1" y2="0"><stop offset="0" style={{ stopColor: c('logo-c1') }} /><stop offset="1" style={{ stopColor: c('logo-c2') }} /></linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${bg})`} />
      <circle cx="240" cy="272" r="160" fill={`url(#${coin})`} />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M84 372C236 372 236 164 420 164M344 88l76 76-76 76" style={{ stroke: c('logo-ring') }} strokeWidth="64" />
        <path d="M84 372C236 372 236 164 420 164M344 88l76 76-76 76" style={{ stroke: c('logo-arrow') }} strokeWidth="40" />
      </g>
    </svg>
  );
}
