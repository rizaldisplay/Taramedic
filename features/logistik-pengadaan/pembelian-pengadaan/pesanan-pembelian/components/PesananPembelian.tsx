'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Clock,
  Eye,
  FilePlus2,
  FileText,
  History,
  Info,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Trash2,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import {
  useDebouncedValue,
  useServerList,
} from '@/features/data-master/farmasi/components/useServerList';
import {
  DialogKonfirmasi,
  type Konfirmasi,
} from '@/features/manajemen-klinik/organisasi/shared/ui';
import type {
  AksiRiwayatPesanan,
  OpsiPesanan,
  PermintaanSiapPo,
  PesananPembelian as Pesanan,
  ProdukOpsiPesanan,
  RingkasanPesanan,
  StatusPesanan,
} from '@/types/domain/pesananPembelian';
import {
  ajukanPesanan,
  cariProdukPesanan,
  fetchOpsiPesanan,
  fetchPesanan,
  galatIsian,
  hapusPesanan,
  pesanError,
  simpanPesanan,
  tarikPesanan,
  tutupPesanan,
} from '../services/pesananPembelianApi';

// Label = StatusPesanan::label() di backend.
const PO_STATUS_META: Record<StatusPesanan, { label: string; pillClass: string }> = {
  draft: {
    label: 'Draf',
    pillClass: 'bg-slate-100 border border-slate-200/80 text-slate-600',
  },
  diajukan: {
    label: 'Diajukan',
    pillClass: 'bg-amber-50 border border-amber-200/80 text-amber-700',
  },
  disetujui: {
    label: 'Disetujui',
    pillClass: 'bg-[#edf7fc] border border-[#b8e6ef] text-[#008ba6]',
  },
  ditolak: {
    label: 'Ditolak',
    pillClass: 'bg-rose-50 border border-rose-200/80 text-rose-600',
  },
  diterima_sebagian: {
    label: 'Diterima Sebagian',
    pillClass: 'bg-amber-50 border border-amber-200/80 text-amber-800',
  },
  diterima_penuh: {
    label: 'Diterima Penuh',
    pillClass: 'bg-emerald-50 border border-emerald-200/80 text-emerald-700',
  },
  ditutup: {
    label: 'Ditutup',
    pillClass: 'bg-rose-50 border border-rose-200/80 text-rose-600',
  },
};

const RINGKASAN_KOSONG: RingkasanPesanan = {
  total: 0, draft: 0, diajukan: 0, disetujui: 0, ditolak: 0, diterima_sebagian: 0, diterima_penuh: 0, ditutup: 0,
};

const RIWAYAT_IKON: Record<AksiRiwayatPesanan, React.ReactNode> = {
  dibuat: <FilePlus2 className="w-3 h-3" />,
  diubah: <Pencil className="w-3 h-3" />,
  diajukan: <Send className="w-3 h-3" />,
  ditarik: <Undo2 className="w-3 h-3" />,
  dikembalikan: <RotateCcw className="w-3 h-3 text-amber-600" />,
  disetujui: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
  ditolak: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
  ditutup: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
};

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];

function formatRupiah(nominal: number): string {
  return `Rp ${nominal.toLocaleString('id-ID', { maximumFractionDigits: 2 })}`;
}

function formatDateIndoShort(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  return `${d} ${BULAN[date.getMonth()]} ${date.getFullYear()}`;
}

function tanggalLabel(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : formatDateIndoShort(d);
}

/** Tanggal tanpa jam (Y-m-d) dibaca sebagai tanggal lokal, bukan UTC. */
function tanggalPolos(ymd: string | null): string {
  if (!ymd) return '—';
  const [y, m, d] = ymd.split('-').map(Number);
  return y && m && d ? formatDateIndoShort(new Date(y, m - 1, d)) : '—';
}

