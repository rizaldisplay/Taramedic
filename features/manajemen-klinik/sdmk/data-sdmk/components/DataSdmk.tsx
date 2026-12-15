'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Eye,
  FlaskConical,
  Pencil,
  Plus,
  RefreshCw,
  ScanSearch,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { useAppDispatch } from '@/store/hooks';
import { openWizardCreate, openWizardEdit } from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import WizardSdmk from './wizard/WizardSdmk';
import { kelasMemuatUlang, useDebouncedValue } from '@/features/data-master/farmasi/components/useServerList';
import { DialogKonfirmasi, type Konfirmasi } from '@/features/manajemen-klinik/organisasi/shared/ui';
import type { RosterSdmkResponse, SdmkRosterApi, SdmkStats, StatusSdmk } from '@/types/domain/sdmk';
import {
  eksporRosterSdmk,
  fetchKandidatDataUji,
  fetchNikSdmk,
  fetchRosterSdmk,
  fetchStatsSdmk,
  hapusSdmkTidakAktif,
  periksaBerkasSdmk,
  pesanError,
  tandaiDataUji,
  unduhBlob,
  type FilterRoster,
} from '../services/dataSdmkApi';

export type SdmkGenderKey = 'laki_laki' | 'perempuan' | 'belum_diketahui';
export type SdmkStatusKey = 'aktif' | 'tidak_aktif';
export type SipVerificationStatusKey =
  | 'Valid'
  | 'Menunggu verifikasi'
  | 'Segera berakhir'
  | 'Kedaluwarsa';

export interface SdmkRosterItem {
  id: string;
  kodeSdmk: string;
  nama: string;
  nik: string;
  nomorIhs?: string;
  nomorStr?: string;
  jenisKelamin: SdmkGenderKey;
  profesi: string;
  kompetensi: string;
  statusSip: SipVerificationStatusKey;
  jumlahSip: number;
  unitPoli: string;
  fasilitas: string;
  status: SdmkStatusKey;
  isSynced: boolean;
  isTestData?: boolean;
  hasPendingFile?: boolean;
  /** Status SDMK apa adanya dari backend (Aktif, Tidak Aktif, Cuti, Berakhir Kontrak). */
  statusLabel?: StatusSdmk;
  /** false = SDMK draf dari pendaftaran ringkas; identitas lengkap belum diisi. */
  identitasLengkap?: boolean;
}


function getInitials(fullName: string): string {
  const cleaned = fullName
    .replace(/^(drg\.|dr\.|apt\.|ns\.|bdn\.)\s+/i, '')
    .split(',')[0]
    .trim();

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'SD';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}


const PETA_JK = { 'Laki-laki': 'laki_laki', Perempuan: 'perempuan' } as const;

/** Bentuk API (SdmkListResource) -> bentuk baris roster yang dipakai tampilan. */
function keRoster(r: SdmkRosterApi): SdmkRosterItem {
  return {
    id: String(r.id),
    kodeSdmk: r.sdmkId,
    nama: r.namaLengkap,
    nik: r.nikSamar,
    nomorIhs: r.nomorIhs ?? undefined,
    nomorStr: r.nomorStr ?? undefined,
    jenisKelamin: r.jenisKelamin ? PETA_JK[r.jenisKelamin] : 'belum_diketahui',
    profesi: r.profesiLabel || '—',
    kompetensi: r.kompetensiLabel ?? '—',
    statusSip: r.statusSip ?? 'Menunggu verifikasi',
    jumlahSip: r.jumlahSip,
    unitPoli: r.unitPoli ?? '',
    fasilitas: r.tempatPraktikUtama ?? '',
    status: r.status === 'Aktif' ? 'aktif' : 'tidak_aktif',
    statusLabel: r.status,
    isSynced: r.statusIhs === 'terhubung',
    isTestData: r.isTestData,
    identitasLengkap: r.identitasLengkap,
  };
}

const STATS_KOSONG: SdmkStats = {
  total: 0, lakiLaki: 0, perempuan: 0, belumDiketahui: 0, dataBelumLengkap: 0, dataUji: 0,
  aktif: 0, tidakAktif: 0, izinSegeraBerakhir: 0, izinKadaluwarsa: 0, belumTersinkron: 0,
};

/** Nomor halaman yang ditampilkan: maksimal 5 di sekitar halaman aktif. */
function halamanTampil(aktif: number, total: number): number[] {
  const mulai = Math.max(1, Math.min(aktif - 2, total - 4));
  return Array.from({ length: Math.min(5, total) }, (_, i) => mulai + i);
}

