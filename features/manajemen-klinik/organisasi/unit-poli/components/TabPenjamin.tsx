'use client';

import React, { useCallback, useEffect, useId, useState } from 'react';
import { Loader2, Plus, Power, RefreshCw, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import type { JenisTarifPenjamin, PayloadPenjamin, PenjaminItem, RingkasanPenjamin, StatusPenjamin } from '@/types/domain/penjamin';
import { Notice, type NoticeState } from '@/features/data-master/farmasi/components/Notice';
import { kelasMemuatUlang, useDebouncedValue, useServerList } from '@/features/data-master/farmasi/components/useServerList';
import { errorField, pesanError } from '../services/unitPoliApi';
import { fetchPenjamin, hapusPenjamin, simpanPenjamin, ubahStatusPenjamin } from '../services/penjaminApi';
import { DialogKonfirmasi, Isian, kelasFokus, kelasInput, kelasTombolSekunder, kelasTombolUtama, Paginasi, PilAktif, Pilihan, type Konfirmasi } from '../../shared/ui';

/* Master Penjamin: daftar penjamin pasien (Umum, BPJS, asuransi rekanan) yang dipetakan ke
 * jenis tarif internal. Minimal satu penjamin aktif per jenis tarif dijaga backend. */

type OpsiTarif = { value: JenisTarifPenjamin; label: string };

const OPSI_TARIF_BAWAAN: OpsiTarif[] = [
  { value: 'umum', label: 'Umum' },
  { value: 'bpjs', label: 'BPJS' },
  { value: 'asuransi', label: 'Asuransi' },
];

const WARNA_TARIF: Record<JenisTarifPenjamin, string> = {
  umum: 'bg-slate-100 text-slate-700',
  bpjs: 'bg-emerald-50 text-emerald-700',
  asuransi: 'bg-sky-50 text-sky-700',
};

const FILTER_STATUS: { value: StatusPenjamin | ''; label: string }[] = [
  { value: '', label: 'Semua' },
  { value: 'aktif', label: 'Aktif' },
  { value: 'nonaktif', label: 'Nonaktif' },
];

const formatWaktu = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

function LabelTarif({ p }: { p: Pick<PenjaminItem, 'jenisTarif' | 'jenisTarifLabel'> }) {
  return <span className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${WARNA_TARIF[p.jenisTarif]}`}>{p.jenisTarifLabel}</span>;
}

/* -------------------------------------------------------------------------- */

function PanelPenjamin({
  p,
  opsiTarif,
  onTutup,
  onTersimpan,
  minta,
}: {
  p: PenjaminItem | null;
  opsiTarif: OpsiTarif[];
  onTutup: () => void;
  onTersimpan: (pesan: string) => void;
  minta: (k: Konfirmasi) => void;
}) {
  const idJudul = useId();
  const idDeskripsi = useId();
  const baru = p === null;
  const [form, setForm] = useState<PayloadPenjamin>({
    kode: p?.kode ?? '',
    nama: p?.nama ?? '',
    deskripsi: p?.deskripsi ?? '',
    jenisTarif: p?.jenisTarif ?? 'asuransi',
  });
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);
  const ubah = <K extends keyof PayloadPenjamin>(k: K, v: PayloadPenjamin[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !menyimpan && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup, menyimpan]);

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    const g: Record<string, string> = {};
    if (baru && !form.kode.trim()) g.kode = 'Kode wajib diisi.';
    if (!form.nama.trim()) g.nama = 'Nama wajib diisi.';
    setGalat(g);
    if (Object.keys(g).length) return;
    setMenyimpan(true);
    try {
      const r = await simpanPenjamin(p?.id ?? null, { ...form, kode: form.kode.trim(), nama: form.nama.trim(), deskripsi: form.deskripsi.trim() });
      onTersimpan(r.message);
    } catch (err) {
      const f = errorField(err);
      setGalat(f);
      if (!Object.keys(f).length) setGalat({ umum: pesanError(err, 'Gagal menyimpan penjamin.') });
    } finally {
      setMenyimpan(false);
    }
  };

  const aktif = p?.status === 'aktif';

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-[#0f3d56]/25" onMouseDown={() => !menyimpan && onTutup()}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#edf7fc] text-[#00859e]" aria-hidden>
            <ShieldCheck className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={idJudul} className="truncate text-[15px] font-bold text-[#0f3d56]">
              {baru ? 'Penjamin baru' : p.nama}
            </h2>
            {baru ? (
              <p className="mt-0.5 text-[11px] text-slate-500">Penjamin langsung aktif dan bisa dipilih saat pendaftaran.</p>
            ) : (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                <PilAktif aktif={aktif} />
                <span className="font-mono">{p.kode}</span>
                <LabelTarif p={p} />
              </div>
            )}
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 ${kelasFokus}`}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={simpan} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
            {galat.umum && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{galat.umum}</p>}
            {baru ? (
              <Isian
                label="Kode"
                value={form.kode}
                onChange={(v) => ubah('kode', v.toUpperCase().replace(/[\s-]+/g, '_'))}
                placeholder="ASURANSI_MANDIRI"
                maxLength={30}
                mono
                galat={galat.kode}
                bantuan="Huruf besar, angka, dan garis bawah. Tidak bisa diubah setelah disimpan."
                autoFocus
              />
            ) : null}
            <Isian label="Nama penjamin" value={form.nama} onChange={(v) => ubah('nama', v)} placeholder="Mandiri Inhealth" maxLength={100} galat={galat.nama} autoFocus={!baru} />
            <div>
              <Pilihan label="Jenis tarif" value={form.jenisTarif} onChange={(v) => ubah('jenisTarif', v)} opsi={opsiTarif} galat={galat.jenisTarif} />
              {!galat.jenisTarif && <p className="mt-1 text-[11px] text-slate-400">Menentukan tarif layanan dan tindakan yang dipakai untuk pasien penjamin ini.</p>}
            </div>
            <div>
              <label htmlFor={idDeskripsi} className="mb-1.5 block text-xs font-semibold text-slate-700">
                Deskripsi <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <textarea
                id={idDeskripsi}
                value={form.deskripsi}
                onChange={(e) => ubah('deskripsi', e.target.value)}
                rows={3}
                maxLength={255}
                placeholder="Catatan untuk petugas pendaftaran, misalnya dokumen yang perlu dibawa pasien."
                className={`${kelasInput} h-auto py-2 leading-relaxed ${galat.deskripsi ? 'border-rose-300' : ''}`}
              />
              {galat.deskripsi && <p className="mt-1 text-[11px] text-rose-600">{galat.deskripsi}</p>}
            </div>

            {!baru && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <p className="text-[11px] text-slate-500">
                  Terakhir diubah {formatWaktu(p.diperbaruiAt)}
                  {p.diperbaruiOleh && <> oleh {p.diperbaruiOleh}</>}.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      minta({
                        judul: aktif ? `Nonaktifkan ${p.nama}?` : `Aktifkan kembali ${p.nama}?`,
                        bahaya: aktif,
                        label: aktif ? 'Nonaktifkan' : 'Aktifkan',
                        isi: aktif ? (
                          <p>Penjamin tidak bisa dipilih lagi untuk pendaftaran baru. Kunjungan lama tetap tersimpan dengan penjamin ini.</p>
                        ) : (
                          <p>Penjamin bisa dipilih lagi saat pendaftaran.</p>
                        ),
                        jalankan: async () => {
                          const r = await ubahStatusPenjamin(p.id, !aktif);
                          onTersimpan(r.message);
                        },
                      })
                    }
                    className={kelasTombolSekunder}
                  >
                    <Power className="h-4 w-4" /> {aktif ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      minta({
                        judul: `Hapus ${p.nama}?`,
                        bahaya: true,
                        label: 'Hapus penjamin',
                        isi: <p>Penjamin dihapus dari daftar. Bila hanya ingin menyembunyikannya dari pendaftaran, pilih Nonaktifkan.</p>,
                        jalankan: async () => onTersimpan(await hapusPenjamin(p.id)),
                      })
                    }
                    className={`${kelasTombolSekunder} text-rose-600 hover:bg-rose-50`}
                  >
                    <Trash2 className="h-4 w-4" /> Hapus
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
            <button type="button" onClick={onTutup} disabled={menyimpan} className={kelasTombolSekunder}>
              Batal
            </button>
            <button type="submit" disabled={menyimpan} className={kelasTombolUtama}>
              {menyimpan && <Loader2 className="h-4 w-4 animate-spin" />}
              {baru ? 'Tambah penjamin' : 'Simpan perubahan'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export default function TabPenjamin() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<StatusPenjamin | ''>('');
  const [jenisTarif, setJenisTarif] = useState<JenisTarifPenjamin | ''>('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const cari = useDebouncedValue(q.trim());

  const [ringkasan, setRingkasan] = useState<RingkasanPenjamin | null>(null);
  const [opsiTarif, setOpsiTarif] = useState<OpsiTarif[]>(OPSI_TARIF_BAWAAN);
  const [panel, setPanel] = useState<{ p: PenjaminItem | null } | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const tutupPanel = useCallback(() => setPanel(null), []);
  const tutupKonfirmasi = useCallback(() => setKonfirmasi(null), []);
  const tampilkanError = useCallback((text: string) => setNotice({ type: 'error', text }), []);

  const list = useServerList(
    async () => {
      const r = await fetchPenjamin({ q: cari, status, jenisTarif, page, perPage: limit });
      setRingkasan(r.ringkasan);
      if (r.opsiJenisTarif?.length) setOpsiTarif(r.opsiJenisTarif);
      return { data: r.data, meta: r.meta };
    },
    JSON.stringify([cari, status, jenisTarif, page, limit]),
    tampilkanError,
  );

  const setelahSimpan = (pesan: string) => {
    setPanel(null);
    setNotice({ type: 'success', text: pesan });
    list.reload();
  };

  const adaFilter = Boolean(cari || status || jenisTarif);

  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 md:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-[15px] font-bold text-[#0f3d56]">Penjamin pasien</h2>
            <p className="mt-0.5 max-w-xl text-xs text-slate-500">
              Pilihan penjamin di pendaftaran. Tiap penjamin memakai salah satu jenis tarif klinik: Umum, BPJS, atau Asuransi.
              {ringkasan && (
                <span className="text-slate-600">
                  {' '}
                  <strong className="font-semibold tabular-nums">{ringkasan.aktif}</strong> aktif dari <strong className="font-semibold tabular-nums">{ringkasan.total}</strong>.
                </span>
              )}
            </p>
          </div>
          <button type="button" onClick={() => setPanel({ p: null })} className={`${kelasTombolUtama} shrink-0`}>
            <Plus className="h-4 w-4" /> Tambah penjamin
          </button>
        </div>

        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center md:px-5">
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Cari nama atau kode penjamin</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau kode penjamin"
              maxLength={100}
              className={`${kelasInput} h-9 pl-8 text-xs`}
            />
          </label>
          <div className="w-full sm:w-44">
            <Pilihan
              srOnly
              label="Filter jenis tarif"
              value={jenisTarif}
              onChange={(v) => {
                setJenisTarif(v);
                setPage(1);
              }}
              opsi={[{ value: '' as const, label: 'Semua jenis tarif' }, ...opsiTarif]}
            />
          </div>
          <div role="tablist" aria-label="Filter status" className="inline-flex self-start rounded-lg border border-slate-200 p-0.5">
            {FILTER_STATUS.map((s) => (
              <button
                key={s.value || 'semua'}
                type="button"
                role="tab"
                aria-selected={status === s.value}
                onClick={() => {
                  setStatus(s.value);
                  setPage(1);
                }}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${kelasFokus} ${
                  status === s.value ? 'bg-[#e6f6f9] text-[#00708a]' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={list.reload}
            aria-label="Muat ulang"
            title="Muat ulang"
            className={`ml-auto hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 sm:flex ${kelasFokus}`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${list.refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {list.loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-xs text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" /> Memuat penjamin…
          </div>
        ) : list.items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            {adaFilter ? (
              <>
                <p className="text-[13px] font-semibold text-slate-700">Tidak ada penjamin yang cocok</p>
                <p className="mt-1 text-xs text-slate-500">Ubah kata kunci, jenis tarif, atau status.</p>
              </>
            ) : (
              <>
                <p className="text-[13px] font-semibold text-slate-700">Belum ada penjamin</p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">Tambahkan Umum, BPJS, dan asuransi rekanan agar bisa dipilih saat pendaftaran.</p>
                <button type="button" onClick={() => setPanel({ p: null })} className={`${kelasTombolUtama} mt-4`}>
                  <Plus className="h-4 w-4" /> Tambah penjamin
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70">
                  <tr className="text-[11px] font-semibold text-slate-500">
                    <th scope="col" className="py-3 pl-4 pr-3 md:pl-5">Penjamin</th>
                    <th scope="col" className="px-3 py-3">Jenis tarif</th>
                    <th scope="col" className="px-3 py-3">Deskripsi</th>
                    <th scope="col" className="px-3 py-3">Status</th>
                    <th scope="col" className="px-3 py-3">Terakhir diubah</th>
                    <th scope="col" className="py-3 pl-3 pr-4 text-right md:pr-5">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100${kelasMemuatUlang(list.refreshing)}`}>
                  {list.items.map((p) => {
                    const aktif = p.status === 'aktif';
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/60">
                        <td className="py-3 pl-4 pr-3 md:pl-5">
                          <p className={`font-semibold ${aktif ? 'text-slate-800' : 'text-slate-500'}`}>{p.nama}</p>
                          <p className="font-mono text-[11px] text-slate-400">{p.kode}</p>
                        </td>
                        <td className="px-3 py-3">
                          <LabelTarif p={p} />
                        </td>
                        <td className="max-w-[280px] px-3 py-3 text-slate-600">
                          <p className="line-clamp-2">{p.deskripsi || <span className="text-slate-400">—</span>}</p>
                        </td>
                        <td className="px-3 py-3">
                          <PilAktif aktif={aktif} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-[11px] text-slate-500">
                          {formatWaktu(p.diperbaruiAt)}
                          {p.diperbaruiOleh && <span className="block text-slate-400">{p.diperbaruiOleh}</span>}
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right md:pr-5">
                          <button
                            type="button"
                            onClick={() => setPanel({ p })}
                            className={`cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0f3d56] hover:border-[#009bb8] hover:text-[#00859e] ${kelasFokus}`}
                          >
                            Kelola
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginasi
              satuan="penjamin"
              meta={list.meta}
              onPage={setPage}
              onLimit={(n) => {
                setLimit(n);
                setPage(1);
              }}
            />
          </>
        )}
      </section>

      <p className="px-1 text-[11px] text-slate-400">
        Minimal satu penjamin aktif untuk tiap jenis tarif. Tarif per jenis diatur di Master Layanan dan Master Tindakan.
      </p>

      {panel && <PanelPenjamin p={panel.p} opsiTarif={opsiTarif} onTutup={tutupPanel} onTersimpan={setelahSimpan} minta={setKonfirmasi} />}
      {konfirmasi && <DialogKonfirmasi k={konfirmasi} onTutup={tutupKonfirmasi} onGalat={tampilkanError} />}
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
