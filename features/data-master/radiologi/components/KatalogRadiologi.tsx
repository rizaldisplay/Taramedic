'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Eye, EyeOff, FileSpreadsheet, Pencil, Plus, Search, ShieldCheck, Upload } from 'lucide-react';
import type { OpsiRadiologi, PemeriksaanRadiologi, ReferensiRadiologi, RingkasanRadiologi } from '@/types/domain/radiologi';
import {
  fetchPemeriksaan,
  fetchReferensi,
  pesanError,
  simpanPemeriksaan,
  simpanReferensi,
  ubahStatusPemeriksaan,
  ubahStatusReferensi,
} from '../services/radiologiApi';
import {
  ambilSemua,
  bacaCsv,
  BarisTidakValid,
  buatCsv,
  kolomPemeriksaan,
  kolomReferensi,
  namaFile,
  payloadMapping,
  payloadPemeriksaan,
  payloadReferensi,
  unduhCsv,
} from '../services/csvRadiologi';
import type { CatalogTabConfig } from './katalogTabs';
import { BADGE_AKTIF, BADGE_NONAKTIF, BTN_OUTLINE, BTN_PRIMARY, BTN_ROW, KARTU, PaginasiRadiologi, PilihanKecil } from './tampilan';
import FormPemeriksaan from './FormPemeriksaan';
import FormReferensi from './FormReferensi';
import PanelKesiapan from './PanelKesiapan';

export type Notice = { type: 'success' | 'error'; text: string };

type Props = {
  tab: CatalogTabConfig;
  opsi: OpsiRadiologi;
  ringkasan: RingkasanRadiologi | null;
  bisaKelola: boolean;
  onNotice: (n: Notice) => void;
  /** Data berubah: muat ulang ringkasan & opsi. */
  onChanged: () => void;
};

type Baris = {
  id: number;
  kode: string;
  nama: string;
  sekunder: React.ReactNode;
  aktif: boolean;
  urutan: number;
  exam?: PemeriksaanRadiologi;
  ref?: ReferensiRadiologi;
};

type Hasil = { rows: Baris[]; total: number; lastPage: number };

function sekunderReferensi(r: ReferensiRadiologi): React.ReactNode {
  switch (r.jenis) {
    case 'modalitas':
      return `DICOM Modality ${r.kodeStandar ?? '—'}${r.keterangan ? ` · ${r.keterangan}` : ''}`;
    case 'lokasi_anatomi':
      return `SNOMED CT ${r.kodeStandar ?? '—'} · ${r.displayStandar ?? r.keterangan ?? ''}`;
    case 'bahan_kontras':
      return (
        <>
          {r.ruteLabel ?? '—'}
          {r.keterangan ? ` · ${r.keterangan}` : ''}
          {r.kodeStandar ? <span className="ml-1 text-[#008ba6] font-semibold">· KFA {r.kodeStandar}</span> : <span className="ml-1 text-amber-700">· KFA belum diisi</span>}
        </>
      );
    default:
      return r.keterangan ?? '—';
  }
}

function sekunderPemeriksaan(e: PemeriksaanRadiologi, mapping: boolean): React.ReactNode {
  if (!mapping) return `${e.modalitas?.nama ?? '—'} · ${e.lokasiAnatomi?.nama ?? 'Area belum ditentukan'}`;
  return (
    <div className="space-y-0.5">
      <p>{e.loincCode ? <span className="text-[#0f3d56] font-semibold">LOINC {e.loincCode} · {e.loincDisplay}</span> : <span className="text-amber-700 font-semibold">LOINC belum dipetakan</span>}</p>
      <p className="text-[11px] text-slate-400">
        DICOM {e.modalitas?.kodeStandar ?? '—'} · {e.lokasiAnatomi?.kodeStandar ? `SNOMED CT ${e.lokasiAnatomi.kodeStandar}` : 'SNOMED CT belum diisi'}
        {e.icd9cmCode ? ` · ICD-9-CM ${e.icd9cmCode}` : ''}
      </p>
    </div>
  );
}

