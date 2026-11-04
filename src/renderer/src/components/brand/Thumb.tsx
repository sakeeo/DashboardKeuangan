export type ThumbTone = 'blue' | 'green' | 'teal' | 'coral' | 'amber' | 'orange';

/** Ubin lengkung dekoratif (Design System v2, bagian 7.4). */
export function Thumb({ tone, size = 'lg' }: { tone: ThumbTone; size?: 'lg' | 'sm' }) {
  return <span aria-hidden="true" className={`thumb thumb-${tone} ${size === 'sm' ? 'thumb-sm' : ''}`}><i /></span>;
}
