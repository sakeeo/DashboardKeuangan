import type { BusinessProfile } from '@main/services/business.service';
import type { BusinessHeader } from '@shared/types';

export function toHeader(p: BusinessProfile | null): BusinessHeader {
  if (!p) return { name: 'Usaha', address: null, phone: null, email: null, logoDataUrl: null };
  return { name: p.name, address: p.address, phone: p.phone, email: p.email, logoDataUrl: p.logoDataUrl };
}
