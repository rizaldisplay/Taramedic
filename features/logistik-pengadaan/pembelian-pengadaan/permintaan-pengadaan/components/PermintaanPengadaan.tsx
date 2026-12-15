'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShoppingCart,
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
import type { ProdukOpsi } from '@/types/domain/pemasok';
import type {
  AksiRiwayatPermintaan,
  OpsiPermintaan,
  PermintaanPengadaan as Permintaan,
  PrioritasPermintaan,
  RingkasanPermintaan,
  StatusPermintaan,
} from '@/types/domain/permintaanPengadaan';
import {
  ajukanPermintaan,
  cariProdukPermintaan,
  fetchOpsiPermintaan,
  fetchPermintaan,
  galatIsian,
  hapusPermintaan,
  pesanError,
  simpanPermintaan,
  tarikPermintaan,
} from '../services/permintaanPengadaanApi';

// Label = StatusPermintaan::label() di backend.
const STATUS_META: Record<StatusPermintaan, { label: string; pillClass: string }> = {
  draft: {
    label: 'Draf',
    pillClass: 'bg-slate-100 border border-slate-200/80 text-slate-600',
  },
  menunggu_tinjauan: {
    label: 'Menunggu Tinjauan',
    pillClass: 'bg-amber-50 border border-amber-200/80 text-amber-700',
  },
  disetujui: {
    label: 'Disetujui',
    pillClass: 'bg-emerald-50 border border-emerald-200/80 text-emerald-700',
  },
  ditolak: {
    label: 'Ditolak',
    pillClass: 'bg-rose-50 border border-rose-200/80 text-rose-600',
  },
  dikonversi_po: {
    label: 'Jadi PO',
    pillClass: 'bg-[#edf7fc] border border-[#b8e6ef] text-[#008ba6]',
  },
};

const PRIORITAS_BAWAAN: OpsiPermintaan['prioritas'] = [
  { value: 'normal', label: 'Normal' },
  { value: 'tinggi', label: 'Tinggi' },
  { value: 'urgent', label: 'Urgent' },
];

const RINGKASAN_KOSONG: RingkasanPermintaan = {
  total: 0, draft: 0, menunggu_tinjauan: 0, disetujui: 0, ditolak: 0, dikonversi_po: 0,
};

const RIWAYAT_META: Record<AksiRiwayatPermintaan, { deskripsi: string; ikon: React.ReactNode; catatanClass: string }> = {
  dibuat: { deskripsi: 'Permintaan dicatat sebagai draf.', ikon: <FilePlus2 className="w-3 h-3" />, catatanClass: 'bg-slate-50 border-slate-200' },
  diubah: { deskripsi: 'Isi draf diperbarui.', ikon: <Pencil className="w-3 h-3" />, catatanClass: 'bg-slate-50 border-slate-200' },
  diajukan: { deskripsi: 'Permintaan dikirim ke Pusat Persetujuan.', ikon: <Send className="w-3 h-3" />, catatanClass: 'bg-slate-50 border-slate-200' },
  ditarik: { deskripsi: 'Pengajuan ditarik; permintaan kembali menjadi draf.', ikon: <Undo2 className="w-3 h-3" />, catatanClass: 'bg-slate-50 border-slate-200' },
  dikembalikan: {
    deskripsi: 'Peninjau meminta revisi; permintaan kembali menjadi draf.',
    ikon: <RotateCcw className="w-3 h-3 text-amber-600" />,
    catatanClass: 'bg-amber-50/70 border-amber-200/70',
  },
  disetujui: {
    deskripsi: 'Keputusan dicatat.',
    ikon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
    catatanClass: 'bg-emerald-50/70 border-emerald-200/70',
  },
  ditolak: {
    deskripsi: 'Keputusan dicatat.',
    ikon: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
    catatanClass: 'bg-rose-50/70 border-rose-200/70',
  },
  jadi_po: {
    deskripsi: 'Pesanan pembelian dibuat dari permintaan ini.',
    ikon: <ShoppingCart className="w-3 h-3" />,
    catatanClass: 'bg-[#edf7fc] border-[#b8e6ef]',
  },
  po_batal: {
    deskripsi: 'PO dihapus atau ditolak; permintaan bisa dibuatkan PO lagi.',
    ikon: <Undo2 className="w-3 h-3 text-amber-600" />,
    catatanClass: 'bg-amber-50/70 border-amber-200/70',
  },
};

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'];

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

