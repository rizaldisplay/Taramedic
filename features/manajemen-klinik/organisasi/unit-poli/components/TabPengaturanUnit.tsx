'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Search, Stethoscope, UserMinus, UserPlus, Users } from 'lucide-react';
import type { ModeLayanan, OpsiModeLayanan, PengaturanUnit, PetugasUnit, UnitPoliItem } from '@/types/domain/unitPoli';
import { Notice, type NoticeState } from '@/features/data-master/farmasi/components/Notice';
import { useDebouncedValue } from '@/features/data-master/farmasi/components/useServerList';
import {
  cariPetugasTersedia,
  errorField,
  fetchPengaturanUnit,
  fetchUnitPoli,
  lepasPetugas,
  pesanError,
  simpanPengaturanUnit,
  tugaskanPetugas,
} from '../services/unitPoliApi';
import { DialogKonfirmasi, kelasFokus, kelasInput, kelasTombolSekunder, kelasTombolUtama, PilAktif, type Konfirmasi } from '../../shared/ui';

/* Pengaturan per unit: cara pasien dilayani, kuota kunjungan harian, dan akun petugas unit.
 * Mode & kuota ditegakkan backend (walk-in menolak jadwal kunjungan; kuota menolak pendaftaran ke-n+1). */

const LABEL_MODE: Record<ModeLayanan, string> = { walk_in: 'Walk-in', terjadwal: 'Terjadwal', hybrid: 'Walk-in & terjadwal' };

/** Semua unit (maks. 50 per halaman di API), diurutkan aktif dulu. */
async function ambilSemuaUnit(): Promise<UnitPoliItem[]> {
  const hasil: UnitPoliItem[] = [];
  for (let page = 1; page <= 20; page++) {
    const r = await fetchUnitPoli({ page, perPage: 50 });
    hasil.push(...r.data);
    if (page >= r.meta.lastPage) break;
  }
  return hasil.sort((a, b) => Number(b.status === 'Aktif') - Number(a.status === 'Aktif') || a.nama.localeCompare(b.nama, 'id'));
}

/* -------------------------------------------------------------------------- */