function waktuWib(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${formatDateIndoShort(date)} ${hh}:${mm} WIB`;
}

function hariIni(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

/** Nomor halaman yang ditampilkan: maksimal 5 di sekitar halaman aktif. */
function jendelaHalaman(aktif: number, akhir: number): number[] {
  const mulai = Math.max(1, Math.min(aktif - 2, akhir - 4));
  return Array.from({ length: Math.min(5, akhir) }, (_, i) => mulai + i);
}

// =========================================================================
// FORM ITEM
// =========================================================================
interface BarisItem {
  kunci: string;
  produkId: string;
  teks: string;
  kode: string;
  satuan: string;
  satuanOpsi: string[];
  /** Harga mapping pemasok per satuan (untuk isian otomatis). */
  hargaMapping: Record<string, number>;
  harga: string;
  jumlah: number;
}

let nomorBaris = 0;
const barisBaru = (o: Partial<BarisItem> = {}): BarisItem => ({
  kunci: `b${++nomorBaris}`, produkId: '', teks: '', kode: '', satuan: '', satuanOpsi: [], hargaMapping: {}, harga: '', jumlah: 1, ...o,
});

const kelasInput =
  'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]';
const kelasSelect =
  'w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]';

const Galat = ({ pesan }: { pesan?: string }) =>
  pesan ? <p className="mt-1 text-[11px] font-medium text-rose-600">{pesan}</p> : null;

function PilihProduk({
  id,
  nilai,
  pemasokId,
  onPilih,
  onKetik,
}: {
  id: string;
  nilai: string;
  pemasokId: string;
  onPilih: (p: ProdukOpsiPesanan) => void;
  onKetik: (teks: string) => void;
}) {
  const [buka, setBuka] = useState(false);
  const [hasil, setHasil] = useState<ProdukOpsiPesanan[]>([]);
  const [memuat, setMemuat] = useState(false);
  const cari = useDebouncedValue(nilai.trim(), 300);

  useEffect(() => {
    if (!buka) return;
    let batal = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status muat untuk pencarian baru
    setMemuat(true);
    cariProdukPesanan(cari, pemasokId)
      .then((d) => !batal && setHasil(d))
      .catch(() => !batal && setHasil([]))
      .finally(() => !batal && setMemuat(false));
    return () => {
      batal = true;
    };
  }, [cari, buka, pemasokId]);

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        required
        role="combobox"
        aria-expanded={buka}
        aria-controls={`${id}-daftar`}
        aria-autocomplete="list"
        autoComplete="off"
        value={nilai}
        placeholder="Cari nama atau kode produk"
        onFocus={() => setBuka(true)}
        onBlur={() => setTimeout(() => setBuka(false), 150)}
        onChange={(e) => {
          onKetik(e.target.value);
          setBuka(true);
        }}
        className={kelasInput}
      />
      {buka && (
        <ul
          id={`${id}-daftar`}
          role="listbox"
          className="absolute z-10 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg py-1"
        >
          {memuat && hasil.length === 0 && <li className="px-3 py-2 text-slate-400">Mencari produk…</li>}
          {!memuat && hasil.length === 0 && (
            <li className="px-3 py-2 text-slate-400">Produk aktif tidak ditemukan di Master Produk.</li>
          )}
          {hasil.map((p) => {
            const adaHarga = Object.keys(p.harga ?? {}).length > 0;
            return (
              <li key={p.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onPilih(p);
                    setBuka(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-[#edf7fc] cursor-pointer"
                >
                  <span className="block font-bold text-[#0f3d56]">{p.nama}</span>
                  <span className="block text-[11px] text-slate-400">
                    <span className="font-mono">{p.kode}</span> · {p.kelas}
                    {adaHarga && <span className="text-[#008ba6] font-semibold"> · ada harga pemasok</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// =========================================================================
// HALAMAN
// =========================================================================
export default function PesananPembelian() {
  const [umpanBalik, setUmpanBalik] = useState<{ pesan: string; galat: boolean } | null>(null);
  const beriTahu = useCallback((pesan: string, galat = false) => setUmpanBalik({ pesan, galat }), []);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [opsi, setOpsi] = useState<OpsiPesanan>({
    status: [], pemasok: [], gudang: [], permintaanSiap: [], alurPersetujuanAktif: true,
  });
  const [ringkasan, setRingkasan] = useState<RingkasanPesanan>(RINGKASAN_KOSONG);
  const [bisaBuat, setBisaBuat] = useState(false);

  const [selectedPoId, setSelectedPoId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const cari = useDebouncedValue(searchQuery.trim(), 350);
  const [statusFilter, setStatusFilter] = useState<StatusPesanan | ''>('');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [infoModalMode, setInfoModalMode] = useState<'detail' | 'riwayat' | null>(null);
  const [permintaanDariUrl, setPermintaanDariUrl] = useState<string | null>(null);

  // Tautan masuk: ?nomor=PO-... (Kotak Persetujuan) atau ?permintaan=ID (halaman Permintaan Pengadaan).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const nomor = q.get('nomor');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- isi awal dari URL sekali saat dibuka
    if (nomor) setSearchQuery(nomor);
    setPermintaanDariUrl(q.get('permintaan'));
  }, []);

  const muatOpsi = useCallback(async () => {
    try {
      setOpsi(await fetchOpsiPesanan());
    } catch {
      // 403 untuk peran yang hanya boleh melihat: form tidak dipakai.
    }
  }, []);

  const daftar = useServerList<Pesanan>(
    async () => {
      const res = await fetchPesanan({ search: cari, status: statusFilter, page: currentPage, perPage: pageSize });
      setRingkasan(res.ringkasan);
      setBisaBuat(res.bisaBuat);
      return res;
    },
    JSON.stringify([cari, statusFilter, currentPage, pageSize]),
    (p) => beriTahu(p, true),
  );
  const orders = daftar.items;
  const isReloading = daftar.refreshing;
  const { meta } = daftar;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opsi form dimuat setelah hak buat diketahui
    if (bisaBuat) void muatOpsi();
  }, [bisaBuat, muatOpsi]);

  const selectedPo = useMemo(
    () => (selectedPoId ? orders.find((o) => o.id === selectedPoId) ?? null : null),
    [orders, selectedPoId],
  );

  // Pilih PO pertama saat tautan ?nomor= menemukan tepat satu PO.
  useEffect(() => {
    if (cari && orders.length === 1 && orders[0].nomor === cari && selectedPoId === null) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- membuka rincian PO dari tautan
      setSelectedPoId(orders[0].id);
    }
  }, [cari, orders, selectedPoId]);

  const selectedPoSummary = useMemo(() => {
    if (!selectedPo) return null;
    const totalOrderedQty = selectedPo.items.reduce((sum, itm) => sum + itm.dipesan, 0);
    const totalReceivedQty = selectedPo.items.reduce((sum, itm) => sum + itm.diterima, 0);
    const totalRemainingQty = Math.max(0, totalOrderedQty - totalReceivedQty);
    // Rata-rata pemenuhan per baris (satuan antarbaris bisa berbeda).
    const progressPercent =
      selectedPo.items.length > 0
        ? Math.round(
            selectedPo.items.reduce((s, i) => s + (i.dipesan > 0 ? Math.min(1, i.diterima / i.dipesan) : 0), 0) /
              selectedPo.items.length *
              100,
          )
        : 0;
    const satuanSama = new Set(selectedPo.items.map((i) => i.satuan.toLowerCase())).size === 1;
    const unitLabel = satuanSama ? selectedPo.items[0]?.satuan.toLowerCase() ?? 'item' : 'unit';
    return { totalOrderedQty, totalReceivedQty, totalRemainingQty, progressPercent, unitLabel };
  }, [selectedPo]);

  const ganti = (baru: Pesanan) => daftar.setItems((prev) => prev.map((r) => (r.id === baru.id ? baru : r)));

  const handleReload = () => {
    daftar.reload();
    if (bisaBuat) void muatOpsi();
  };

  // =========================================================================
  // MODAL BUAT / UBAH PO
  // =========================================================================
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [newPemasok, setNewPemasok] = useState('');
  const [newGudang, setNewGudang] = useState('Depo Farmasi');
  const [newExpected, setNewExpected] = useState('');
  const [newPermintaan, setNewPermintaan] = useState('');
  const [newDiskon, setNewDiskon] = useState('0');
  const [newPajakPpn, setNewPajakPpn] = useState('0');
  const [newCatatan, setNewCatatan] = useState('');
  const [baris, setBaris] = useState<BarisItem[]>([barisBaru()]);

  const isiDariPermintaan = useCallback((pr: PermintaanSiapPo | undefined) => {
    setNewPermintaan(pr?.id ?? '');
    if (!pr) return;
    setNewGudang(pr.gudang);
    setNewExpected(pr.dibutuhkanPada && pr.dibutuhkanPada >= hariIni() ? pr.dibutuhkanPada : '');
    if (pr.pemasokId) setNewPemasok(pr.pemasokId);
    setBaris(
      pr.items.map((i) =>
        barisBaru({
          produkId: i.produkId, teks: i.namaItem, kode: i.kodeProduk, satuan: i.satuan,
          satuanOpsi: i.satuanOpsi.length > 0 ? i.satuanOpsi : [i.satuan], jumlah: i.jumlah,
        }),
      ),
    );
  }, []);

  const bukaBuat = useCallback(
    (pr?: PermintaanSiapPo) => {
      setEditId(null);
      setGalat({});
      setNewPemasok('');
      setNewGudang(opsi.gudang[0] ?? 'Depo Farmasi');
      setNewExpected('');
      setNewDiskon('0');
      setNewPajakPpn('0');
      setNewCatatan('');
      setBaris([barisBaru()]);
      setNewPermintaan('');
      isiDariPermintaan(pr);
      setIsCreateModalOpen(true);
    },
    [opsi.gudang, isiDariPermintaan],
  );

  // ?permintaan=ID: buka form PO berisi permintaan itu setelah opsi termuat.
  useEffect(() => {
    if (!permintaanDariUrl || opsi.permintaanSiap.length === 0) return;
    const pr = opsi.permintaanSiap.find((p) => p.id === permintaanDariUrl);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tautan dipakai sekali
    setPermintaanDariUrl(null);
    if (pr) bukaBuat(pr);
    else beriTahu('Permintaan itu tidak lagi siap dibuatkan PO (mungkin sudah menjadi PO).', true);
  }, [permintaanDariUrl, opsi.permintaanSiap, bukaBuat, beriTahu]);

  const bukaUbah = (po: Pesanan) => {
    setEditId(po.id);
    setGalat({});
    setNewPemasok(po.pemasok.id);
    setNewGudang(po.gudang);
    setNewExpected(po.tanggalDiharapkan ?? '');
    setNewPermintaan(po.permintaan?.id ?? '');
    setNewDiskon(String(po.diskon));
    setNewPajakPpn(String(po.ppn));
    setNewCatatan(po.catatan ?? '');
    setBaris(
      po.items.map((i) =>
        barisBaru({
          produkId: i.produkId, teks: i.namaProduk, kode: i.kodeProduk, satuan: i.satuan,
          satuanOpsi: i.satuanOpsi.length > 0 ? i.satuanOpsi : [i.satuan], harga: String(i.hargaSatuan), jumlah: i.dipesan,
        }),
      ),
    );
    setIsCreateModalOpen(true);
  };

  const ubahBaris = (kunci: string, ubah: Partial<BarisItem>) =>
    setBaris((prev) => prev.map((b) => (b.kunci === kunci ? { ...b, ...ubah } : b)));

  const angka = (s: string) => {
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };
  const pratinjauSubtotal = baris.reduce((s, b) => s + Math.round(angka(b.harga) * 100) * Math.max(0, b.jumlah), 0) / 100;
  const pratinjauTotal = Math.max(0, pratinjauSubtotal - angka(newDiskon) + angka(newPajakPpn));

  const handleCreatePoSubmit = async (e: React.FormEvent, ajukan: boolean) => {
    e.preventDefault();
    const belum = baris.findIndex((b) => !b.produkId);
    if (belum >= 0) {
      setGalat({ [`items.${belum}.produkId`]: 'Pilih produk dari daftar Master Produk.' });
      return;
    }
    setProses(true);
    setGalat({});
    try {
      const disimpan = await simpanPesanan(editId, {
        pemasokId: Number(newPemasok),
        gudang: newGudang.trim(),
        tanggalDiharapkan: newExpected || null,
        catatan: newCatatan.trim() || null,
        diskon: angka(newDiskon),
        ppn: angka(newPajakPpn),
        items: baris.map((b) => ({
          produkId: Number(b.produkId), satuan: b.satuan, hargaSatuan: angka(b.harga), jumlah: Math.max(1, b.jumlah),
        })),
        ...(editId ? {} : { ajukan, permintaanId: newPermintaan ? Number(newPermintaan) : null }),
      });
      setIsCreateModalOpen(false);
      setSelectedPoId(disimpan.id);
      if (editId) {
        ganti(disimpan);
        beriTahu(`Draf ${disimpan.nomor} diperbarui.`);
      } else {
        setSearchQuery('');
        setStatusFilter('');
        setCurrentPage(1);
        daftar.reload();
        beriTahu(ajukan ? `${disimpan.nomor} disimpan dan diajukan untuk persetujuan.` : `Draf ${disimpan.nomor} disimpan.`);
      }
      void muatOpsi();
    } catch (err) {
      const g = galatIsian(err);
      setGalat(g);
      // PO sudah tersimpan sebagai draf tetapi gagal diajukan (mis. belum ada alur aktif).
      if (!editId && ajukan && g.jenisDokumen) {
        setIsCreateModalOpen(false);
        daftar.reload();
        void muatOpsi();
      }
      beriTahu(pesanError(err, 'PO gagal disimpan.'), true);
    } finally {
      setProses(false);
    }
  };

  // =========================================================================
  // AKSI RINCIAN PO
  // =========================================================================
  const konfirmasiAjukan = (po: Pesanan) =>
    setKonfirmasi({
      judul: 'Ajukan PO untuk persetujuan?',
      isi: (
        <>
          <span className="font-mono font-bold">{po.nomor}</span> senilai {formatRupiah(po.total)} dikirim ke Pusat
          Persetujuan. Selama ditinjau, PO tidak bisa diubah kecuali Anda menariknya kembali.
        </>
      ),
      label: 'Ajukan',
      bahaya: false,
      jalankan: async () => {
        const baru = await ajukanPesanan(po.id);
        ganti(baru);
        setRingkasan((s) => ({ ...s, draft: Math.max(0, s.draft - 1), diajukan: s.diajukan + 1 }));
        beriTahu(`${po.nomor} diajukan untuk persetujuan.`);
      },
    });

  const konfirmasiTarik = (po: Pesanan) =>
    setKonfirmasi({
      judul: 'Tarik pengajuan PO?',
      isi: (
        <>
          Pengajuan <span className="font-mono font-bold">{po.nomor}</span> dibatalkan di Pusat Persetujuan dan PO
          kembali menjadi draf.
        </>
      ),
      label: 'Tarik pengajuan',
      bahaya: true,
      jalankan: async () => {
        const baru = await tarikPesanan(po.id);
        ganti(baru);
        setRingkasan((s) => ({ ...s, draft: s.draft + 1, diajukan: Math.max(0, s.diajukan - 1) }));
        beriTahu(`Pengajuan ${po.nomor} ditarik.`);
      },
    });

  const konfirmasiHapus = (po: Pesanan) =>
    setKonfirmasi({
      judul: 'Hapus draf PO?',
      isi: (
        <>
          Draf <span className="font-mono font-bold">{po.nomor}</span> dihapus permanen.
          {po.permintaan && <> Permintaan {po.permintaan.nomor} kembali bisa dibuatkan PO.</>}
        </>
      ),
      label: 'Hapus draf',
      bahaya: true,
      jalankan: async () => {
        await hapusPesanan(po.id);
        setSelectedPoId(null);
        daftar.reload();
        void muatOpsi();
        beriTahu(`Draf ${po.nomor} dihapus.`);
      },
    });

  // Tutup PO butuh alasan: dialog sendiri dengan isian.
  const [tutupTarget, setTutupTarget] = useState<Pesanan | null>(null);
  const [alasanTutup, setAlasanTutup] = useState('');
  const [galatTutup, setGalatTutup] = useState('');
  const [prosesTutup, setProsesTutup] = useState(false);

  const handleClosePoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutupTarget) return;
    setProsesTutup(true);
    setGalatTutup('');
    try {
      const baru = await tutupPesanan(tutupTarget.id, alasanTutup.trim());
      ganti(baru);
      daftar.reload();
      beriTahu(`${tutupTarget.nomor} ditutup.`);
      setTutupTarget(null);
    } catch (err) {
      setGalatTutup(galatIsian(err).alasan ?? pesanError(err, 'PO gagal ditutup.'));
    } finally {
      setProsesTutup(false);
    }
  };

  const selectedStatusMeta = selectedPo ? PO_STATUS_META[selectedPo.status] : null;
  const totalItems = meta.totalData;
  const totalPages = Math.max(1, meta.lastPage);
  const safePage = Math.min(currentPage, totalPages);

  return (
    <div className="w-full h-full font-sans text-slate-700">
      {umpanBalik && (
        <div
          role={umpanBalik.galat ? 'alert' : 'status'}
          className={`mb-3 flex items-start justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs font-semibold ${
            umpanBalik.galat
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          <span>{umpanBalik.pesan}</span>
          <button
            type="button"
            onClick={() => setUmpanBalik(null)}
            aria-label="Tutup pesan"
            className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* ===================================================================
            1. HEADER HALAMAN: EYEBROW, JUDUL, SUBJUDUL & AKSI KANAN ATAS
           =================================================================== */}
        <div className="px-6 pt-5 pb-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              PERMINTAAN PENGADAAN
            </p>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0f3d56] mt-0.5">
              Pesanan Pembelian
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Draft &rarr; diajukan &rarr; disetujui &rarr; diterima sebagian /
              penuh.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleReload}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-500 ${
                  isReloading ? 'animate-spin text-[#008ba6]' : ''
                }`}
              />
              <span>Muat ulang</span>
            </button>

            <button
              type="button"
              onClick={() => bukaBuat()}
              disabled={!bisaBuat}
              title={bisaBuat ? undefined : 'Peran Anda hanya dapat melihat pesanan pembelian.'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] active:bg-[#005787] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat PO</span>
            </button>
          </div>
        </div>

        {/* ===================================================================
            2. BARIS PENCARIAN PO / PEMASOK & FILTER STATUS
           =================================================================== */}
        <div className="px-6 pb-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nomor PO, pemasok, atau gudang"
              aria-label="Cari pesanan pembelian"
              className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Hapus pencarian PO"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StatusPesanan | '');
              setCurrentPage(1);
            }}
            aria-label="Saring status PO"
            className="bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
          >
            <option value="">Semua status ({ringkasan.total})</option>
            {(Object.keys(PO_STATUS_META) as StatusPesanan[]).map((s) => (
              <option key={s} value={s}>
                {PO_STATUS_META[s].label} ({ringkasan[s]})
              </option>
            ))}
          </select>
        </div>

        {/* ===================================================================
            3. SPLIT LAYOUT: TABEL PO KIRI & DRAWER RINCIAN PO KANAN
           =================================================================== */}
        <div
          className={`border-t border-slate-200/80 grid grid-cols-1 ${
            selectedPo ? 'xl:grid-cols-[1fr_430px]' : ''
          }`}
        >
          {/* KOLOM KIRI: TABEL PESANAN PEMBELIAN & PAGINATION */}
          <div
            className={`flex flex-col justify-between ${
              selectedPo
                ? 'border-b xl:border-b-0 xl:border-r border-slate-200/80'
                : ''
            }`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="pl-6 pr-3 py-3.5">NOMOR PO</th>
                    <th className="px-3 py-3.5">PEMASOK</th>
                    <th className="px-3 py-3.5">TANGGAL</th>
                    <th className="px-3 py-3.5">GUDANG</th>
                    <th className="px-3 py-3.5">TOTAL</th>
                    <th className="pl-3 pr-6 py-3.5">STATUS</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200/70 text-xs">
                  {daftar.loading ? (
                    <tr>
                      <td colSpan={6} className="py-12 px-6 text-center text-slate-400">
                        Memuat pesanan pembelian…
                      </td>
                    </tr>
                  ) : orders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 px-6 text-center text-slate-400"
                      >
                        {cari || statusFilter
                          ? 'Tidak ada pesanan pembelian yang cocok dengan pencarian.'
                          : 'Belum ada pesanan pembelian. Buat PO baru atau buat dari permintaan pengadaan yang disetujui.'}
                      </td>
                    </tr>
                  ) : (
                    orders.map((po) => {
                      const isSelected = selectedPo?.id === po.id;
                      const statusMeta = PO_STATUS_META[po.status];

                      return (
                        <tr
                          key={po.id}
                          onClick={() => setSelectedPoId(po.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedPoId(po.id);
                            }
                          }}
                          tabIndex={0}
                          aria-selected={isSelected}
                          className={`transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#009bb8]/40 ${
                            isSelected
                              ? 'bg-[#edf7fc]/85'
                              : 'bg-white hover:bg-slate-50/70'
                          }`}
                        >
                          {/* NOMOR PO */}
                          <td className="pl-6 pr-3 py-4 align-middle whitespace-nowrap">
                            <p className="font-mono font-bold text-[#0f3d56]">
                              {po.nomor}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                              {po.jumlahBaris} baris &middot; expected{' '}
                              {tanggalPolos(po.tanggalDiharapkan)}
                            </p>
                          </td>

                          {/* PEMASOK */}
                          <td className="px-3 py-4 align-middle font-bold text-[#0f3d56] whitespace-nowrap">
                            {po.pemasok.nama}
                          </td>

                          {/* TANGGAL */}
                          <td className="px-3 py-4 align-middle text-[#0f3d56] tabular-nums whitespace-nowrap">
                            {tanggalLabel(po.dibuatPada)}
                          </td>

                          {/* GUDANG */}
                          <td className="px-3 py-4 align-middle text-[#0f3d56] font-medium whitespace-nowrap">
                            {po.gudang}
                          </td>

                          {/* TOTAL */}
                          <td className="px-3 py-4 align-middle font-extrabold text-[#0f3d56] tabular-nums whitespace-nowrap">
                            {formatRupiah(po.total)}
                          </td>

                          {/* STATUS */}
                          <td className="pl-3 pr-6 py-4 align-middle whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${statusMeta.pillClass}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span>
                  {totalItems === 0
                    ? '0'
                    : `${(safePage - 1) * pageSize + 1}–${Math.min(
                        safePage * pageSize,
                        totalItems,
                      )}`}{' '}
                  dari{' '}
                  <strong className="font-bold text-[#0f3d56]">
                    {totalItems}
                  </strong>{' '}
                  Pesanan
                </span>

                <div className="flex items-center gap-2">
                  <span>Per Halaman</span>
                  <div className="relative">
                    <select
                      aria-label="Jumlah baris PO per halaman"
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  disabled={safePage <= 1}
                  aria-label="Halaman pertama PO"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="Halaman sebelumnya PO"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                {jendelaHalaman(safePage, totalPages).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    aria-current={page === safePage ? 'page' : undefined}
                    className={`w-7 h-7 rounded-lg border text-xs font-bold cursor-pointer ${
                      page === safePage
                        ? 'bg-[#edf7fc] border-[#009bb8] text-[#008ba6]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Halaman berikutnya PO"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={safePage >= totalPages}
                  aria-label="Halaman terakhir PO"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* KOLOM KANAN: DRAWER RINCIAN PESANAN PEMBELIAN */}
          {selectedPo && selectedStatusMeta && selectedPoSummary && (
            <aside className="bg-white flex flex-col justify-between text-xs">
              {/* Top Header Rincian PO + Tombol Close [X] */}
              <div className="px-5 py-4 border-b border-slate-200/80 flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    RINCIAN PESANAN PEMBELIAN
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-[#edf7fc] text-[#008ba6] inline-flex items-center justify-center shrink-0">
                      <FileText className="w-3.5 h-3.5" />
                    </span>
                    <h2 className="text-sm font-extrabold font-mono text-[#0f3d56]">
                      {selectedPo.nomor}
                    </h2>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${selectedStatusMeta.pillClass}`}
                    >
                      {selectedStatusMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {selectedPo.pemasok.nama}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedPoId(null)}
                  aria-label="Tutup rincian pesanan pembelian"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-500 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Body Rincian PO */}
              <div className="p-5 space-y-4 overflow-y-auto max-h-[780px]">
                {/* 2 Kartu Metrik: Total PO & Jumlah Item */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <FileText className="w-3.5 h-3.5 text-[#008ba6]" />
                      <span>Total PO</span>
                    </div>
                    <p className="text-sm font-extrabold text-[#0f3d56] mt-1 tabular-nums">
                      {formatRupiah(selectedPo.total)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <ClipboardList className="w-3.5 h-3.5 text-[#008ba6]" />
                      <span>Jumlah Item</span>
                    </div>
                    <p className="text-sm font-extrabold text-[#0f3d56] mt-1 tabular-nums">
                      {selectedPo.jumlahBaris} item
                    </p>
                  </div>
                </div>

                {/* Informasi Pesanan */}
                <div className="rounded-xl border border-slate-200/90 bg-white p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f3d56] mb-2.5">
                    <Info className="w-3.5 h-3.5 text-[#008ba6]" />
                    <span>Informasi Pesanan</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-[11px] text-slate-400">
                        Tanggal Diterima (Expected)
                      </p>
                      <p className="font-bold text-[#0f3d56] mt-0.5 tabular-nums">
                        {tanggalPolos(selectedPo.tanggalDiharapkan)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-slate-400">Dibuat Oleh</p>
                      <p className="font-bold text-[#0f3d56] mt-0.5 break-all">
                        {selectedPo.pembuat.nama}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-slate-400">Gudang Tujuan</p>
                      <p className="font-bold text-[#0f3d56] mt-0.5">{selectedPo.gudang}</p>
                    </div>

                    <div>
                      <p className="text-[11px] text-slate-400">Tempo Pemasok</p>
                      <p className="font-bold text-[#0f3d56] mt-0.5 tabular-nums">
                        {selectedPo.pemasok.tempoHari != null ? `${selectedPo.pemasok.tempoHari} hari` : '—'}
                      </p>
                    </div>

                    {selectedPo.permintaan && (
                      <div>
                        <p className="text-[11px] text-slate-400">Dari Permintaan</p>
                        <Link
                          href={`/permintaan-pengadaan?nomor=${encodeURIComponent(selectedPo.permintaan.nomor)}`}
                          className="font-bold font-mono text-[#008ba6] hover:underline mt-0.5 inline-block"
                        >
                          {selectedPo.permintaan.nomor}
                        </Link>
                      </div>
                    )}

                    {selectedPo.persetujuan && (
                      <div>
                        <p className="text-[11px] text-slate-400">Pusat Persetujuan</p>
                        <Link href="/kotak-persetujuan" className="font-bold text-[#008ba6] hover:underline mt-0.5 inline-block">
                          <span className="font-mono">{selectedPo.persetujuan.nomor}</span> &middot;{' '}
                          {selectedPo.persetujuan.statusLabel}
                        </Link>
                      </div>
                    )}
                  </div>

                  {selectedPo.catatan && (
                    <p className="mt-3 pt-2.5 border-t border-slate-100 text-slate-500 whitespace-pre-line break-words">
                      {selectedPo.catatan}
                    </p>
                  )}
                  {selectedPo.status === 'ditutup' && selectedPo.alasanTutup && (
                    <p className="mt-2.5 rounded-lg bg-rose-50/70 border border-rose-200/70 px-2.5 py-1.5 text-[11px] text-slate-600">
                      <span className="text-slate-400">Alasan ditutup: </span>
                      <span className="font-medium text-slate-700">{selectedPo.alasanTutup}</span>
                    </p>
                  )}
                </div>

                {/* Ringkasan Nilai */}
                <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f3d56]">
                    <FileText className="w-3.5 h-3.5 text-[#008ba6]" />
                    <span>Ringkasan Nilai</span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Subtotal</span>
                    <span className="font-bold text-[#0f3d56] tabular-nums">
                      {formatRupiah(selectedPo.subtotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Diskon</span>
                    <span className="font-bold text-[#0f3d56] tabular-nums">
                      {formatRupiah(selectedPo.diskon)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
                    <span className="text-slate-500">Pajak (PPN)</span>
                    <span className="font-bold text-[#0f3d56] tabular-nums">
                      {formatRupiah(selectedPo.ppn)}
                    </span>
                  </div>

                  <div className="rounded-lg bg-[#edf7fc] px-3 py-2 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#0f3d56]">
                      Total PO
                    </span>
                    <span className="text-sm font-extrabold text-[#0f3d56] tabular-nums">
                      {formatRupiah(selectedPo.total)}
                    </span>
                  </div>
                </div>

                {/* Daftar Barang */}
                <div className="rounded-xl border border-slate-200/90 bg-white p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f3d56] mb-2.5">
                    <Box className="w-3.5 h-3.5 text-[#008ba6]" />
                    <span>
                      Daftar Barang ({selectedPo.items.length} Item)
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="border-b border-slate-100 text-[10px] font-bold text-slate-400">
                        <tr>
                          <th className="py-1.5 pr-2">No</th>
                          <th className="py-1.5 px-2">Produk</th>
                          <th className="py-1.5 px-2 text-right">Harga Satuan</th>
                          <th className="py-1.5 px-2 text-right">Dipesan</th>
                          <th className="py-1.5 px-2 text-right">Diterima</th>
                          <th className="py-1.5 px-2 text-right">Sisa</th>
                          <th className="py-1.5 pl-2 text-right">Progres</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedPo.items.map((itm, idx) => {
                          const sisa = Math.max(0, itm.dipesan - itm.diterima);
                          const pct =
                            itm.dipesan > 0
                              ? Math.min(100, Math.round((itm.diterima / itm.dipesan) * 100))
                              : 0;

                          return (
                            <tr key={itm.id}>
                              <td className="py-2 pr-2 text-slate-400 tabular-nums align-top">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-2 align-top">
                                <p className="font-bold text-[#0f3d56]">
                                  {itm.namaProduk}
                                </p>
                                <p className="text-[10px] text-slate-400 mt-0.5">
                                  {itm.kodeProduk} &middot; {itm.satuan}
                                </p>
                              </td>
                              <td className="py-2 px-2 text-right font-semibold text-[#0f3d56] tabular-nums whitespace-nowrap align-top">
                                {formatRupiah(itm.hargaSatuan)}
                              </td>
                              <td className="py-2 px-2 text-right font-semibold text-[#0f3d56] tabular-nums align-top">
                                {itm.dipesan}
                              </td>
                              <td className="py-2 px-2 text-right font-semibold text-[#0f3d56] tabular-nums align-top">
                                {itm.diterima}
                              </td>
                              <td className="py-2 px-2 text-right font-semibold text-[#0f3d56] tabular-nums align-top">
                                {sisa}
                              </td>
                              <td className="py-2 pl-2 text-right align-top">
                                <div className="w-12 ml-auto h-1.5 rounded-full bg-slate-100 overflow-hidden mt-1">
                                  <div
                                    className="h-full bg-emerald-500 rounded-full"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-[10px] font-bold text-[#0f3d56] tabular-nums">
                                  {pct}%
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Progres Penerimaan */}
                <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f3d56]">
                    <PackageCheck className="w-3.5 h-3.5 text-[#008ba6]" />
                    <span>Progres Penerimaan</span>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <span className="text-slate-500">
                        Rata-rata pemenuhan item
                      </span>
                      <span className="font-extrabold text-[#0f3d56] tabular-nums">
                        {selectedPoSummary.progressPercent}%
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${selectedPoSummary.progressPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-lg border border-slate-200/80 px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <FileText className="w-3 h-3 text-[#008ba6]" />
                        <span>Dipesan</span>
                      </div>
                      <p className="text-xs font-extrabold text-[#0f3d56] mt-1 tabular-nums">
                        {selectedPoSummary.totalOrderedQty} {selectedPoSummary.unitLabel}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Diterima</span>
                      </div>
                      <p className="text-xs font-extrabold text-[#0f3d56] mt-1 tabular-nums">
                        {selectedPoSummary.totalReceivedQty} {selectedPoSummary.unitLabel}
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200/80 px-2.5 py-2">
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <Box className="w-3 h-3 text-slate-400" />
                        <span>Sisa</span>
                      </div>
                      <p className="text-xs font-extrabold text-[#0f3d56] mt-1 tabular-nums">
                        {selectedPoSummary.totalRemainingQty} {selectedPoSummary.unitLabel}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Riwayat Penerimaan */}
                <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0f3d56]">
                    <Clock className="w-3.5 h-3.5 text-[#008ba6]" />
                    <span>Riwayat Penerimaan</span>
                  </div>

                  {selectedPo.riwayatPenerimaan.length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      Belum ada riwayat penerimaan barang.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedPo.riwayatPenerimaan.map((gr) => (
                        <div key={gr.id} className="rounded-lg border border-slate-200/80 p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span className="text-[11px] font-bold text-[#0f3d56]">{gr.nomorGr}</span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[10px] font-bold">
                                {gr.statusLabel}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 tabular-nums shrink-0">{waktuWib(gr.waktu)}</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1.5 pl-5">{gr.ringkasan}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Status alur & aksi dokumen */}
                {selectedPo.bisaAjukan && !opsi.alurPersetujuanAktif && (
                  <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                    Belum ada alur persetujuan aktif untuk Purchase Order. Minta admin menerbitkannya di Alur
                    Persetujuan sebelum mengajukan.
                  </p>
                )}
                {selectedPo.status === 'diajukan' && (
                  <p className="text-[11px] text-slate-500">Menunggu keputusan penyetuju di Pusat Persetujuan.</p>
                )}
                {selectedPo.status === 'draft' && !selectedPo.bisaUbah && (
                  <p className="text-[11px] text-slate-500">
                    Draf ini milik {selectedPo.pembuat.nama}; hanya pembuatnya yang dapat mengubah atau mengajukannya.
                  </p>
                )}
                {selectedPo.status === 'disetujui' && (
                  <p className="text-[11px] text-slate-400">
                    Penerimaan barang dicatat di menu Penerimaan setelah modulnya tersedia.
                  </p>
                )}
              </div>

              {/* Footer Action Buttons Rincian PO */}
              <div className="px-5 py-3.5 border-t border-slate-200/80 bg-white flex flex-wrap items-center justify-end gap-2">
                {selectedPo.bisaHapus && (
                  <button
                    type="button"
                    onClick={() => konfirmasiHapus(selectedPo)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer mr-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus draf</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setInfoModalMode('detail')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0f3d56] transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500" />
                  <span>Lihat Detail Po</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInfoModalMode('riwayat')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0f3d56] transition-colors cursor-pointer"
                >
                  <History className="w-3.5 h-3.5 text-slate-500" />
                  <span>Lihat Riwayat Penerimaan</span>
                </button>

                {selectedPo.bisaUbah && (
                  <button
                    type="button"
                    onClick={() => bukaUbah(selectedPo)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0f3d56] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-slate-500" />
                    <span>Ubah</span>
                  </button>
                )}

                {selectedPo.bisaAjukan && (
                  <button
                    type="button"
                    onClick={() => konfirmasiAjukan(selectedPo)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0077b6] hover:bg-[#00669e] text-white text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Ajukan</span>
                  </button>
                )}

                {selectedPo.bisaTarik && (
                  <button
                    type="button"
                    onClick={() => konfirmasiTarik(selectedPo)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0f3d56] transition-colors cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5 text-slate-500" />
                    <span>Tarik pengajuan</span>
                  </button>
                )}

                {selectedPo.bisaTutup && (
                  <button
                    type="button"
                    onClick={() => {
                      setTutupTarget(selectedPo);
                      setAlasanTutup('');
                      setGalatTutup('');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50/70 text-[11px] font-bold text-rose-600 transition-colors cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                    <span>Tutup PO</span>
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>

      {/* =====================================================================
          4. MODAL BUAT / UBAH PO
         ===================================================================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-form-po"
            className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  {editId ? 'UBAH DRAF PO' : 'PESANAN PEMBELIAN BARU'}
                </p>
                <h2 id="judul-form-po" className="text-base font-extrabold text-[#0f3d56]">
                  Buat Purchase Order (PO)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="Tutup formulir PO"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreatePoSubmit(e, false)} className="p-5 space-y-3.5 overflow-y-auto">
              {!editId && opsi.permintaanSiap.length > 0 && (
                <div className="rounded-lg border border-[#b8e6ef] bg-[#edf7fc]/60 p-3">
                  <label htmlFor="po-permintaan" className="block font-bold text-[#0f3d56] mb-1">
                    Dari Permintaan Pengadaan (opsional)
                  </label>
                  <select
                    id="po-permintaan"
                    value={newPermintaan}
                    onChange={(e) => {
                      const pr = opsi.permintaanSiap.find((p) => p.id === e.target.value);
                      if (pr) isiDariPermintaan(pr);
                      else {
                        setNewPermintaan('');
                        setBaris([barisBaru()]);
                      }
                    }}
                    className={kelasSelect}
                  >
                    <option value="">Tanpa permintaan</option>
                    {opsi.permintaanSiap.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nomor} · {p.items.length} item · {p.gudang}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Item, gudang, dan tanggal diisi dari permintaan yang disetujui. Harga tetap perlu diisi.
                  </p>
                  <Galat pesan={galat.permintaanId} />
                </div>
              )}
              {editId && newPermintaan && (
                <p className="text-[11px] text-slate-500">PO ini dibuat dari permintaan pengadaan; asal permintaan tidak bisa diganti.</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="po-pemasok" className="block font-bold text-[#0f3d56] mb-1">
                    Pemasok
                  </label>
                  <select
                    id="po-pemasok"
                    required
                    value={newPemasok}
                    onChange={(e) => setNewPemasok(e.target.value)}
                    className={kelasSelect}
                  >
                    <option value="">Pilih pemasok</option>
                    {opsi.pemasok.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama}
                      </option>
                    ))}
                  </select>
                  <Galat pesan={galat.pemasokId} />
                </div>

                <div>
                  <label htmlFor="po-gudang" className="block font-bold text-[#0f3d56] mb-1">
                    Gudang Tujuan
                  </label>
                  <input
                    id="po-gudang"
                    type="text"
                    required
                    maxLength={100}
                    list="po-gudang-saran"
                    value={newGudang}
                    onChange={(e) => setNewGudang(e.target.value)}
                    className={kelasInput}
                  />
                  <datalist id="po-gudang-saran">
                    {opsi.gudang.map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                  <Galat pesan={galat.gudang} />
                </div>

                <div>
                  <label htmlFor="po-expected" className="block font-bold text-[#0f3d56] mb-1">
                    Expected Diterima (opsional)
                  </label>
                  <input
                    id="po-expected"
                    type="date"
                    min={hariIni()}
                    value={newExpected}
                    onChange={(e) => setNewExpected(e.target.value)}
                    className={kelasInput}
                  />
                  <Galat pesan={galat.tanggalDiharapkan} />
                </div>
              </div>

              {/* Daftar item */}
              <fieldset className="space-y-2">
                <legend className="font-bold text-[#0f3d56] mb-1">Barang yang dipesan</legend>
                {baris.map((b, i) => (
                  <div key={b.kunci} className="rounded-lg border border-slate-200 p-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-[1.6fr_0.8fr_1fr_0.7fr_auto] gap-3 items-start">
                      <div>
                        <label htmlFor={`po-produk-${b.kunci}`} className="block font-bold text-[#0f3d56] mb-1">
                          Nama Produk
                        </label>
                        <PilihProduk
                          id={`po-produk-${b.kunci}`}
                          nilai={b.teks}
                          pemasokId={newPemasok}
                          onKetik={(teks) =>
                            ubahBaris(b.kunci, { teks, produkId: '', kode: '', satuan: '', satuanOpsi: [], hargaMapping: {} })
                          }
                          onPilih={(p) => {
                            const satuan = Object.keys(p.harga ?? {}).find((s) => p.satuan.includes(s)) ?? p.satuan[0] ?? '';
                            ubahBaris(b.kunci, {
                              teks: p.nama, produkId: p.id, kode: p.kode, satuanOpsi: p.satuan, satuan,
                              hargaMapping: p.harga ?? {},
                              harga: p.harga?.[satuan] != null ? String(p.harga[satuan]) : b.harga,
                            });
                          }}
                        />
                        {b.kode && <p className="text-[10px] text-slate-400 font-mono mt-0.5">{b.kode}</p>}
                        <Galat pesan={galat[`items.${i}.produkId`]} />
                      </div>

                      <div>
                        <label htmlFor={`po-satuan-${b.kunci}`} className="block font-bold text-[#0f3d56] mb-1">
                          Satuan
                        </label>
                        {b.satuanOpsi.length > 0 ? (
                          <select
                            id={`po-satuan-${b.kunci}`}
                            required
                            value={b.satuan}
                            onChange={(e) => {
                              const s = e.target.value;
                              const h = b.hargaMapping[s];
                              ubahBaris(b.kunci, { satuan: s, ...(h != null ? { harga: String(h) } : {}) });
                            }}
                            className={kelasSelect}
                          >
                            {b.satuanOpsi.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            id={`po-satuan-${b.kunci}`}
                            type="text"
                            required
                            maxLength={30}
                            value={b.satuan}
                            disabled={!b.produkId}
                            placeholder={b.produkId ? 'Satuan' : 'Pilih produk dulu'}
                            onChange={(e) => ubahBaris(b.kunci, { satuan: e.target.value })}
                            className={`${kelasInput} disabled:bg-slate-50 disabled:text-slate-400`}
                          />
                        )}
                        <Galat pesan={galat[`items.${i}.satuan`]} />
                      </div>

                      <div>
                        <label htmlFor={`po-harga-${b.kunci}`} className="block font-bold text-[#0f3d56] mb-1">
                          Harga Satuan (Rp)
                        </label>
                        <input
                          id={`po-harga-${b.kunci}`}
                          type="number"
                          min={0}
                          step="0.01"
                          required
                          value={b.harga}
                          onChange={(e) => ubahBaris(b.kunci, { harga: e.target.value })}
                          className={`${kelasInput} tabular-nums`}
                        />
                        {b.hargaMapping[b.satuan] != null && (
                          <p className="text-[10px] text-[#008ba6] mt-0.5">
                            Harga mapping {formatRupiah(b.hargaMapping[b.satuan])}
                          </p>
                        )}
                        <Galat pesan={galat[`items.${i}.hargaSatuan`]} />
                      </div>

                      <div>
                        <label htmlFor={`po-jumlah-${b.kunci}`} className="block font-bold text-[#0f3d56] mb-1">
                          Jumlah Dipesan
                        </label>
                        <input
                          id={`po-jumlah-${b.kunci}`}
                          type="number"
                          min={1}
                          required
                          value={b.jumlah}
                          onChange={(e) => ubahBaris(b.kunci, { jumlah: Number(e.target.value) || 1 })}
                          className={`${kelasInput} tabular-nums`}
                        />
                        <Galat pesan={galat[`items.${i}.jumlah`]} />
                      </div>

                      <button
                        type="button"
                        onClick={() => setBaris((prev) => prev.filter((x) => x.kunci !== b.kunci))}
                        disabled={baris.length === 1}
                        aria-label={`Hapus barang ${i + 1}`}
                        className="sm:mt-6 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                <Galat pesan={galat.items} />
                <button
                  type="button"
                  onClick={() => setBaris((prev) => [...prev, barisBaru()])}
                  disabled={baris.length >= 100}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#b8e6ef] text-[#008ba6] font-bold hover:bg-[#edf7fc] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah barang</span>
                </button>
              </fieldset>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1.2fr] gap-3 items-start">
                <div>
                  <label htmlFor="po-diskon" className="block font-bold text-[#0f3d56] mb-1">
                    Diskon (Rp)
                  </label>
                  <input
                    id="po-diskon"
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={newDiskon}
                    onChange={(e) => setNewDiskon(e.target.value)}
                    className={`${kelasInput} tabular-nums`}
                  />
                  <Galat pesan={galat.diskon} />
                </div>

                <div>
                  <label htmlFor="po-ppn" className="block font-bold text-[#0f3d56] mb-1">
                    PPN (Rp)
                  </label>
                  <input
                    id="po-ppn"
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={newPajakPpn}
                    onChange={(e) => setNewPajakPpn(e.target.value)}
                    className={`${kelasInput} tabular-nums`}
                  />
                  <Galat pesan={galat.ppn} />
                </div>

                <div className="rounded-lg bg-[#edf7fc] px-3 py-2 space-y-1 tabular-nums">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal</span>
                    <span className="font-bold text-[#0f3d56]">{formatRupiah(pratinjauSubtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-extrabold text-[#0f3d56]">Total PO</span>
                    <span className="font-extrabold text-[#0f3d56]">{formatRupiah(pratinjauTotal)}</span>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="po-catatan" className="block font-bold text-[#0f3d56] mb-1">
                  Catatan (opsional)
                </label>
                <textarea
                  id="po-catatan"
                  rows={2}
                  maxLength={1000}
                  value={newCatatan}
                  onChange={(e) => setNewCatatan(e.target.value)}
                  className={kelasInput}
                />
                <Galat pesan={galat.catatan} />
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={proses}
                  className={`px-4 py-2 rounded-lg font-bold cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
                    editId
                      ? 'bg-[#0077b6] hover:bg-[#00669e] text-white'
                      : 'border border-slate-200 bg-white hover:bg-slate-50 text-[#0f3d56]'
                  }`}
                >
                  {editId ? 'Simpan Perubahan' : 'Simpan sebagai Draf'}
                </button>
                {!editId && (
                  <button
                    type="button"
                    disabled={proses}
                    onClick={(e) => {
                      const form = e.currentTarget.form;
                      if (form && !form.reportValidity()) return;
                      void handleCreatePoSubmit(e, true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] text-white font-bold cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Simpan &amp; Ajukan
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          5. MODAL LIHAT DETAIL PO / RIWAYAT PENERIMAAN
         ===================================================================== */}
      {infoModalMode && selectedPo && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-info-po"
            className="w-full max-w-md max-h-[88vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  {infoModalMode === 'detail' ? 'DETAIL DOKUMEN PO' : 'RIWAYAT PENERIMAAN BARANG'}
                </p>
                <h2 id="judul-info-po" className="text-base font-extrabold font-mono text-[#0f3d56]">
                  {selectedPo.nomor}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInfoModalMode(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto">
              {infoModalMode === 'detail' ? (
                <>
                  <p className="text-slate-600">
                    Pemasok: <strong className="text-[#0f3d56]">{selectedPo.pemasok.nama}</strong>
                  </p>
                  <p className="text-slate-600">
                    Gudang: <strong className="text-[#0f3d56]">{selectedPo.gudang}</strong>
                  </p>
                  <p className="text-slate-600 tabular-nums">
                    Total PO: <strong className="text-[#0f3d56]">{formatRupiah(selectedPo.total)}</strong>
                  </p>

                  <div className="pt-2 border-t border-slate-100">
                    <p className="font-extrabold text-[#0f3d56] mb-2.5">Riwayat Dokumen</p>
                    <div className="space-y-3">
                      {[...selectedPo.riwayat].reverse().map((act) => (
                        <div key={act.id} className="flex items-start gap-2.5">
                          <span className="w-6 h-6 rounded-full border border-slate-200 bg-slate-50 flex items-center justify-center text-[#008ba6] shrink-0">
                            {RIWAYAT_IKON[act.tipe] ?? <FileText className="w-3 h-3" />}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-[#0f3d56]">{act.judul}</p>
                            <p className="text-[10px] text-slate-400 tabular-nums">
                              {waktuWib(act.waktu)} &middot; {act.aktor}
                            </p>
                            {act.catatan && <p className="text-[11px] text-slate-600 mt-0.5">{act.catatan}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : selectedPo.riwayatPenerimaan.length === 0 ? (
                <p className="text-slate-400">
                  Belum ada catatan penerimaan untuk PO ini.
                </p>
              ) : (
                selectedPo.riwayatPenerimaan.map((gr) => (
                  <div key={gr.id} className="rounded-lg border border-slate-200/80 p-3 space-y-1">
                    <p className="font-bold text-[#0f3d56]">{gr.nomorGr}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">{waktuWib(gr.waktu)}</p>
                    <p className="text-[11px] text-slate-600">{gr.ringkasan}</p>
                  </div>
                ))
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setInfoModalMode(null)}
                  className="px-4 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] text-white font-bold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          6. DIALOG TUTUP PO (WAJIB ALASAN)
         ===================================================================== */}
      {tutupTarget && (
        <div className="fixed inset-0 z-[80] bg-[#0f3d56]/30 flex items-end sm:items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleClosePoSubmit(e)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-tutup-po"
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-3 text-xs"
          >
            <h2 id="judul-tutup-po" className="text-sm font-extrabold text-[#0f3d56]">
              Tutup {tutupTarget.nomor}?
            </h2>
            <p className="text-slate-500">
              PO yang ditutup tidak menerima barang lagi; sisa pesanan dianggap batal. Tindakan ini tidak bisa dibatalkan.
            </p>
            <div>
              <label htmlFor="po-alasan-tutup" className="block font-bold text-[#0f3d56] mb-1">
                Alasan
              </label>
              <textarea
                id="po-alasan-tutup"
                rows={3}
                required
                minLength={3}
                maxLength={500}
                autoFocus
                value={alasanTutup}
                onChange={(e) => setAlasanTutup(e.target.value)}
                placeholder="Contoh: pemasok tidak sanggup mengirim sisa barang"
                className={kelasInput}
              />
              <Galat pesan={galatTutup} />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTutupTarget(null)}
                disabled={prosesTutup}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={prosesTutup}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                Tutup PO
              </button>
            </div>
          </form>
        </div>
      )}

      {konfirmasi && (
        <DialogKonfirmasi k={konfirmasi} onTutup={() => setKonfirmasi(null)} onGalat={(p) => beriTahu(p, true)} />
      )}
    </div>
  );
}