export default function KatalogRadiologi({ tab, opsi, ringkasan, bisaKelola, onNotice, onChanged }: Props) {
  const mapping = tab.key === 'mapping';
  const jenis = tab.jenis;

  const [keyword, setKeyword] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [exportScope, setExportScope] = useState<'ALL' | 'AKTIF' | 'FILTERED'>('ALL');
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const [hasil, setHasil] = useState<Hasil>({ rows: [], total: 0, lastPage: 1 });
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [proses, setProses] = useState<'export' | 'import' | null>(null);

  const [formExam, setFormExam] = useState<{ item: PemeriksaanRadiologi | null } | null>(null);
  const [formRef, setFormRef] = useState<{ item: ReferensiRadiologi | null } | null>(null);
  const [kesiapan, setKesiapan] = useState<PemeriksaanRadiologi | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  // Kata kunci dikirim setelah pengguna berhenti mengetik.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(keyword);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [keyword]);

  const filterApi = (scope: 'ALL' | 'AKTIF' | 'FILTERED' | 'VIEW', p: number, limit: number) => {
    const pakaiFilter = scope === 'VIEW' || scope === 'FILTERED';
    const status = scope === 'AKTIF' ? 'aktif' : pakaiFilter && !mapping && statusFilter !== 'ALL' ? statusFilter : '';
    const satusehat = pakaiFilter && mapping && statusFilter !== 'ALL' ? statusFilter : '';
    return { q: pakaiFilter ? q : '', status: status as '' | 'aktif' | 'nonaktif', satusehat: satusehat as '' | 'siap' | 'perlu_dilengkapi', page: p, limit, modalitasId: '' as const, kategoriId: '' as const };
  };

  useEffect(() => {
    let batal = false;
    const t = setTimeout(() => {
      setLoading(true);
      const f = filterApi('VIEW', page, pageSize);
      const req: Promise<Hasil> = jenis
        ? fetchReferensi(jenis, f).then((r) => ({
            rows: r.data.map((x) => ({ id: x.id, kode: x.kode, nama: x.nama, sekunder: sekunderReferensi(x), aktif: x.aktif, urutan: x.urutan, ref: x })),
            total: r.meta.totalData,
            lastPage: r.meta.lastPage,
          }))
        : fetchPemeriksaan(f).then((r) => ({
            rows: r.data.map((x) => ({ id: x.id, kode: x.kode, nama: x.nama, sekunder: sekunderPemeriksaan(x, mapping), aktif: x.aktif, urutan: x.urutan, exam: x })),
            total: r.meta.totalData,
            lastPage: r.meta.lastPage,
          }));
      req
        .then((h) => !batal && setHasil(h))
        .catch((e) => !batal && onNotice({ type: 'error', text: pesanError(e, `Gagal memuat data ${tab.label.toLowerCase()}.`) }))
        .finally(() => !batal && setLoading(false));
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
    // filterApi membaca q/statusFilter yang sudah ada di dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jenis, mapping, q, statusFilter, page, pageSize, reload, onNotice, tab.label]);

  const statistik = (() => {
    if (mapping) {
      const p = ringkasan?.pemeriksaan;
      return [
        { label: 'Jumlah data', value: p?.aktif, cls: 'border-slate-200/90 bg-slate-50/70', lbl: 'text-slate-500' },
        { label: 'Siap SATUSEHAT', value: p?.siapSatuSehat, cls: 'border-emerald-200/80 bg-emerald-50/60', lbl: 'text-emerald-700' },
        { label: 'Perlu dilengkapi', value: p?.perluDilengkapi, cls: 'border-amber-200/80 bg-amber-50/60', lbl: 'text-amber-700' },
      ];
    }
    const h = jenis ? ringkasan?.referensi[jenis] : ringkasan?.pemeriksaan;
    return [
      { label: 'Jumlah data', value: h?.total, cls: 'border-slate-200/90 bg-slate-50/70', lbl: 'text-slate-500' },
      { label: 'Aktif', value: h?.aktif, cls: 'border-emerald-200/80 bg-emerald-50/60', lbl: 'text-emerald-700' },
      { label: 'Nonaktif', value: h?.nonaktif, cls: 'border-amber-200/80 bg-amber-50/60', lbl: 'text-amber-700' },
    ];
  })();

  const kolom = jenis ? kolomReferensi(jenis) : kolomPemeriksaan(mapping, opsi);

  const handleDownloadCsv = async (onlyTemplate: boolean) => {
    if (onlyTemplate) {
      unduhCsv(namaFile(tab.key, true), buatCsv(kolom.header, [kolom.contoh]));
      return;
    }
    setProses('export');
    try {
      const scope = exportScope;
      const rows = jenis
        ? (await ambilSemua((p) => fetchReferensi(jenis, filterApi(scope, p, 100)))).map((r) => kolomReferensi(jenis).baris(r))
        : (await ambilSemua((p) => fetchPemeriksaan(filterApi(scope, p, 100)))).map((r) => kolomPemeriksaan(mapping, opsi).baris(r));
      unduhCsv(namaFile(tab.key, false), buatCsv(kolom.header, rows));
    } catch (e) {
      onNotice({ type: 'error', text: pesanError(e, 'Gagal mengekspor data.') });
    } finally {
      setProses(null);
    }
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProses('import');
    try {
      const records = bacaCsv(await file.text());
      if (records.length === 0) {
        onNotice({ type: 'error', text: 'File CSV kosong atau tidak memiliki baris data. Gunakan tombol Template.' });
        return;
      }
      if (records.length > 500) {
        onNotice({ type: 'error', text: 'Maksimal 500 baris per import.' });
        return;
      }
      let baru = 0;
      let ubah = 0;
      const gagal: string[] = [];

      if (jenis) {
        const ada = new Map((await ambilSemua((p) => fetchReferensi(jenis, filterApi('ALL', p, 100)))).map((r) => [r.kode.toUpperCase(), r.id]));
        for (const [i, r] of records.entries()) {
          try {
            const payload = payloadReferensi(jenis, r);
            const id = ada.get(payload.kode) ?? null;
            await simpanReferensi(id, payload);
            if (id) ubah++;
            else baru++;
          } catch (err) {
            gagal.push(`baris ${i + 2}: ${err instanceof BarisTidakValid ? err.message : pesanError(err)}`);
          }
        }
      } else {
        const semua = await ambilSemua((p) => fetchPemeriksaan(filterApi('ALL', p, 100)));
        const ada = new Map(semua.map((x) => [x.kode.toUpperCase(), x]));
        for (const [i, r] of records.entries()) {
          try {
            const lama = ada.get((r.kode || '').toUpperCase());
            if (mapping) {
              if (!lama) throw new BarisTidakValid(`pemeriksaan "${r.kode}" tidak ditemukan`);
              await simpanPemeriksaan(lama.id, payloadMapping(r, lama));
              ubah++;
            } else {
              await simpanPemeriksaan(lama?.id ?? null, payloadPemeriksaan(r, opsi));
              if (lama) ubah++;
              else baru++;
            }
          } catch (err) {
            gagal.push(`baris ${i + 2}: ${err instanceof BarisTidakValid ? err.message : pesanError(err)}`);
          }
        }
      }

      const ringkas = `Import selesai: ${baru} ditambahkan, ${ubah} diperbarui, ${gagal.length} gagal.`;
      onNotice({
        type: gagal.length ? 'error' : 'success',
        text: gagal.length ? `${ringkas} ${gagal.slice(0, 3).join('; ')}${gagal.length > 3 ? '; …' : ''}` : ringkas,
      });
      setPage(1);
      setReload((k) => k + 1);
      onChanged();
    } catch (err) {
      onNotice({ type: 'error', text: pesanError(err, 'Gagal mengimpor data.') });
    } finally {
      setProses(null);
    }
  };

  const handleToggle = async (b: Baris) => {
    setBusyId(b.id);
    try {
      const res = b.exam ? await ubahStatusPemeriksaan(b.id, !b.aktif) : await ubahStatusReferensi(b.id, !b.aktif);
      onNotice({ type: 'success', text: res.message });
      setReload((k) => k + 1);
      onChanged();
    } catch (e) {
      onNotice({ type: 'error', text: pesanError(e, 'Gagal mengubah status.') });
    } finally {
      setBusyId(null);
    }
  };

  const bukaTambah = () => (jenis ? setFormRef({ item: null }) : setFormExam({ item: null }));
  const bukaUbah = (b: Baris) => (b.ref ? setFormRef({ item: b.ref }) : b.exam ? setFormExam({ item: b.exam }) : undefined);
  const urutanBaru = (hasil.total || 0) + 1;
  const selesaiSimpan = (message: string) => {
    setFormExam(null);
    setFormRef(null);
    onNotice({ type: 'success', text: message });
    setReload((k) => k + 1);
    onChanged();
  };

  return (
    <section className={`${KARTU} overflow-hidden`}>
      <div className="p-5 space-y-4">
        {/* 3 Mini-Cards Statistik */}
        <div className="flex flex-wrap items-center gap-3">
          {statistik.map((s) => (
            <div key={s.label} className={`min-w-[116px] rounded-xl border px-4 py-3 ${s.cls}`}>
              <p className={`text-[11px] font-semibold ${s.lbl}`}>{s.label}</p>
              <p className="text-lg sm:text-xl font-extrabold text-[#0f3d56] mt-0.5 tabular-nums">{s.value ?? '—'}</p>
            </div>
          ))}
        </div>

        {/* Pencarian & Status Data */}
        <div className="flex flex-wrap items-end gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={mapping ? 'Cari Kode, Nama, atau LOINC' : 'Cari Kode atau Nama'}
              aria-label={`Cari ${tab.label}`}
              className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
          </div>

          <div>
            <label htmlFor="filter-rad-status" className="block text-[11px] font-bold text-[#0f3d56] mb-1.5">
              {mapping ? 'Status Pemetaan' : 'Status Data'}
            </label>
            <PilihanKecil
              id="filter-rad-status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">Semua Status</option>
              {mapping ? (
                <>
                  <option value="siap">Siap SATUSEHAT</option>
                  <option value="perlu_dilengkapi">Perlu dilengkapi</option>
                </>
              ) : (
                <>
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </>
              )}
            </PilihanKecil>
          </div>
        </div>

        {/* Baris Tombol Template, Semua Data, Export Data, Import Data, + Tambah */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button type="button" onClick={() => void handleDownloadCsv(true)} className={BTN_OUTLINE}>
            <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
            <span>Template</span>
          </button>

          <PilihanKecil aria-label="Cakupan Ekspor Data" value={exportScope} onChange={(e) => setExportScope(e.target.value as 'ALL' | 'AKTIF' | 'FILTERED')}>
            <option value="ALL">Semua Data</option>
            <option value="AKTIF">Data Aktif</option>
            <option value="FILTERED">Sesuai Filter</option>
          </PilihanKecil>

          <button type="button" onClick={() => void handleDownloadCsv(false)} disabled={proses !== null} className={BTN_OUTLINE}>
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>{proses === 'export' ? 'Mengekspor...' : 'Export Data'}</span>
          </button>

          {bisaKelola && (
            <>
              <input ref={importRef} type="file" accept=".csv,text/csv" onChange={(e) => void handleImportCsv(e)} className="hidden" />
              <button type="button" onClick={() => importRef.current?.click()} disabled={proses !== null} className={BTN_OUTLINE}>
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>{proses === 'import' ? 'Mengimpor...' : 'Import Data'}</span>
              </button>

              {!mapping && (
                <button type="button" onClick={bukaTambah} className={BTN_PRIMARY}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah {tab.singularLabel.toLowerCase()}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Tabel Data Katalog Radiologi */}
      <div className={`overflow-x-auto border-t border-slate-200/80 transition-opacity ${loading ? 'opacity-60' : ''}`}>
        <table className="w-full text-left border-collapse min-w-[880px]">
          <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-500">
            <tr>
              <th className="pl-5 pr-3 py-3.5">Kode</th>
              <th className="px-3 py-3.5">Nama</th>
              <th className="px-3 py-3.5">{tab.secondaryColumnHeader}</th>
              <th className="px-3 py-3.5">{mapping ? 'SATUSEHAT' : 'Status'}</th>
              <th className="px-3 py-3.5">Urutan</th>
              <th className="pl-3 pr-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200/70 text-xs">
            {hasil.rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 px-5 text-center text-slate-400">
                  {loading ? 'Memuat data...' : `Tidak ada data ${tab.label.toLowerCase()} yang sesuai filter pencarian.`}
                </td>
              </tr>
            ) : (
              hasil.rows.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="pl-5 pr-3 py-3.5 align-middle whitespace-nowrap">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200/70 font-mono text-[11px] font-bold text-[#0284c7] uppercase">{item.kode}</span>
                  </td>
                  <td className="px-3 py-3.5 align-middle font-bold text-[#0f3d56] whitespace-nowrap">{item.nama}</td>
                  <td className="px-3 py-3.5 align-middle text-slate-500 whitespace-nowrap">{item.sekunder}</td>
                  <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                    {mapping && item.exam ? (
                      <span className={item.exam.satuSehat.status === 'siap' ? BADGE_AKTIF : BADGE_NONAKTIF}>{item.exam.satuSehat.status === 'siap' ? 'Siap' : 'Perlu dilengkapi'}</span>
                    ) : (
                      <span className={item.aktif ? BADGE_AKTIF : BADGE_NONAKTIF}>{item.aktif ? 'Aktif' : 'Nonaktif'}</span>
                    )}
                  </td>
                  <td className="px-3 py-3.5 align-middle text-slate-600 tabular-nums whitespace-nowrap">{item.urutan}</td>
                  <td className="pl-3 pr-5 py-3.5 align-middle text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      {mapping && item.exam && (
                        <button type="button" onClick={() => setKesiapan(item.exam ?? null)} className={BTN_ROW}>
                          <ShieldCheck className="w-3.5 h-3.5 text-[#008ba6]" />
                          <span>Kesiapan</span>
                        </button>
                      )}
                      {bisaKelola && (
                        <button type="button" onClick={() => bukaUbah(item)} className={BTN_ROW}>
                          <Pencil className="w-3.5 h-3.5 text-slate-500" />
                          <span>{mapping ? 'Petakan' : 'Ubah'}</span>
                        </button>
                      )}
                      {bisaKelola && !mapping && (
                        <button type="button" onClick={() => void handleToggle(item)} disabled={busyId === item.id} className={BTN_ROW}>
                          {item.aktif ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                              <span>Nonaktifkan</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5 text-[#008ba6]" />
                              <span>Aktifkan</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <PaginasiRadiologi
        page={Math.min(page, hasil.lastPage)}
        lastPage={hasil.lastPage}
        total={hasil.total}
        pageSize={pageSize}
        satuan={tab.singularLabel}
        onPage={setPage}
        onPageSize={(n) => {
          setPageSize(n);
          setPage(1);
        }}
      />

      {/* Catatan Sumber Data Bawah Kartu Katalog */}
      <div className="px-5 py-3 border-t border-slate-100 text-[11px] text-slate-400">
        {mapping
          ? 'Pemetaan mengikuti SATUSEHAT: LOINC (ServiceRequest.code), DICOM (ImagingStudy.modality), SNOMED CT (bodySite), ICD-9-CM (Procedure).'
          : 'Sumber data: katalog radiologi terkonfigurasi · Tidak ada data eksternal yang diasumsikan.'}
      </div>

      {formExam && (
        <FormPemeriksaan initial={formExam.item} opsi={opsi} urutanAwal={urutanBaru} fokusMapping={mapping} onClose={() => setFormExam(null)} onSaved={(_, m) => selesaiSimpan(m)} />
      )}
      {formRef && jenis && <FormReferensi jenis={jenis} initial={formRef.item} opsi={opsi} urutanAwal={urutanBaru} onClose={() => setFormRef(null)} onSaved={(_, m) => selesaiSimpan(m)} />}
      {kesiapan && (
        <PanelKesiapan
          key={kesiapan.id}
          item={kesiapan}
          bisaKelola={bisaKelola}
          onClose={() => setKesiapan(null)}
          onEdit={() => {
            setFormExam({ item: kesiapan });
            setKesiapan(null);
          }}
        />
      )}
    </section>
  );
}
