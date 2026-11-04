export interface TableQuery<T> {
  search?: string; searchText?: (r: T) => string;
  sort?: { key: string; dir: 'asc' | 'desc' }; sortValue?: (key: string, r: T) => string | number;
  page: number; pageSize: number;
}

export function fitRows(height: number, rowHeight: number, reserved: number, min = 3): number {
  return Math.max(min, Math.floor((height - reserved) / rowHeight));
}

const collator = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });

export function applyTable<T>(rows: T[], q: TableQuery<T>): { rows: T[]; total: number; pageCount: number; page: number } {
  let list = rows;
  const terms = (q.search ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length && q.searchText) list = list.filter((r) => { const t = q.searchText!(r).toLowerCase(); return terms.every((w) => t.includes(w)); });
  if (q.sort && q.sortValue) {
    const { key, dir } = q.sort; const sv = q.sortValue; const m = dir === 'asc' ? 1 : -1;
    list = list.map((r, i) => ({ r, i })).sort((a, b) => {
      const x = sv(key, a.r); const y = sv(key, b.r);
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
      return c !== 0 ? c * m : a.i - b.i;
    }).map((e) => e.r);
  }
  const pageCount = Math.max(1, Math.ceil(list.length / q.pageSize));
  const page = Math.min(Math.max(0, q.page), pageCount - 1);
  return { rows: list.slice(page * q.pageSize, (page + 1) * q.pageSize), total: list.length, pageCount, page };
}