const daftarNama = (list: { nama: string }[]) =>
  list.slice(0, 3).map((x) => x.nama).join(', ') + (list.length > 3 ? `, dan ${list.length - 3} lainnya` : '');

export default function DaftarSdmkKlinik({
  createOpen,
  onCreateOpenChange,
  onIzinChange,
}: {
  /** Modal Tambah SDMK dikendalikan halaman (tombol "Tambah SDMK" di header). */
  createOpen?: boolean;
  onCreateOpenChange?: (open: boolean) => void;
  /** Dipanggil setelah daftar dimuat: apakah akun boleh menambah/mengubah SDMK. */
  onIzinChange?: (bisaKelola: boolean) => void;
}) {
  // Filter & Pencarian (diproses di server)
  const [searchQuery, setSearchQuery] = useState('');
  const cari = useDebouncedValue(searchQuery.trim(), 350);
  const [profesiFilter, setProfesiFilter] = useState('ALL');
  const [kompetensiFilter, setKompetensiFilter] = useState('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | StatusSdmk>('ALL');
  const [sipFilter, setSipFilter] = useState<'ALL' | SipVerificationStatusKey>(
    'ALL',
  );

  // Pagination & Seleksi Baris
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Dropdown Aksi Lainnya & Feedback Banner
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<{ pesan: string; galat: boolean } | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [proses, setProses] = useState(false);

  // Modal Detail, Edit, dan Tambah SDMK
  const [viewingSdmk, setViewingSdmk] = useState<SdmkRosterItem | null>(null);
  const [nikLengkap, setNikLengkap] = useState<{ id: string; nik: string } | null>(null);
  // Tambah/lengkapi SDMK memakai wizard 7 tahap (state di sdmkSlice).
  const dispatch = useAppDispatch();
  const bukaWizardTambah = () => dispatch(openWizardCreate());
  const bukaWizardUbah = (id: string) => dispatch(openWizardEdit(Number(id)));
  useEffect(() => {
    if (!createOpen) return;
    dispatch(openWizardCreate());
    onCreateOpenChange?.(false);
  }, [createOpen, dispatch, onCreateOpenChange]);


  // ── Data dari server ──
  const [versi, setVersi] = useState(0);
  const muatUlang = () => setVersi((v) => v + 1);
  const filter = useMemo<FilterRoster>(
    () => ({
      search: cari,
      profesi: profesiFilter === 'ALL' ? '' : profesiFilter,
      kompetensi: kompetensiFilter === 'ALL' ? '' : kompetensiFilter,
      poliId: unitFilter === 'ALL' ? '' : unitFilter,
      status: statusFilter === 'ALL' ? '' : statusFilter,
      statusSip: sipFilter === 'ALL' ? '' : sipFilter,
      page: currentPage,
      perPage: pageSize,
    }),
    [cari, profesiFilter, kompetensiFilter, unitFilter, statusFilter, sipFilter, currentPage, pageSize],
  );
  const kunci = `${JSON.stringify(filter)}#${versi}`;
  const [hasil, setHasil] = useState<{ kunci: string; galat?: string } | null>(null);
  const [data, setData] = useState<RosterSdmkResponse | null>(null);
  const [stats, setStats] = useState<SdmkStats | null>(null);

  useEffect(() => {
    let batal = false;
    fetchRosterSdmk(filter)
      .then((d) => {
        if (batal) return;
        setData(d);
        setHasil({ kunci });
        onIzinChange?.(d.bisaKelola);
        // Halaman kosong setelah hapus/filter: mundur ke halaman terakhir yang berisi.
        if (d.meta.total > 0 && d.meta.currentPage > d.meta.lastPage) setCurrentPage(d.meta.lastPage);
      })
      .catch((e) => !batal && setHasil({ kunci, galat: pesanError(e, 'Gagal memuat data SDMK.') }));
    return () => {
      batal = true;
    };
    // onIzinChange sengaja tidak jadi dependensi (callback dari halaman).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, kunci]);

  useEffect(() => {
    let batal = false;
    fetchStatsSdmk()
      .then((s) => !batal && setStats(s))
      .catch(() => undefined); // angka ringkasan bersifat pelengkap
    return () => {
      batal = true;
    };
  }, [versi]);

  const memuat = hasil?.kunci !== kunci;
  const galatMuat = !memuat ? hasil?.galat : undefined;
  const roster = useMemo(() => (data?.data ?? []).map(keRoster), [data]);
  const opsi = data?.opsi;
  const bisaKelola = data?.bisaKelola ?? false;
  const bisaHapusPermanen = data?.bisaHapusPermanen ?? false;
  const kpiStats = {
    ...(stats ?? STATS_KOSONG),
    segeraBerakhir: stats?.izinSegeraBerakhir ?? 0,
    kedaluwarsa: stats?.izinKadaluwarsa ?? 0,
  };

  // Pagination (server)
  const meta = data?.meta ?? { currentPage: 1, lastPage: 1, perPage: pageSize, total: 0 };
  const paginatedRoster = roster;
  const totalFiltered = meta.total;
  const totalPages = Math.max(1, meta.lastPage);
  const safePage = Math.min(currentPage, totalPages);
  const startNumber = totalFiltered === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endNumber = Math.min(safePage * pageSize, totalFiltered);

  const isAllCurrentPageSelected =
    paginatedRoster.length > 0 &&
    paginatedRoster.every((item) => selectedIds.includes(item.id));

  const hasSelection = selectedIds.length > 0;
  const bisaTandai = hasSelection && bisaKelola && !proses;
  // Target hapus permanen: SDMK terpilih, atau SDMK tidak aktif di halaman ini bila tidak ada pilihan.
  const targetHapus = hasSelection
    ? selectedIds
    : paginatedRoster.filter((r) => r.status === 'tidak_aktif').map((r) => r.id);
  const inactiveCount = bisaHapusPermanen ? targetHapus.length : 0;
  // Pemeriksaan berkas: SDMK terpilih, atau seluruh baris di halaman ini.
  const targetBerkas = hasSelection ? selectedIds : paginatedRoster.map((r) => r.id);

  const showTransientNotice = (msg: string, galat = false) => {
    setActionFeedback({ pesan: msg, galat });
    setTimeout(() => setActionFeedback((f) => (f?.pesan === msg ? null : f)), galat ? 7000 : 4500);
  };
  const keIds = (ids: string[]) => ids.map(Number).slice(0, 100);

  /** Jalankan aksi server dengan penanda proses dan pesan galat. */
  const jalankan = async (aksi: () => Promise<void>, galat: string) => {
    if (proses) return;
    setProses(true);
    try {
      await aksi();
    } catch (e) {
      showTransientNotice(pesanError(e, galat), true);
    } finally {
      setProses(false);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setProfesiFilter('ALL');
    setKompetensiFilter('ALL');
    setUnitFilter('ALL');
    setStatusFilter('ALL');
    setSipFilter('ALL');
    setCurrentPage(1);
  };

  const handleToggleSelectAllPage = () => {
    const pageIds = paginatedRoster.map((item) => item.id);
    if (isAllCurrentPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleToggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  // Aksi Batch / Utilitas Roster
  const handleScanTestData = () =>
    jalankan(async () => {
      const kandidat = await fetchKandidatDataUji();
      setSelectedIds(kandidat.map((k) => String(k.id)));
      showTransientNotice(
        kandidat.length > 0
          ? `Pemindaian selesai: ${kandidat.length} kandidat data uji dipilih (NIK diawali 9999 atau nama memuat kata uji). Periksa lalu klik Tandai Data Uji.`
          : 'Pemindaian selesai: tidak ditemukan pola data uji.',
      );
    }, 'Gagal memindai data uji.');

  const handleMarkTestData = (mark: boolean) => {
    if (!hasSelection) return;
    void jalankan(async () => {
      const n = await tandaiDataUji(keIds(selectedIds), mark);
      setSelectedIds([]);
      muatUlang();
      showTransientNotice(
        mark ? `${n} SDMK ditandai sebagai data uji.` : `Penanda data uji dihapus dari ${n} SDMK.`,
      );
    }, 'Gagal mengubah penanda data uji.');
  };

  const handleDeleteInactivePermanent = () => {
    if (inactiveCount === 0) return;
    const ids = keIds(targetHapus);
    setKonfirmasi({
      judul: 'Hapus permanen SDMK tidak aktif?',
      isi: (
        <>
          <p>
            {ids.length} SDMK {hasSelection ? 'terpilih' : 'tidak aktif di halaman ini'} akan diperiksa. Yang
            dihapus hanya SDMK berstatus <strong>Tidak Aktif</strong> yang tidak terhubung Master Dokter dan tidak
            punya riwayat penempatan unit, beserta foto dan dokumennya.
          </p>
          <p>SDMK lain dilewati dan dilaporkan. Tindakan ini tidak bisa dibatalkan dan dicatat di audit log.</p>
        </>
      ),
      label: 'Hapus permanen',
      bahaya: true,
      jalankan: async () => {
        const h = await hapusSdmkTidakAktif(ids);
        setSelectedIds([]);
        muatUlang();
        showTransientNotice(
          `${h.dihapus} SDMK dihapus permanen.` +
            (h.dilewati.length
              ? ` ${h.dilewati.length} dilewati: ${h.dilewati.slice(0, 2).map((d) => `${d.nama} (${d.alasan.toLowerCase()})`).join('; ')}${h.dilewati.length > 2 ? '; …' : ''}.`
              : ''),
          h.dihapus === 0,
        );
      },
    });
  };

  const handleRetryPendingFiles = () => {
    if (targetBerkas.length === 0) return;
    void jalankan(async () => {
      const h = await periksaBerkasSdmk(keIds(targetBerkas));
      showTransientNotice(
        h.hilang.length === 0
          ? `Pemeriksaan berkas selesai: ${h.diperiksa} SDMK diperiksa, semua berkas tersedia.`
          : `${h.hilang.length} SDMK punya berkas yang hilang dari penyimpanan: ${daftarNama(h.hilang)}. Unggah ulang dokumennya.`,
        h.hilang.length > 0,
      );
    }, 'Gagal memeriksa berkas.');
  };

  const handleExportCsv = () => {
    setIsMoreMenuOpen(false);
    void jalankan(async () => {
      const blob = await eksporRosterSdmk(filter);
      unduhBlob(`roster-sdmk-${new Date().toISOString().slice(0, 10)}.csv`, blob);
      showTransientNotice('Roster SDMK diekspor (berisi NIK; simpan berkasnya dengan aman).');
    }, 'Gagal mengekspor roster.');
  };

  const handleViewSdmk = (item: SdmkRosterItem) => {
    setViewingSdmk(item);
    setNikLengkap(null);
    if (!bisaKelola) return;
    fetchNikSdmk(Number(item.id))
      .then((nik) => setNikLengkap({ id: item.id, nik }))
      .catch(() => undefined); // tetap tampilkan NIK tersamar
  };


  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          1. GRID 6 KARTU RINGKASAN KPI SDMK (2 BARIS × 3 KOLOM)
         ===================================================================== */}
      <section
        aria-label="Ringkasan Statistik SDMK"
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5"
      >
        {/* Kartu 1: Total SDMK */}
        <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between min-h-[138px]">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-bold text-[#0f3d56]">
              Total SDMK
            </h2>
            <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-100 text-[#008ba6] flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-2">
            <p className="text-2xl sm:text-[26px] font-extrabold text-[#0f3d56] leading-tight tabular-nums">
              {kpiStats.total}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Seluruh tenaga terdaftar
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="text-slate-400">♂</span>
              <span>Laki-laki</span>
              <strong className="font-bold text-[#0f3d56] tabular-nums">
                {kpiStats.lakiLaki}
              </strong>
            </span>

            <span className="inline-flex items-center gap-1">
              <span className="text-slate-400">♀</span>
              <span>Perempuan</span>
              <strong className="font-bold text-[#0f3d56] tabular-nums">
                {kpiStats.perempuan}
              </strong>
            </span>

            <span className="inline-flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-full border border-slate-300 text-[9px] inline-flex items-center justify-center text-slate-400">
                ?
              </span>
              <span>Belum diketahui</span>
              <strong className="font-bold text-[#0f3d56] tabular-nums">
                {kpiStats.belumDiketahui}
              </strong>
            </span>
          </div>
        </div>

        {/* Kartu 2: SDMK Aktif */}
        <div className="relative overflow-hidden bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between min-h-[138px]">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-bold text-[#0f3d56]">
              SDMK Aktif
            </h2>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-2">
            <p className="text-2xl sm:text-[26px] font-extrabold text-[#0f3d56] leading-tight tabular-nums">
              {kpiStats.aktif}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Tenaga berstatus aktif
            </p>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-7 -right-7 w-24 h-24 rounded-full bg-emerald-50/60"
          />
        </div>

        {/* Kartu 3: SDMK Tidak Aktif */}
        <div className="relative overflow-hidden bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between min-h-[138px]">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-bold text-[#0f3d56]">
              SDMK Tidak Aktif
            </h2>
            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200/70 text-slate-500 flex items-center justify-center shrink-0">
              <UserX className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-2">
            <p className="text-2xl sm:text-[26px] font-extrabold text-[#0f3d56] leading-tight tabular-nums">
              {kpiStats.tidakAktif}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Tenaga berstatus tidak aktif
            </p>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-7 -right-7 w-24 h-24 rounded-full bg-slate-100/80"
          />
        </div>

        {/* Kartu 4: Izin segera berakhir */}
        <div className="relative overflow-hidden bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between min-h-[138px]">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-bold text-[#0f3d56]">
              Izin segera berakhir
            </h2>
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-2">
            <p className="text-2xl sm:text-[26px] font-extrabold text-[#0f3d56] leading-tight tabular-nums">
              {kpiStats.segeraBerakhir}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Izin mendekati tanggal akhir
            </p>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-7 -right-7 w-24 h-24 rounded-full bg-slate-100/75"
          />
        </div>

        {/* Kartu 5: Izin kedaluwarsa */}
        <div className="relative overflow-hidden bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between min-h-[138px]">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-bold text-[#0f3d56]">
              Izin kedaluwarsa
            </h2>
            <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-100 text-rose-500 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-2">
            <p className="text-2xl sm:text-[26px] font-extrabold text-[#0f3d56] leading-tight tabular-nums">
              {kpiStats.kedaluwarsa}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Izin melewati tanggal akhir
            </p>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-7 -right-7 w-24 h-24 rounded-full bg-slate-100/75"
          />
        </div>

        {/* Kartu 6: Belum tersinkron */}
        <div className="relative overflow-hidden bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 flex flex-col justify-between min-h-[138px]">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-xs sm:text-[13px] font-bold text-[#0f3d56]">
              Belum tersinkron
            </h2>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
              <RefreshCw className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-2">
            <p className="text-2xl sm:text-[26px] font-extrabold text-[#0f3d56] leading-tight tabular-nums">
              {kpiStats.belumTersinkron}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Menunggu sinkronisasi
            </p>
          </div>

          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-7 -right-7 w-24 h-24 rounded-full bg-emerald-50/60"
          />
        </div>
      </section>

      {/* =====================================================================
          2. KARTU UTAMA: ROSTER KLINIK — DAFTAR SDMK
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Header Kartu */}
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold text-slate-400">
              Roster Klinik
            </p>
            <h1 className="text-base sm:text-lg font-extrabold text-[#0f3d56] leading-snug">
              Daftar SDMK
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Identitas, registrasi, penempatan, dan status tenaga fasilitas.
            </p>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="text-right">
              <p className="text-xs font-extrabold text-[#0f3d56] tabular-nums">
                {kpiStats.total}
              </p>
              <p className="text-[11px] text-slate-400">SDMK Terdaftar</p>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
              >
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                <span>Aksi Lainnya</span>
              </button>

              {isMoreMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white border border-slate-200 shadow-lg py-1.5 z-30 text-xs">
                  <button
                    type="button"
                    disabled={!bisaKelola}
                    onClick={() => {
                      setIsMoreMenuOpen(false);
                      bukaWizardTambah();
                    }}
                    className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2 font-semibold text-[#0f3d56] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#008ba6]" />
                    <span>Tambah SDMK Baru</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={!bisaKelola || proses}
                    className="w-full px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2 font-semibold text-slate-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>Ekspor Roster CSV</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bar Pencarian + Reset Filter */}
        <div className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[260px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari Nama, NIK, STR, SIP, atau Nomor IHS..."
              className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-slate-500" />
            <span>Reset Filter</span>
          </button>
        </div>

        {/* Bar 5 Dropdown Filter */}
        <div className="px-5 pb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {/* Profesi */}
          <div>
            <label
              htmlFor="filter-sdmk-profesi"
              className="block font-bold text-slate-500 mb-1.5"
            >
              Profesi
            </label>
            <div className="relative">
              <select
                id="filter-sdmk-profesi"
                value={profesiFilter}
                onChange={(e) => {
                  setProfesiFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="ALL">Semua Profesi</option>
                {(opsi?.profesi ?? []).map((prof) => (
                  <option key={prof.value} value={prof.value}>
                    {prof.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Kompetensi */}
          <div>
            <label
              htmlFor="filter-sdmk-kompetensi"
              className="block font-bold text-slate-500 mb-1.5"
            >
              Kompetensi
            </label>
            <div className="relative">
              <select
                id="filter-sdmk-kompetensi"
                value={kompetensiFilter}
                onChange={(e) => {
                  setKompetensiFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="ALL">Semua Kompetensi</option>
                {(opsi?.kompetensi ?? []).map((komp) => (
                  <option key={komp.value} value={komp.value}>
                    {komp.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Unit */}
          <div>
            <label
              htmlFor="filter-sdmk-unit"
              className="block font-bold text-slate-500 mb-1.5"
            >
              Unit
            </label>
            <div className="relative">
              <select
                id="filter-sdmk-unit"
                value={unitFilter}
                onChange={(e) => {
                  setUnitFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="ALL">Semua Unit</option>
                {(opsi?.unit ?? []).map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Status */}
          <div>
            <label
              htmlFor="filter-sdmk-status"
              className="block font-bold text-slate-500 mb-1.5"
            >
              Status
            </label>
            <div className="relative">
              <select
                id="filter-sdmk-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'ALL' | StatusSdmk);
                  setCurrentPage(1);
                }}
                className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="ALL">Semua Status</option>
                {(opsi?.status ?? []).map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Status SIP */}
          <div>
            <label
              htmlFor="filter-sdmk-sip"
              className="block font-bold text-slate-500 mb-1.5"
            >
              Status SIP
            </label>
            <div className="relative">
              <select
                id="filter-sdmk-sip"
                value={sipFilter}
                onChange={(e) => {
                  setSipFilter(
                    e.target.value as 'ALL' | SipVerificationStatusKey,
                  );
                  setCurrentPage(1);
                }}
                className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="ALL">Semua SIP</option>
                <option value="Valid">Valid</option>
                <option value="Menunggu verifikasi">Menunggu verifikasi</option>
                <option value="Segera berakhir">Segera berakhir</option>
                <option value="Kedaluwarsa">Kedaluwarsa</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Bar Pilihan & Tombol Aksi Massal / Utilitas */}
        <div className="px-5 py-3.5 border-t border-slate-200/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0f3d56]">
              <ShieldCheck className="w-4 h-4 text-[#008ba6]" />
              <span>{selectedIds.length} SDMK dipilih</span>
            </div>

            {actionFeedback && (
              <span
                role={actionFeedback.galat ? 'alert' : 'status'}
                className={
                  actionFeedback.galat
                    ? 'text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200/80 px-2.5 py-0.5 rounded-full'
                    : 'text-[11px] font-semibold text-[#008ba6] bg-[#f0f9fb] border border-cyan-200/80 px-2.5 py-0.5 rounded-full'
                }
              >
                {actionFeedback.pesan}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleDeleteInactivePermanent}
              disabled={inactiveCount === 0 || proses}
              title={bisaHapusPermanen ? undefined : 'Hanya Superadmin yang dapat menghapus permanen SDMK.'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border font-bold transition-colors ${
                inactiveCount > 0
                  ? 'border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 cursor-pointer'
                  : 'border-rose-100 bg-rose-50/30 text-rose-300 cursor-not-allowed'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Permanen SDMK Tidak Aktif</span>
            </button>

            <button
              type="button"
              onClick={handleScanTestData}
              disabled={!bisaKelola || proses}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ScanSearch className="w-3.5 h-3.5 text-slate-600" />
              <span>Pindai Data Uji</span>
            </button>

            <button
              type="button"
              onClick={() => handleMarkTestData(true)}
              disabled={!bisaTandai}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border font-bold transition-colors ${
                bisaTandai
                  ? 'border-slate-200 bg-white hover:bg-slate-50 text-[#0f3d56] cursor-pointer'
                  : 'border-slate-100 bg-slate-50/40 text-slate-300 cursor-not-allowed'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Tandai Data Uji</span>
            </button>

            <button
              type="button"
              onClick={() => handleMarkTestData(false)}
              disabled={!bisaTandai}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border font-bold transition-colors ${
                bisaTandai
                  ? 'border-slate-200 bg-white hover:bg-slate-50 text-[#0f3d56] cursor-pointer'
                  : 'border-slate-100 bg-slate-50/40 text-slate-300 cursor-not-allowed'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Penanda Data Uji</span>
            </button>

            <button
              type="button"
              onClick={handleRetryPendingFiles}
              disabled={!bisaKelola || proses || targetBerkas.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ScanSearch className="w-3.5 h-3.5 text-slate-600" />
              <span>Coba Ulang File Tertunda</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              disabled={!hasSelection}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border font-bold transition-colors ${
                hasSelection
                  ? 'border-slate-200 bg-white hover:bg-slate-50 text-[#0f3d56] cursor-pointer'
                  : 'border-slate-100 bg-slate-50/40 text-slate-300 cursor-not-allowed'
              }`}
            >
              <X className="w-3.5 h-3.5" />
              <span>Batalkan Pilihan</span>
            </button>
          </div>
        </div>

        {/* Tabel Daftar SDMK */}
        <div className="overflow-x-auto border-t border-slate-200/80">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-500">
              <tr>
                <th className="pl-5 pr-2 py-3.5 w-10">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua SDMK di halaman ini"
                    checked={isAllCurrentPageSelected}
                    onChange={handleToggleSelectAllPage}
                    className="w-4 h-4 rounded border-slate-300 text-[#009bb8] focus:ring-[#009bb8]/25 cursor-pointer"
                  />
                </th>
                <th className="px-3 py-3.5">SDMK</th>
                <th className="px-4 py-3.5">Profesi / Kompetensi</th>
                <th className="px-4 py-3.5">STR / SIP</th>
                <th className="px-4 py-3.5">Unit / Poli</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>

            <tbody
              aria-busy={memuat}
              className={`divide-y divide-slate-200/70 text-xs${kelasMemuatUlang(memuat && data !== null)}`}
            >
              {galatMuat ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-rose-600">
                    {galatMuat}{' '}
                    <button type="button" onClick={muatUlang} className="font-bold underline cursor-pointer">
                      Coba lagi
                    </button>
                  </td>
                </tr>
              ) : data === null ? (
                <tr>
                  <td colSpan={7} className="py-12 px-5 text-center text-slate-400">
                    Memuat data SDMK…
                  </td>
                </tr>
              ) : paginatedRoster.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 px-5 text-center text-slate-400"
                  >
                    Tidak ada data SDMK yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                paginatedRoster.map((item) => {
                  const isChecked = selectedIds.includes(item.id);
                  const initials = getInitials(item.nama);

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isChecked ? 'bg-[#f0f9fb]/50' : 'hover:bg-slate-50/70'
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="pl-5 pr-2 py-4 align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${item.nama}`}
                          checked={isChecked}
                          onChange={() => handleToggleRow(item.id)}
                          className="w-4 h-4 rounded border-slate-300 text-[#009bb8] focus:ring-[#009bb8]/25 cursor-pointer"
                        />
                      </td>

                      {/* SDMK (Avatar Inisial + Nama + Kode · NIK) */}
                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#eef8f7] border border-teal-200/70 text-[#0f3d56] text-xs font-extrabold flex items-center justify-center shrink-0">
                            {initials}
                          </div>

                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-bold text-[#0f3d56]">
                                {item.nama}
                              </p>
                              {item.isTestData && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700">
                                  Data Uji
                                </span>
                              )}
                              {item.identitasLengkap === false && (
                                <span
                                  title="Identitas (tanggal lahir, alamat, kontak) belum diisi; belum bisa sinkron SATUSEHAT."
                                  className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-[10px] font-bold text-sky-700"
                                >
                                  Belum lengkap
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                              {item.kodeSdmk} · NIK {item.nik}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Profesi / Kompetensi */}
                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        <p className="font-bold text-[#0f3d56]">
                          {item.profesi}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {item.kompetensi}
                        </p>
                      </td>

                      {/* STR / SIP */}
                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        {item.statusSip === 'Valid' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Valid</span>
                          </span>
                        ) : item.statusSip === 'Menunggu verifikasi' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-semibold text-sky-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                            <span>Menunggu verifikasi</span>
                          </span>
                        ) : item.statusSip === 'Segera berakhir' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span>Segera berakhir</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200/80 text-[11px] font-semibold text-rose-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            <span>Kedaluwarsa</span>
                          </span>
                        )}

                        <p className="text-[11px] text-slate-400 mt-1">
                          {item.jumlahSip} SIP tercatat
                        </p>
                      </td>

                      {/* Unit / Poli */}
                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        <p className={item.unitPoli ? 'font-bold text-[#0f3d56]' : 'font-semibold text-slate-400'}>
                          {item.unitPoli || 'Belum ditempatkan'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {item.fasilitas || '—'}
                        </p>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-4 align-middle whitespace-nowrap">
                        {item.status === 'aktif' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Aktif</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            <span>{item.statusLabel ?? 'Tidak Aktif'}</span>
                          </span>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="px-5 py-4 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleViewSdmk(item)}
                            aria-label={`Lihat detail ${item.nama}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#008ba6] hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {bisaKelola && (
                          <button
                            type="button"
                            onClick={() => bukaWizardUbah(item.id)}
                            aria-label={`Edit ${item.nama}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#008ba6] hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="px-5 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-3">
            <span>
              <strong className="font-semibold text-slate-700">
                {startNumber}–{endNumber}
              </strong>{' '}
              dari{' '}
              <strong className="font-semibold text-slate-700">
                {totalFiltered}
              </strong>{' '}
              SDMK
            </span>

            <div className="flex items-center gap-2">
              <label htmlFor="per-halaman-sdmk">Per Halaman</label>
              <div className="relative">
                <select
                  id="per-halaman-sdmk"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              disabled={safePage <= 1}
              aria-label="Halaman pertama"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              aria-label="Halaman sebelumnya"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {halamanTampil(safePage, totalPages).map(
              (page) => {
                const isCurrent = page === safePage;
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`w-8 h-8 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#e6f6f9] border-[#009bb8] text-[#008ba6]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {page}
                  </button>
                );
              },
            )}

            <button
              type="button"
              onClick={() =>
                setCurrentPage((p) => Math.min(totalPages, p + 1))
              }
              disabled={safePage >= totalPages}
              aria-label="Halaman berikutnya"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setCurrentPage(totalPages)}
              disabled={safePage >= totalPages}
              aria-label="Halaman terakhir"
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. CATATAN KAKI INTEGRASI LOKAL
         ===================================================================== */}
      <footer className="px-1 flex items-center gap-2 text-xs text-slate-400">
        <Users className="w-3.5 h-3.5 shrink-0" />
        <span>
          Integrasi SATUSEHAT, BPJS, dan FHIR belum dikonfigurasi. Data roster
          ini tetap menjadi catatan lokal.
        </span>
      </footer>

      {/* =====================================================================
          4. MODAL DETAIL SDMK
         ===================================================================== */}
      {viewingSdmk && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  {viewingSdmk.kodeSdmk}
                  {viewingSdmk.fasilitas ? ` · ${viewingSdmk.fasilitas}` : ''}
                </p>
                <h2 className="text-base font-extrabold text-[#0f3d56]">
                  Detail Profil SDMK
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingSdmk(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-full bg-[#eef8f7] border border-teal-200/70 text-[#0f3d56] text-sm font-extrabold flex items-center justify-center">
                  {getInitials(viewingSdmk.nama)}
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0f3d56]">
                    {viewingSdmk.nama}
                  </h3>
                  <p className="text-slate-500 mt-0.5">
                    {viewingSdmk.profesi} — {viewingSdmk.kompetensi}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
                <div>
                  <p className="text-[11px] text-slate-400">NIK</p>
                  <p className="font-mono font-bold text-[#0f3d56] mt-0.5">
                    {nikLengkap?.id === viewingSdmk.id ? nikLengkap.nik : viewingSdmk.nik}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Unit Penempatan</p>
                  <p className="font-bold text-[#0f3d56] mt-0.5">
                    {viewingSdmk.unitPoli || 'Belum ditempatkan'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Status STR / SIP</p>
                  <p className="font-bold text-[#0f3d56] mt-0.5">
                    {viewingSdmk.statusSip} ({viewingSdmk.jumlahSip} SIP)
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Nomor STR</p>
                  <p className="font-mono font-semibold text-slate-700 mt-0.5">
                    {viewingSdmk.nomorStr || '—'}
                  </p>
                </div>
              </div>

              {viewingSdmk.identitasLengkap === false && (
                <p className="p-3 rounded-xl bg-sky-50 border border-sky-200/80 text-sky-800">
                  Data belum lengkap: tanggal lahir, alamat, nomor HP, dan kontak darurat belum diisi. SDMK ini
                  belum bisa disinkronkan ke SATUSEHAT.
                </p>
              )}

              <div className="pt-2 flex justify-end gap-2">
                {bisaKelola && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingSdmk;
                    setViewingSdmk(null);
                    bukaWizardUbah(target.id);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-[#0f3d56] cursor-pointer"
                >
                  {viewingSdmk.identitasLengkap === false ? 'Lengkapi Data' : 'Edit Data'}
                </button>
                )}
                <button
                  type="button"
                  onClick={() => setViewingSdmk(null)}
                  className="px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-semibold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <WizardSdmk onTutup={muatUlang} />

      {konfirmasi && (
        <DialogKonfirmasi
          k={konfirmasi}
          onTutup={() => setKonfirmasi(null)}
          onGalat={(p) => showTransientNotice(p, true)}
        />
      )}
    </div>
  );
}