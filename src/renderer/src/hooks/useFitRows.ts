import { useEffect, useRef, useState, type RefObject } from 'react';
import { fitRows } from '@renderer/lib/table-model';

/** Menghitung jumlah baris yang muat pada tinggi elemen `ref`; 10 sebelum terukur. */
export function useFitRows(rowHeight: number, reserved = 0, min = 3): { ref: RefObject<HTMLDivElement | null>; rows: number } {
  const ref = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState(10);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setRows(fitRows(el.clientHeight, rowHeight, reserved, min));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rowHeight, reserved, min]);
  return { ref, rows };
}