function formatDateTimeWib(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${formatDateIndoShort(date)} ${hh}:${mm}:${ss} WIB`;
}

function hariIni(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

// =========================================================================
// FORM ITEM
// =========================================================================
interface BarisItem {
  kunci: string;
  produkId: string;
  teks: string;
  satuan: string;
  satuanOpsi: string[];
  jumlah: number;
}

let nomorBaris = 0;
const barisBaru = (): BarisItem => ({ kunci: `b${++nomorBaris}`, produkId: '', teks: '', satuan: '', satuanOpsi: [], jumlah: 10 });

function PilihProduk({
  id,
  nilai,
  onPilih,
  onKetik,
}: {
  id: string;
  nilai: string;
  onPilih: (p: ProdukOpsi) => void;
  onKetik: (teks: string) => void;
}) {
  const [buka, setBuka] = useState(false);
  const [hasil, setHasil] = useState<ProdukOpsi[]>([]);
  const [memuat, setMemuat] = useState(false);
  const cari = useDebouncedValue(nilai.trim(), 300);

  useEffect(() => {
    if (!buka) return;
    let batal = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status muat untuk pencarian baru
    setMemuat(true);
    cariProdukPermintaan(cari)
      .then((d) => !batal && setHasil(d))
      .catch(() => !batal && setHasil([]))
      .finally(() => !batal && setMemuat(false));
    return () => {
      batal = true;
    };
  }, [cari, buka]);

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
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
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
          {hasil.map((p) => (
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
                <span className="block text-[11px] text-slate-400 font-mono">
                  {p.kode} · {p.kelas}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const Galat = ({ pesan }: { pesan?: string }) =>
  pesan ? <p className="mt-1 text-[11px] font-medium text-rose-600">{pesan}</p> : null;

// =========================================================================
// HALAMAN
// =========================================================================
export default function PermintaanPengadaan() {
  const [umpanBalik, setUmpanBalik] = useState<{ pesan: string; galat: boolean } | null>(null);
  const beriTahu = useCallback((pesan: string, galat = false) => setUmpanBalik({ pesan, galat }), []);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [opsi, setOpsi] = useState<OpsiPermintaan>({
    prioritas: PRIORITAS_BAWAAN, status: [], pemasok: [], gudang: [], alurPersetujuanAktif: true,
  });
  const [ringkasan, setRingkasan] = useState<RingkasanPermintaan>(RINGKASAN_KOSONG);
  const [bisaBuat, setBisaBuat] = useState(false);
  const [bisaBuatPo, setBisaBuatPo] = useState(false);

  const [selectedId, setSelectedId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const cari = useDebouncedValue(searchQuery.trim(), 350);
  const [statusFilter, setStatusFilter] = useState<StatusPermintaan | ''>('');
  const [page, setPage] = useState(1);

  // Tautan dari Kotak Persetujuan: /permintaan-pengadaan?nomor=PR-...
  useEffect(() => {
    const nomor = new URLSearchParams(window.location.search).get('nomor');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- isi pencarian awal dari URL sekali saat dibuka
    if (nomor) setSearchQuery(nomor);
  }, []);

  const muatOpsi = useCallback(() => {
    fetchOpsiPermintaan().then(setOpsi).catch(() => undefined);
  }, []);
  useEffect(() => muatOpsi(), [muatOpsi]);

  const daftar = useServerList<Permintaan>(
    async () => {
      const res = await fetchPermintaan({ search: cari, status: statusFilter, page, perPage: 10 });
      setRingkasan(res.ringkasan);
      setBisaBuat(res.bisaBuat);
      setBisaBuatPo(res.bisaBuatPo);
      return res;
    },
    JSON.stringify([cari, statusFilter, page]),
    (p) => beriTahu(p, true),
  );
  const requests = daftar.items;
  const isReloading = daftar.refreshing;

  const selectedRequest = useMemo(
    () => requests.find((r) => r.id === selectedId) ?? requests[0] ?? null,
    [requests, selectedId],
  );

  const ganti = (baru: Permintaan) => {
    daftar.setItems((prev) => prev.map((r) => (r.id === baru.id ? baru : r)));
  };

  const handleReload = () => {
    daftar.reload();
    muatOpsi();
  };

  // =========================================================================
  // MODAL BUAT / UBAH
  // =========================================================================
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [newGudang, setNewGudang] = useState('Depo Farmasi');
  const [newDibutuhkanUntuk, setNewDibutuhkanUntuk] = useState('');
  const [newPrioritas, setNewPrioritas] = useState<PrioritasPermintaan>('normal');
  const [newDibutuhkanPada, setNewDibutuhkanPada] = useState('');
  const [newPemasokId, setNewPemasokId] = useState('');
  const [newCatatan, setNewCatatan] = useState('');
  const [baris, setBaris] = useState<BarisItem[]>([barisBaru()]);

  const bukaBuat = () => {
    setEditId(null);
    setGalat({});
    setNewGudang(opsi.gudang[0] ?? 'Depo Farmasi');
    setNewDibutuhkanUntuk('');
    setNewPrioritas('normal');
    setNewDibutuhkanPada('');
    setNewPemasokId('');
    setNewCatatan('');
    setBaris([barisBaru()]);
    setIsCreateModalOpen(true);
  };

  const bukaUbah = (r: Permintaan) => {
    setEditId(r.id);
    setGalat({});
    setNewGudang(r.gudang);
    setNewDibutuhkanUntuk(r.dibutuhkanUntuk ?? '');
    setNewPrioritas(r.prioritas);
    setNewDibutuhkanPada(r.dibutuhkanPada ?? '');
    setNewPemasokId(r.pemasok?.id ?? '');
    setNewCatatan(r.catatan ?? '');
    setBaris(
      r.items.map((i) => ({
        kunci: `b${++nomorBaris}`,
        produkId: i.produkId,
        teks: i.namaItem,
        satuan: i.satuan,
        satuanOpsi: i.satuanOpsi.length > 0 ? i.satuanOpsi : [i.satuan],
        jumlah: i.diminta,
      })),
    );
    setIsCreateModalOpen(true);
  };

  const ubahBaris = (kunci: string, ubah: Partial<BarisItem>) =>
    setBaris((prev) => prev.map((b) => (b.kunci === kunci ? { ...b, ...ubah } : b)));

  const handleCreateSubmit = async (e: React.FormEvent, ajukan: boolean) => {
    e.preventDefault();
    const belumDipilih = baris.findIndex((b) => !b.produkId);
    if (belumDipilih >= 0) {
      setGalat({ [`items.${belumDipilih}.produkId`]: 'Pilih produk dari daftar Master Produk.' });
      return;
    }
    setProses(true);
    setGalat({});
    try {
      const disimpan = await simpanPermintaan(editId, {
        gudang: newGudang.trim(),
        dibutuhkanUntuk: newDibutuhkanUntuk.trim() || null,
        prioritas: newPrioritas,
        dibutuhkanPada: newDibutuhkanPada || null,
        pemasokId: newPemasokId ? Number(newPemasokId) : null,
        catatan: newCatatan.trim() || null,
        items: baris.map((b) => ({ produkId: Number(b.produkId), satuan: b.satuan, jumlah: Math.max(1, Number(b.jumlah) || 1) })),
        ...(editId ? {} : { ajukan }),
      });
      setIsCreateModalOpen(false);
      setSelectedId(disimpan.id);
      if (editId) {
        ganti(disimpan);
        beriTahu(`Draf ${disimpan.nomor} diperbarui.`);
      } else {
        setStatusFilter('');
        setSearchQuery('');
        setPage(1);
        daftar.reload();
        beriTahu(ajukan ? `${disimpan.nomor} disimpan dan diajukan untuk tinjauan.` : `Draf ${disimpan.nomor} disimpan.`);
      }
      muatOpsi();
    } catch (err) {
      const g = galatIsian(err);
      setGalat(g);
      // Permintaan sudah tersimpan sebagai draf tetapi gagal diajukan (mis. belum ada alur aktif).
      if (!editId && ajukan && g.jenisDokumen) {
        setIsCreateModalOpen(false);
        daftar.reload();
      }
      beriTahu(pesanError(err, 'Permintaan gagal disimpan.'), true);
    } finally {
      setProses(false);
    }
  };

  // =========================================================================
  // AKSI PANEL KANAN
  // =========================================================================
  const konfirmasiAjukan = (r: Permintaan) =>
    setKonfirmasi({
      judul: 'Ajukan permintaan untuk tinjauan?',
      isi: (
        <>
          <span className="font-mono font-bold">{r.nomor}</span> dikirim ke Pusat Persetujuan. Selama ditinjau, isi
          permintaan tidak bisa diubah kecuali Anda menariknya kembali.
        </>
      ),
      label: 'Ajukan',
      bahaya: false,
      jalankan: async () => {
        const baru = await ajukanPermintaan(r.id);
        ganti(baru);
        setRingkasan((s) => ({ ...s, draft: Math.max(0, s.draft - 1), menunggu_tinjauan: s.menunggu_tinjauan + 1 }));
        beriTahu(`${r.nomor} diajukan untuk tinjauan.`);
      },
    });

  const konfirmasiTarik = (r: Permintaan) =>
    setKonfirmasi({
      judul: 'Tarik pengajuan?',
      isi: (
        <>
          Pengajuan <span className="font-mono font-bold">{r.nomor}</span> dibatalkan di Pusat Persetujuan dan
          permintaan kembali menjadi draf.
        </>
      ),
      label: 'Tarik pengajuan',
      bahaya: true,
      jalankan: async () => {
        const baru = await tarikPermintaan(r.id);
        ganti(baru);
        setRingkasan((s) => ({ ...s, draft: s.draft + 1, menunggu_tinjauan: Math.max(0, s.menunggu_tinjauan - 1) }));
        beriTahu(`Pengajuan ${r.nomor} ditarik.`);
      },
    });

  const konfirmasiHapus = (r: Permintaan) =>
    setKonfirmasi({
      judul: 'Hapus draf?',
      isi: (
        <>
          Draf <span className="font-mono font-bold">{r.nomor}</span> beserta {r.jumlahItem} item akan dihapus permanen.
        </>
      ),
      label: 'Hapus draf',
      bahaya: true,
      jalankan: async () => {
        await hapusPermintaan(r.id);
        setSelectedId('');
        daftar.reload();
        beriTahu(`Draf ${r.nomor} dihapus.`);
      },
    });

  const selectedStatusMeta = selectedRequest ? STATUS_META[selectedRequest.status] : null;
  const riwayatUrut = selectedRequest ? [...selectedRequest.riwayat].reverse() : [];
  const { meta } = daftar;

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
              JEJAK OPERASIONAL &middot; KEBUTUHAN KLINIK
            </p>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0f3d56] mt-0.5">
              Permintaan pengadaan
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Ajukan kebutuhan, minta tinjauan, lalu ubah permintaan disetujui
              menjadi PO.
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
              <span>Muat Ulang</span>
            </button>

            <button
              type="button"
              onClick={bukaBuat}
              disabled={!bisaBuat}
              title={bisaBuat ? undefined : 'Peran Anda tidak dapat membuat permintaan pengadaan.'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] active:bg-[#005787] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Permintaan baru</span>
            </button>
          </div>
        </div>

        {/* ===================================================================
            2. BARIS PENCARIAN, FILTER STATUS & COUNTER REKAM
           =================================================================== */}
        <div className="px-6 pb-4 flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nomor, gudang, keperluan, atau item..."
              aria-label="Cari permintaan pengadaan"
              className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPage(1);
                }}
                aria-label="Hapus pencarian permintaan"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as StatusPermintaan | '');
              setPage(1);
            }}
            aria-label="Saring status permintaan"
            className="bg-white border border-slate-200 rounded-lg px-3 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
          >
            <option value="">Semua status ({ringkasan.total})</option>
            {(Object.keys(STATUS_META) as StatusPermintaan[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label} ({ringkasan[s]})
              </option>
            ))}
          </select>

          <span className="text-xs text-slate-400 tabular-nums shrink-0">
            {meta.totalData} rekam
          </span>
        </div>

        {/* ===================================================================
            3. SPLIT LAYOUT: TABEL KIRI & PANEL REKAM TERPILIH KANAN
           =================================================================== */}
        <div className="border-t border-slate-200/80 grid grid-cols-1 xl:grid-cols-[1fr_360px]">
          {/* KOLOM KIRI: TABEL DAFTAR PERMINTAAN */}
          <div className="border-b xl:border-b-0 xl:border-r border-slate-200/80 flex flex-col">
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse min-w-[680px]">
                <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <tr>
                    <th className="pl-6 pr-3 py-3.5">PERMINTAAN</th>
                    <th className="px-3 py-3.5">UNTUK / GUDANG</th>
                    <th className="px-3 py-3.5">TANGGAL</th>
                    <th className="px-3 py-3.5">PRIORITAS</th>
                    <th className="pl-3 pr-6 py-3.5">STATUS</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200/70 text-xs">
                  {daftar.loading ? (
                    <tr>
                      <td colSpan={5} className="py-12 px-6 text-center text-slate-400">
                        Memuat permintaan pengadaan…
                      </td>
                    </tr>
                  ) : requests.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-12 px-6 text-center text-slate-400"
                      >
                        {cari || statusFilter
                          ? 'Tidak ada permintaan pengadaan yang cocok dengan pencarian.'
                          : 'Belum ada permintaan pengadaan. Buat permintaan baru untuk mengajukan kebutuhan barang.'}
                      </td>
                    </tr>
                  ) : (
                    requests.map((req) => {
                      const isSelected = selectedRequest?.id === req.id;
                      const badge = STATUS_META[req.status];

                      return (
                        <tr
                          key={req.id}
                          onClick={() => setSelectedId(req.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedId(req.id);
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
                          {/* PERMINTAAN */}
                          <td className="pl-6 pr-3 py-4 align-middle whitespace-nowrap">
                            <p className="font-mono font-bold text-[#0f3d56]">
                              {req.nomor}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                              {req.jumlahItem} item
                            </p>
                          </td>

                          {/* UNTUK / GUDANG */}
                          <td className="px-3 py-4 align-middle whitespace-nowrap">
                            <p className="font-semibold text-[#0f3d56]">
                              {req.dibutuhkanUntuk || '—'}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {req.gudang}
                            </p>
                          </td>

                          {/* TANGGAL */}
                          <td className="px-3 py-4 align-middle text-[#0f3d56] tabular-nums whitespace-nowrap">
                            {tanggalLabel(req.dibuatPada)}
                          </td>

                          {/* PRIORITAS */}
                          <td className="px-3 py-4 align-middle text-[#0f3d56] font-medium whitespace-nowrap">
                            {req.prioritasLabel}
                          </td>

                          {/* STATUS */}
                          <td className="pl-3 pr-6 py-4 align-middle whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge.pillClass}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {meta.lastPage > 1 && (
              <div className="px-6 py-3 border-t border-slate-200/80 flex items-center justify-between text-xs text-slate-400">
                <span className="tabular-nums">
                  Halaman {meta.currentPage} dari {meta.lastPage}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={meta.currentPage <= 1}
                    aria-label="Halaman sebelumnya"
                    className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-[#0f3d56] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(meta.lastPage, p + 1))}
                    disabled={meta.currentPage >= meta.lastPage}
                    aria-label="Halaman berikutnya"
                    className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center text-[#0f3d56] hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* KOLOM KANAN: REKAM TERPILIH & RIWAYAT PERMINTAAN */}
          <aside className="bg-white p-5 flex flex-col justify-between text-xs">
            {selectedRequest && selectedStatusMeta ? (
              <div className="space-y-4">
                {/* Label REKAM TERPILIH & Nomor PR */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    REKAM TERPILIH
                  </p>
                  <h2 className="text-sm font-extrabold font-mono text-[#0f3d56] mt-1">
                    {selectedRequest.nomor}
                  </h2>
                  <div className="mt-1.5">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${selectedStatusMeta.pillClass}`}
                    >
                      {selectedStatusMeta.label}
                    </span>
                  </div>
                </div>

                {/* Daftar Item Permintaan */}
                <div className="space-y-2">
                  {selectedRequest.items.map((itm) => {
                    const sisa = Math.max(0, itm.diminta - itm.diterima);
                    return (
                      <div
                        key={itm.id}
                        className="rounded-xl border border-[#b8e6ef] bg-[#edf7fc]/65 px-3.5 py-3"
                      >
                        <p className="font-bold text-[#0f3d56]">
                          {itm.namaItem}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {itm.diminta} {itm.satuan}
                          {itm.kodeProduk && (
                            <span className="font-mono text-slate-400"> &middot; {itm.kodeProduk}</span>
                          )}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-1 tabular-nums">
                          Diminta {itm.diminta} &middot; Diterima {itm.diterima}{' '}
                          &middot; Dialokasikan {itm.dialokasikan} &middot; Sisa{' '}
                          {sisa} {itm.satuan}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Catatan Umum */}
                {selectedRequest.catatan && (
                  <p className="text-xs text-slate-500 break-words whitespace-pre-line">
                    {selectedRequest.catatan}
                  </p>
                )}

                {/* Metadata Key-Value */}
                <div className="divide-y divide-slate-100 border-t border-b border-slate-100 text-xs">
                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-400">Gudang</span>
                    <span className="font-bold text-[#0f3d56] text-right">
                      {selectedRequest.gudang}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-400">Dibutuhkan untuk</span>
                    <span className="font-semibold text-[#0f3d56] text-right">
                      {selectedRequest.dibutuhkanUntuk || '—'}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-400">Tanggal permintaan</span>
                    <span className="font-bold text-[#0f3d56] tabular-nums text-right">
                      {tanggalLabel(selectedRequest.dibuatPada)}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-400">Prioritas</span>
                    <span className="font-bold text-[#0f3d56] text-right">
                      {selectedRequest.prioritasLabel}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-400">Dibutuhkan pada</span>
                    <span className="font-semibold text-[#0f3d56] text-right tabular-nums">
                      {tanggalPolos(selectedRequest.dibutuhkanPada)}
                    </span>
                  </div>

                  {selectedRequest.pemasok && (
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-400">Usulan pemasok</span>
                      <span className="font-semibold text-[#0f3d56] text-right">
                        {selectedRequest.pemasok.nama}
                      </span>
                    </div>
                  )}

                  <div className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-slate-400">Pembuat</span>
                    <span className="font-semibold text-[#0f3d56] text-right">
                      {selectedRequest.pembuat.nama}
                    </span>
                  </div>

                  {selectedRequest.persetujuan && (
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-slate-400">Pusat Persetujuan</span>
                      <Link
                        href="/kotak-persetujuan"
                        className="font-semibold text-[#008ba6] hover:underline text-right"
                      >
                        <span className="font-mono">{selectedRequest.persetujuan.nomor}</span> &middot;{' '}
                        {selectedRequest.persetujuan.statusLabel}
                      </Link>
                    </div>
                  )}
                </div>

                {/* Panel Riwayat Permintaan */}
                <div className="rounded-xl border border-slate-200/90 bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-xs font-extrabold text-[#0f3d56]">
                      Riwayat Permintaan
                    </h3>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {riwayatUrut.length} aktivitas
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    {riwayatUrut.map((act, index) => {
                      const isLast = index === riwayatUrut.length - 1;
                      const m = RIWAYAT_META[act.tipe];

                      return (
                        <div key={act.id} className="flex items-start gap-2.5">
                          {/* Ikon Timeline + Garis Vertikal */}
                          <div className="flex flex-col items-center shrink-0">
                            <span className="w-6 h-6 rounded-full border border-slate-200 bg-slate-50 flex items-center justify-center text-[#008ba6]">
                              {m?.ikon ?? <FileText className="w-3 h-3" />}
                            </span>
                            {!isLast && (
                              <span className="w-px h-7 bg-slate-200 mt-1" />
                            )}
                          </div>

                          {/* Konten Aktivitas */}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#0f3d56] leading-snug">
                              {act.judul}
                            </p>
                            <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                              {formatDateTimeWib(act.waktu)}
                            </p>
                            <p className="text-[11px] font-bold text-[#0f3d56] mt-1">
                              {act.aktor}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {m?.deskripsi}
                            </p>

                            {act.catatan && (
                              <div className={`mt-2 rounded-lg border px-2.5 py-1.5 text-[11px] text-slate-600 ${m?.catatanClass ?? ''}`}>
                                <span className="text-slate-400">
                                  {act.tipe === 'jadi_po' || act.tipe === 'po_batal'
                                    ? 'Nomor PO: '
                                    : act.tipe === 'disetujui' || act.tipe === 'ditolak' || act.tipe === 'dikembalikan'
                                      ? 'Catatan keputusan: '
                                      : 'Catatan: '}
                                </span>
                                <span className="font-medium text-slate-700">
                                  {act.catatan}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Tombol Aksi sesuai status */}
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  {selectedRequest.bisaAjukan && !opsi.alurPersetujuanAktif && (
                    <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                      Belum ada alur persetujuan aktif untuk Permintaan Pengadaan. Minta admin menerbitkannya di
                      Alur Persetujuan sebelum mengajukan.
                    </p>
                  )}

                  {selectedRequest.bisaAjukan && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => konfirmasiAjukan(selectedRequest)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0077b6] hover:bg-[#00669e] active:bg-[#005787] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Ajukan untuk tinjauan</span>
                      </button>
                      {selectedRequest.bisaUbah && (
                        <button
                          type="button"
                          onClick={() => bukaUbah(selectedRequest)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Ubah</span>
                        </button>
                      )}
                      {selectedRequest.bisaHapus && (
                        <button
                          type="button"
                          onClick={() => konfirmasiHapus(selectedRequest)}
                          aria-label={`Hapus draf ${selectedRequest.nomor}`}
                          className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  )}

                  {selectedRequest.status === 'menunggu_tinjauan' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] text-slate-500 w-full">
                        Menunggu keputusan peninjau di Pusat Persetujuan.
                      </p>
                      {selectedRequest.bisaTarik && (
                        <button
                          type="button"
                          onClick={() => konfirmasiTarik(selectedRequest)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] cursor-pointer"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                          <span>Tarik pengajuan</span>
                        </button>
                      )}
                    </div>
                  )}

                  {selectedRequest.status === 'draft' && !selectedRequest.bisaUbah && (
                    <p className="text-[11px] text-slate-500">
                      Draf ini milik {selectedRequest.pembuat.nama}; hanya pembuatnya yang dapat mengubah atau
                      mengajukannya.
                    </p>
                  )}

                  {selectedRequest.pesanan && (
                    <p className="text-[11px] text-slate-500">
                      Pesanan pembelian:{' '}
                      <Link
                        href={`/pesanan-pembelian?nomor=${encodeURIComponent(selectedRequest.pesanan.nomor)}`}
                        className="font-mono font-bold text-[#008ba6] hover:underline"
                      >
                        {selectedRequest.pesanan.nomor}
                      </Link>{' '}
                      &middot; {selectedRequest.pesanan.statusLabel}
                    </p>
                  )}

                  {selectedRequest.status === 'disetujui' &&
                    (bisaBuatPo ? (
                      <Link
                        href={`/pesanan-pembelian?permintaan=${selectedRequest.id}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0077b6] hover:bg-[#00669e] active:bg-[#005787] text-white text-xs font-bold shadow-2xs transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Buat PO dari permintaan</span>
                      </Link>
                    ) : (
                      <p className="text-[11px] text-slate-400">
                        Permintaan disetujui. PO dibuat oleh Pengelola Pembelian dan Pengadaan.
                      </p>
                    ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-400">
                <FileText className="w-6 h-6 mx-auto mb-2 text-slate-300" />
                Pilih permintaan pada tabel untuk melihat detail.
              </div>
            )}
          </aside>
        </div>
      </div>

      {/* =====================================================================
          4. MODAL PERMINTAAN BARU / UBAH DRAF
         ===================================================================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-form-permintaan"
            className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden text-xs"
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  {editId ? 'UBAH DRAF PERMINTAAN' : 'PERMINTAAN PENGADAAN BARU'}
                </p>
                <h2 id="judul-form-permintaan" className="text-base font-extrabold text-[#0f3d56]">
                  Buat Permintaan Kebutuhan Klinik
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="Tutup formulir"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleCreateSubmit(e, false)}
              className="p-5 space-y-3.5 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pp-gudang" className="block font-bold text-[#0f3d56] mb-1">
                    Gudang Tujuan
                  </label>
                  <input
                    id="pp-gudang"
                    type="text"
                    required
                    maxLength={100}
                    list="pp-gudang-saran"
                    value={newGudang}
                    onChange={(e) => setNewGudang(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <datalist id="pp-gudang-saran">
                    {opsi.gudang.map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                  <Galat pesan={galat.gudang} />
                </div>

                <div>
                  <label htmlFor="pp-untuk" className="block font-bold text-[#0f3d56] mb-1">
                    Dibutuhkan Untuk (opsional)
                  </label>
                  <input
                    id="pp-untuk"
                    type="text"
                    maxLength={150}
                    value={newDibutuhkanUntuk}
                    onChange={(e) => setNewDibutuhkanUntuk(e.target.value)}
                    placeholder="Contoh: Supply Klinik"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <Galat pesan={galat.dibutuhkanUntuk} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="pp-prioritas" className="block font-bold text-[#0f3d56] mb-1">
                    Prioritas
                  </label>
                  <select
                    id="pp-prioritas"
                    value={newPrioritas}
                    onChange={(e) => setNewPrioritas(e.target.value as PrioritasPermintaan)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  >
                    {opsi.prioritas.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <Galat pesan={galat.prioritas} />
                </div>

                <div>
                  <label htmlFor="pp-tanggal" className="block font-bold text-[#0f3d56] mb-1">
                    Dibutuhkan Pada (opsional)
                  </label>
                  <input
                    id="pp-tanggal"
                    type="date"
                    min={hariIni()}
                    value={newDibutuhkanPada}
                    onChange={(e) => setNewDibutuhkanPada(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <Galat pesan={galat.dibutuhkanPada} />
                </div>

                <div>
                  <label htmlFor="pp-pemasok" className="block font-bold text-[#0f3d56] mb-1">
                    Usulan Pemasok (opsional)
                  </label>
                  <select
                    id="pp-pemasok"
                    value={newPemasokId}
                    onChange={(e) => setNewPemasokId(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  >
                    <option value="">Belum ditentukan</option>
                    {opsi.pemasok.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nama}
                      </option>
                    ))}
                  </select>
                  <Galat pesan={galat.pemasokId} />
                </div>
              </div>

              {/* Daftar item */}
              <fieldset className="space-y-2">
                <legend className="font-bold text-[#0f3d56] mb-1">Item yang dibutuhkan</legend>
                {baris.map((b, i) => (
                  <div key={b.kunci} className="rounded-lg border border-slate-200 p-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-[1.5fr_0.8fr_0.7fr_auto] gap-3 items-start">
                      <div>
                        <label htmlFor={`pp-produk-${b.kunci}`} className="block font-bold text-[#0f3d56] mb-1">
                          Nama Obat / Item
                        </label>
                        <PilihProduk
                          id={`pp-produk-${b.kunci}`}
                          nilai={b.teks}
                          onKetik={(teks) => ubahBaris(b.kunci, { teks, produkId: '', satuan: '', satuanOpsi: [] })}
                          onPilih={(p) =>
                            ubahBaris(b.kunci, {
                              teks: p.nama,
                              produkId: p.id,
                              satuanOpsi: p.satuan,
                              satuan: p.satuan[0] ?? '',
                            })
                          }
                        />
                        <Galat pesan={galat[`items.${i}.produkId`]} />
                      </div>

                      <div>
                        <label htmlFor={`pp-satuan-${b.kunci}`} className="block font-bold text-[#0f3d56] mb-1">
                          Satuan
                        </label>
                        {b.satuanOpsi.length > 0 ? (
                          <select
                            id={`pp-satuan-${b.kunci}`}
                            required
                            value={b.satuan}
                            onChange={(e) => ubahBaris(b.kunci, { satuan: e.target.value })}
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                          >
                            {b.satuanOpsi.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            id={`pp-satuan-${b.kunci}`}
                            type="text"
                            required
                            maxLength={30}
                            value={b.satuan}
                            disabled={!b.produkId}
                            placeholder={b.produkId ? 'Satuan' : 'Pilih produk dulu'}
                            onChange={(e) => ubahBaris(b.kunci, { satuan: e.target.value })}
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8] disabled:bg-slate-50 disabled:text-slate-400"
                          />
                        )}
                        <Galat pesan={galat[`items.${i}.satuan`]} />
                      </div>

                      <div>
                        <label htmlFor={`pp-jumlah-${b.kunci}`} className="block font-bold text-[#0f3d56] mb-1">
                          Jumlah
                        </label>
                        <input
                          id={`pp-jumlah-${b.kunci}`}
                          type="number"
                          min={1}
                          required
                          value={b.jumlah}
                          onChange={(e) => ubahBaris(b.kunci, { jumlah: Number(e.target.value) || 1 })}
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs tabular-nums text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                        />
                        <Galat pesan={galat[`items.${i}.jumlah`]} />
                      </div>

                      <button
                        type="button"
                        onClick={() => setBaris((prev) => prev.filter((x) => x.kunci !== b.kunci))}
                        disabled={baris.length === 1}
                        aria-label={`Hapus item ${i + 1}`}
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
                  disabled={baris.length >= 50}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-[#b8e6ef] text-[#008ba6] font-bold hover:bg-[#edf7fc] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah item</span>
                </button>
              </fieldset>

              <div>
                <label htmlFor="pp-catatan" className="block font-bold text-[#0f3d56] mb-1">
                  Catatan (opsional)
                </label>
                <textarea
                  id="pp-catatan"
                  rows={2}
                  maxLength={1000}
                  value={newCatatan}
                  onChange={(e) => setNewCatatan(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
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
                      void handleCreateSubmit(e, true);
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

      {konfirmasi && (
        <DialogKonfirmasi k={konfirmasi} onTutup={() => setKonfirmasi(null)} onGalat={(p) => beriTahu(p, true)} />
      )}
    </div>
  );
}
