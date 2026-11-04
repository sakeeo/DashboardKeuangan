export interface OpeningDraft {
  assets: { accountId: string; amount: number }[];
  liabilities: { accountId: string; amount: number }[];
  equityOverride?: number;
}

export function computeOpening(d: OpeningDraft) {
  const sum = (g: { amount: number }[]) => g.reduce((s, e) => s + e.amount, 0);
  const assetTotal = sum(d.assets);
  const liabilityTotal = sum(d.liabilities);
  const equity = d.equityOverride ?? assetTotal - liabilityTotal;
  const diff = assetTotal - (liabilityTotal + equity);
  return { assetTotal, liabilityTotal, equity, diff, ok: equity > 0 && diff === 0 };
}
