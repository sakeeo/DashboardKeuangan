import { Modal } from '@renderer/components/shared/Modal';
import { useLicense } from '@renderer/stores/license';
import { useNav } from '@renderer/stores/nav';

const BASIC = ['Kas, rekening, dan transaksi', 'Tagihan, pelunasan, dan cetak dokumen', 'Laba Rugi, Neraca, Arus Kas, dan ekspor', 'Modal, prive, dan tutup buku tahunan', '1 usaha'];
const ADVANCE = ['Semua fitur Basic', 'Banyak usaha', 'Daftar aset baru dan atur anggaran', 'Rekonsiliasi bank', 'Buku Besar dan Neraca Saldo', 'Jurnal manual dan kelola akun', 'Kunci periode'];

export function UpgradeModal() {
  const { upgradeOpen, closeUpgrade } = useLicense();
  if (!upgradeOpen) return null;
  return (
    <Modal open title="Fitur ini tersedia di paket Advance" onClose={closeUpgrade}>
      <div className="grid grid-cols-2 gap-6">
        {[{ name: 'Paket Basic', items: BASIC }, { name: 'Paket Advance', items: ADVANCE }].map((p) => (
          <section key={p.name}>
            <h3 className="mb-2 font-semibold">{p.name}</h3>
            <ul className="list-disc space-y-1 pl-5 text-[15px]">{p.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
        ))}
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={closeUpgrade} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg">Tutup</button>
        <button type="button" onClick={() => { closeUpgrade(); useNav.getState().setPage('settings'); }} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">Masukkan kunci lisensi</button>
      </div>
    </Modal>
  );
}