function DaftarUnit({
  units,
  memuat,
  pilihId,
  onPilih,
}: {
  units: UnitPoliItem[];
  memuat: boolean;
  pilihId: number | null;
  onPilih: (u: UnitPoliItem) => void;
}) {
  const [q, setQ] = useState('');
  const tersaring = useMemo(() => {
    const k = q.trim().toLowerCase();
    return k ? units.filter((u) => u.nama.toLowerCase().includes(k) || u.kode.toLowerCase().includes(k)) : units;
  }, [q, units]);

  return (
    <aside className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:max-h-[calc(100vh-14rem)]">
      <div className="border-b border-slate-100 p-3">
        <label className="relative block">
          <span className="sr-only">Cari unit</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari unit atau kode" className={`${kelasInput} h-9 pl-8 text-xs`} />
        </label>
      </div>
      {memuat ? (
        <div className="flex items-center justify-center gap-2 px-4 py-10 text-xs text-slate-500" role="status">
          <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" /> Memuat unit…
        </div>
      ) : tersaring.length === 0 ? (
        <p className="px-4 py-10 text-center text-xs text-slate-500">{units.length ? 'Tidak ada unit yang cocok.' : 'Belum ada unit. Tambahkan di tab Unit & poli.'}</p>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto" aria-label="Daftar unit">
          {tersaring.map((u) => {
            const dipilih = u.id === pilihId;
            const aktif = u.status === 'Aktif';
            return (
              <li key={u.id}>
                <button
                  type="button"
                  onClick={() => onPilih(u)}
                  aria-current={dipilih ? 'true' : undefined}
                  className={`relative flex w-full cursor-pointer items-start justify-between gap-3 px-4 py-3 text-left ${kelasFokus} ${
                    dipilih ? 'bg-[#edf7fc]' : 'hover:bg-slate-50'
                  }`}
                >
                  {dipilih && <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-[#009bb8]" aria-hidden />}
                  <span className="min-w-0">
                    <span className={`block truncate text-[13px] font-semibold ${aktif ? 'text-[#0f3d56]' : 'text-slate-400'}`}>{u.nama}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                      <span className="font-mono text-slate-400">{u.kode}</span>
                      <span className="ml-1.5">{LABEL_MODE[u.modeLayanan ?? 'hybrid']}</span>
                    </span>
                  </span>
                  <span className="shrink-0 pt-0.5 text-[11px] tabular-nums text-slate-500">
                    {aktif ? (u.kuotaHarian ? `${u.kuotaHarian}/hari` : 'Tanpa kuota') : 'Nonaktif'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

/* -------------------------------------------------------------------------- */

function MeteranKuota({ terpakai, kuota }: { terpakai: number; kuota: number | null }) {
  if (!kuota) {
    return (
      <p className="text-[11px] text-slate-500">
        <strong className="font-semibold tabular-nums text-slate-700">{terpakai}</strong> kunjungan terdaftar hari ini. Tidak ada batas.
      </p>
    );
  }
  const persen = Math.min(100, Math.round((terpakai / kuota) * 100));
  const penuh = terpakai >= kuota;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between text-[11px]">
        <span className="text-slate-500">Terpakai hari ini</span>
        <span className={`font-semibold tabular-nums ${penuh ? 'text-rose-600' : 'text-slate-700'}`}>
          {terpakai} / {kuota}
        </span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-slate-100"
        role="meter"
        aria-label="Kuota terpakai hari ini"
        aria-valuemin={0}
        aria-valuemax={kuota}
        aria-valuenow={terpakai}
      >
        <div className={`h-full rounded-full ${penuh ? 'bg-rose-500' : persen >= 80 ? 'bg-amber-500' : 'bg-[#009bb8]'}`} style={{ width: `${persen}%` }} />
      </div>
      {penuh && <p className="mt-1.5 text-[11px] text-rose-600">Kuota hari ini penuh: pendaftaran baru ke unit ini ditolak.</p>}
    </div>
  );
}

/** Cari akun staf aktif lalu tugaskan ke unit. Akun di unit lain dipindahkan (satu akun satu unit kerja). */
function TugaskanPetugas({ unit, terpasang, onTugaskan }: { unit: UnitPoliItem; terpasang: Set<number>; onTugaskan: (p: PetugasUnit) => void }) {
  const [q, setQ] = useState('');
  const cari = useDebouncedValue(q.trim());
  // Hasil disimpan bersama kata kuncinya; status muat diturunkan (tanpa setState sinkron di effect).
  const [res, setRes] = useState<{ kunci: string; data?: PetugasUnit[]; galat?: string } | null>(null);

  useEffect(() => {
    if (!cari) return;
    let batal = false;
    cariPetugasTersedia(cari)
      .then((data) => !batal && setRes({ kunci: cari, data }))
      .catch((e: unknown) => !batal && setRes({ kunci: cari, galat: pesanError(e, 'Gagal mencari akun.') }));
    return () => {
      batal = true;
    };
  }, [cari]);

  const segar = Boolean(cari) && res?.kunci === cari;
  const memuat = Boolean(cari) && !segar;
  const hasil = segar ? (res?.data ?? null) : null;
  const galat = segar ? res?.galat : undefined;

  const calon = (hasil ?? []).filter((p) => !terpasang.has(p.id));

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Cari akun staf untuk ditugaskan ke {unit.nama}</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama atau username akun staf"
          maxLength={100}
          className={`${kelasInput} pl-8`}
        />
        {memuat && <Loader2 className="absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-slate-400" aria-hidden />}
      </label>
      {galat && <p className="mt-1.5 text-[11px] text-rose-600">{galat}</p>}
      {hasil && !memuat && (
        <div className="mt-2 overflow-hidden rounded-lg border border-slate-200">
          {calon.length === 0 ? (
            <p className="px-3 py-3 text-xs text-slate-500">{hasil.length ? 'Semua akun yang cocok sudah bertugas di unit ini.' : 'Tidak ada akun aktif yang cocok.'}</p>
          ) : (
            <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
              {calon.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-800">{p.nama}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {p.peran}
                      {p.unitKerja ? <span className="text-amber-700"> · sekarang di {p.unitKerja}</span> : <span className="text-slate-400"> · belum punya unit</span>}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onTugaskan(p);
                      setQ('');
                      setRes(null);
                    }}
                    className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#0f3d56] hover:border-[#009bb8] hover:text-[#00859e] ${kelasFokus}`}
                  >
                    <UserPlus className="h-3.5 w-3.5" /> {p.unitKerja ? 'Pindahkan ke sini' : 'Tugaskan'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Bagian({ judul, keterangan, aksi, children }: { judul: string; keterangan?: string; aksi?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-slate-100 px-4 py-5 first:border-t-0 md:px-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-[13px] font-bold text-[#0f3d56]">{judul}</h3>
          {keterangan && <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-slate-500">{keterangan}</p>}
        </div>
        {aksi}
      </div>
      {children}
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function DetailPengaturan({
  unit,
  onTersimpan,
  onNotice,
  onKonfirmasi,
}: {
  unit: UnitPoliItem;
  onTersimpan: (mode: ModeLayanan, kuota: number | null) => void;
  onNotice: (n: NoticeState) => void;
  onKonfirmasi: (k: Konfirmasi) => void;
}) {
  const [data, setData] = useState<PengaturanUnit | null>(null);
  const [opsiMode, setOpsiMode] = useState<OpsiModeLayanan[]>([]);
  const [mode, setMode] = useState<ModeLayanan>('hybrid');
  const [kuota, setKuota] = useState('');
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);
  const [versi, setVersi] = useState(0);

  useEffect(() => {
    let batal = false;
    fetchPengaturanUnit(unit.id)
      .then((r) => {
        if (batal) return;
        setData(r.data);
        setOpsiMode(r.opsiMode);
        setMode(r.data.modeLayanan);
        setKuota(r.data.kuotaHarian ? String(r.data.kuotaHarian) : '');
        setGalat({});
      })
      .catch((e: unknown) => !batal && onNotice({ type: 'error', text: pesanError(e, 'Gagal memuat pengaturan unit.') }));
    return () => {
      batal = true;
    };
  }, [unit.id, versi, onNotice]);

  if (!data) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-20 text-xs text-slate-500" role="status">
        <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" /> Memuat pengaturan {unit.nama}…
      </div>
    );
  }

  const kuotaAngka = kuota.trim() === '' ? null : Number(kuota);
  const berubah = mode !== data.modeLayanan || kuotaAngka !== data.kuotaHarian;
  const kuotaTidakValid = kuotaAngka !== null && (!Number.isInteger(kuotaAngka) || kuotaAngka < 1 || kuotaAngka > 9999);
  const terpasang = new Set(data.petugas.map((p) => p.id));
  const nonaktif = unit.status !== 'Aktif';

  const simpan = async () => {
    if (kuotaTidakValid) {
      setGalat({ kuotaHarian: 'Isi angka 1–9999, atau kosongkan untuk tanpa batas.' });
      return;
    }
    setMenyimpan(true);
    setGalat({});
    try {
      const baru = await simpanPengaturanUnit(unit.id, { modeLayanan: mode, kuotaHarian: kuotaAngka });
      setData(baru);
      onTersimpan(baru.modeLayanan, baru.kuotaHarian);
      onNotice({ type: 'success', text: `Pengaturan ${unit.nama} disimpan.` });
    } catch (e) {
      setGalat(errorField(e));
      onNotice({ type: 'error', text: pesanError(e, 'Gagal menyimpan pengaturan.') });
    } finally {
      setMenyimpan(false);
    }
  };

  const tugaskan = (p: PetugasUnit) => {
    const jalankan = async () => {
      const pesan = await tugaskanPetugas(unit.id, p.id);
      onNotice({ type: 'success', text: pesan });
      setVersi((v) => v + 1);
    };
    if (!p.unitKerja) {
      jalankan().catch((e: unknown) => onNotice({ type: 'error', text: pesanError(e, 'Gagal menugaskan petugas.') }));
      return;
    }
    onKonfirmasi({
      judul: `Pindahkan ${p.nama}?`,
      isi: (
        <p>
          {p.nama} saat ini bertugas di <strong className="text-slate-800">{p.unitKerja}</strong>. Satu akun hanya punya satu unit kerja, jadi akun ini akan pindah ke{' '}
          <strong className="text-slate-800">{unit.nama}</strong>.
        </p>
      ),
      label: 'Pindahkan',
      bahaya: false,
      jalankan,
    });
  };

  const lepas = (p: PetugasUnit) =>
    onKonfirmasi({
      judul: `Lepas ${p.nama} dari unit?`,
      isi: <p>Akun tetap aktif dan bisa login, tetapi tidak lagi punya unit kerja sampai ditugaskan ke unit lain.</p>,
      label: 'Lepas dari unit',
      bahaya: true,
      jalankan: async () => {
        const pesan = await lepasPetugas(unit.id, p.id);
        onNotice({ type: 'success', text: pesan });
        setVersi((v) => v + 1);
      },
    });

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      {/* Kepala unit */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#f7fbfd] px-4 py-4 md:px-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-base font-extrabold text-[#0f3d56]">{unit.nama}</h2>
            <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-500 ring-1 ring-slate-200">{unit.kode}</span>
            <PilAktif aktif={!nonaktif} />
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{unit.jenis}</p>
        </div>
        <div className="flex items-center gap-2">
          {berubah && (
            <button
              type="button"
              onClick={() => {
                setMode(data.modeLayanan);
                setKuota(data.kuotaHarian ? String(data.kuotaHarian) : '');
                setGalat({});
              }}
              disabled={menyimpan}
              className={kelasTombolSekunder}
            >
              Batalkan
            </button>
          )}
          <button type="button" onClick={simpan} disabled={!berubah || menyimpan} className={kelasTombolUtama}>
            {menyimpan && <Loader2 className="h-4 w-4 animate-spin" />} Simpan pengaturan
          </button>
        </div>
      </div>

      {nonaktif && (
        <p className="border-b border-amber-100 bg-amber-50 px-4 py-2.5 text-[11px] text-amber-800 md:px-5">
          Unit nonaktif tidak bisa dipilih di pendaftaran. Pengaturan tetap tersimpan untuk saat unit diaktifkan lagi.
        </p>
      )}

      <Bagian judul="Cara pasien dilayani" keterangan="Menentukan apakah unit ini menerima jadwal kunjungan (appointment) selain antrean langsung.">
        <div role="radiogroup" aria-label="Mode layanan" className="grid gap-2 sm:grid-cols-3">
          {opsiMode.map((o) => {
            const dipilih = mode === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={dipilih}
                onClick={() => setMode(o.value)}
                className={`cursor-pointer rounded-lg border px-3.5 py-3 text-left transition-colors ${kelasFokus} ${
                  dipilih ? 'border-[#009bb8] bg-[#edf7fc] ring-1 ring-[#009bb8]' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${dipilih ? 'border-[#009bb8]' : 'border-slate-300'}`}
                    aria-hidden
                  >
                    {dipilih && <span className="h-1.5 w-1.5 rounded-full bg-[#009bb8]" />}
                  </span>
                  <span className={`text-xs font-bold ${dipilih ? 'text-[#0f3d56]' : 'text-slate-700'}`}>{o.label}</span>
                </span>
                <span className="mt-1.5 block pl-5.5 text-[11px] leading-relaxed text-slate-500">{o.keterangan}</span>
              </button>
            );
          })}
        </div>
        {galat.modeLayanan && <p className="mt-1.5 text-[11px] text-rose-600">{galat.modeLayanan}</p>}
      </Bagian>

      <Bagian judul="Kuota kunjungan harian" keterangan="Pendaftaran kunjungan ke unit ini ditolak setelah kuota tercapai. Kunjungan batal tidak dihitung.">
        <div className="grid items-start gap-4 sm:grid-cols-[12rem_1fr]">
          <div>
            <label htmlFor={`kuota-${unit.id}`} className="sr-only">
              Kuota kunjungan per hari
            </label>
            <div className="relative">
              <input
                id={`kuota-${unit.id}`}
                type="number"
                inputMode="numeric"
                min={1}
                max={9999}
                value={kuota}
                onChange={(e) => setKuota(e.target.value)}
                placeholder="Tanpa batas"
                aria-invalid={Boolean(galat.kuotaHarian) || kuotaTidakValid}
                className={`${kelasInput} pr-16 tabular-nums ${galat.kuotaHarian || kuotaTidakValid ? 'border-rose-300' : ''}`}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">pasien</span>
            </div>
            <p className={`mt-1 text-[11px] ${galat.kuotaHarian || kuotaTidakValid ? 'text-rose-600' : 'text-slate-400'}`}>
              {galat.kuotaHarian || (kuotaTidakValid ? 'Isi angka 1–9999.' : 'Kosongkan untuk tanpa batas.')}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 px-3.5 py-3">
            <MeteranKuota terpakai={data.kunjunganHariIni} kuota={kuotaAngka && !kuotaTidakValid ? kuotaAngka : null} />
          </div>
        </div>
      </Bagian>

      <Bagian
        judul={`Akun petugas unit (${data.petugas.length})`}
        keterangan="Akun staf yang unit kerjanya unit ini. Sama dengan kolom unit kerja di Pengguna & Hak Akses."
      >
        <div className="grid gap-4 xl:grid-cols-2">
          <div>
            {data.petugas.length === 0 ? (
              <div className="flex flex-col items-center rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center">
                <Users className="h-5 w-5 text-slate-300" aria-hidden />
                <p className="mt-2 text-xs font-semibold text-slate-600">Belum ada akun di unit ini</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Cari akun staf di sebelah untuk menugaskannya.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {data.petugas.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className={`truncate text-xs font-semibold ${p.aktif ? 'text-slate-800' : 'text-slate-400'}`}>{p.nama}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {p.peran}
                        {p.jabatan && <span> · {p.jabatan}</span>}
                        {!p.aktif && <span className="text-slate-400"> · akun nonaktif</span>}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => lepas(p)}
                      aria-label={`Lepas ${p.nama} dari unit`}
                      title="Lepas dari unit"
                      className={`shrink-0 cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 ${kelasFokus}`}
                    >
                      <UserMinus className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <TugaskanPetugas unit={unit} terpasang={terpasang} onTugaskan={tugaskan} />
        </div>
      </Bagian>

      <Bagian judul="Tenaga kesehatan & dokter" keterangan="Hanya dibaca. Diatur dari penempatan SDMK dan Master Dokter.">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <Stethoscope className="h-3.5 w-3.5" aria-hidden /> Dokter ({data.dokter.length})
            </p>
            {data.dokter.length === 0 ? (
              <p className="text-[11px] text-slate-400">Belum ada dokter di unit ini.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {data.dokter.map((d) => (
                  <span key={d.id} className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${d.aktif ? 'bg-[#edf7fc] text-[#0f3d56]' : 'bg-slate-100 text-slate-400 line-through'}`}>
                    {d.nama}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
              <Users className="h-3.5 w-3.5" aria-hidden /> Penempatan hari ini ({data.tenagaKesehatan.length})
            </p>
            {data.tenagaKesehatan.length === 0 ? (
              <p className="text-[11px] text-slate-400">Tidak ada penempatan SDMK yang aktif hari ini.</p>
            ) : (
              <ul className="space-y-1">
                {data.tenagaKesehatan.map((t) => (
                  <li key={t.id} className="text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-700">{t.nama}</span>
                    <span className="text-slate-400"> · {t.jabatan || t.peran}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Bagian>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export default function TabPengaturanUnit() {
  const [units, setUnits] = useState<UnitPoliItem[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [pilihId, setPilihId] = useState<number | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const tutupKonfirmasi = useCallback(() => setKonfirmasi(null), []);
  const tampilkanError = useCallback((text: string) => setNotice({ type: 'error', text }), []);

  useEffect(() => {
    ambilSemuaUnit()
      .then((u) => {
        setUnits(u);
        setPilihId((id) => id ?? u[0]?.id ?? null);
      })
      .catch((e: unknown) => tampilkanError(pesanError(e, 'Gagal memuat daftar unit.')))
      .finally(() => setMemuat(false));
  }, [tampilkanError]);

  const unit = units.find((u) => u.id === pilihId) ?? null;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[300px_1fr]">
      <DaftarUnit units={units} memuat={memuat} pilihId={pilihId} onPilih={(u) => setPilihId(u.id)} />
      {unit ? (
        <DetailPengaturan
          key={unit.id}
          unit={unit}
          onNotice={setNotice}
          onKonfirmasi={setKonfirmasi}
          onTersimpan={(modeLayanan, kuotaHarian) => setUnits((us) => us.map((x) => (x.id === unit.id ? { ...x, modeLayanan, kuotaHarian } : x)))}
        />
      ) : (
        !memuat && (
          <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-20 text-center text-xs text-slate-500">Pilih unit di kiri untuk mengatur layanannya.</div>
        )
      )}
      {konfirmasi && <DialogKonfirmasi k={konfirmasi} onTutup={tutupKonfirmasi} onGalat={tampilkanError} />}
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
