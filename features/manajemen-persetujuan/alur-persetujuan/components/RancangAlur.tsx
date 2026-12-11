'use client';

import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Check, FileText, ListPlus, Loader2, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import type { AlurPersetujuan, OpsiAlur, SimpanAlurPayload, TargetPenyetuju, TipeTarget } from '@/types/domain/persetujuan';

interface TahapDraft {
  key: string;
  nama: string;
  tipe: TipeTarget;
  cari: string;
  pilihan: string;
  targets: TargetPenyetuju[];
}

let seq = 0;
const tahapBaru = (data?: Partial<TahapDraft>): TahapDraft => ({ key: `t${++seq}`, nama: '', tipe: 'peran', cari: '', pilihan: '', targets: [], ...data });

const INPUT = 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15';

/** Form rancang alur: nama, jenis dokumen, rantai tahap + penyetuju, lalu tinjau → simpan draf / terbitkan. */
export default function RancangAlur({
  opsi,
  initial,
  busy,
  onSubmit,
  onCancelEdit,
}: {
  opsi: OpsiAlur;
  initial: AlurPersetujuan | null;
  busy: boolean;
  /** Mengembalikan pesan error, atau null bila berhasil. */
  onSubmit: (payload: SimpanAlurPayload) => Promise<string | null>;
  onCancelEdit: () => void;
}) {
  const [nama, setNama] = useState(initial?.nama ?? '');
  const [jenis, setJenis] = useState<string[]>(initial?.jenisDokumen.map((j) => j.kode) ?? []);
  const [tahapan, setTahapan] = useState<TahapDraft[]>(
    initial?.tahapan.length ? initial.tahapan.map((t) => tahapBaru({ nama: t.nama, targets: t.targets })) : [tahapBaru()],
  );
  const [aktif, setAktif] = useState(initial ? initial.aktif || initial.versiTerbit === null : true);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState(false);

  const direktori = useMemo<Record<TipeTarget, TargetPenyetuju[]>>(
    () => ({
      peran: opsi.peran.map((p) => ({ type: 'peran', value: p.value, label: `Peran: ${p.label}` })),
      pengguna: opsi.pengguna.map((u) => ({ type: 'pengguna', value: u.value, label: u.label })),
    }),
    [opsi],
  );
  const infoPengguna = useMemo(() => new Map(opsi.pengguna.map((u) => [u.value, u])), [opsi]);

  const ubah = (key: string, patch: Partial<TahapDraft>) => setTahapan((prev) => prev.map((t) => (t.key === key ? { ...t, ...patch } : t)));

  const geser = (i: number, arah: -1 | 1) =>
    setTahapan((prev) => {
      const j = i + arah;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const tambahTarget = (t: TahapDraft) => {
    const target = direktori[t.tipe].find((x) => x.value === t.pilihan);
    if (!target || t.targets.some((x) => x.type === target.type && x.value === target.value)) return;
    ubah(t.key, { targets: [...t.targets, target], pilihan: '' });
  };

  const validasi = (): string | null => {
    if (nama.trim().length < 3) return 'Nama alur wajib diisi (minimal 3 karakter).';
    if (jenis.length === 0) return 'Pilih minimal satu jenis dokumen.';
    const kosong = tahapan.findIndex((t) => !t.nama.trim());
    if (kosong !== -1) return `Nama tahap ${kosong + 1} wajib diisi.`;
    const tanpaTarget = tahapan.findIndex((t) => t.targets.length === 0);
    if (tanpaTarget !== -1) return `Tahap ${tanpaTarget + 1} belum punya penyetuju.`;
    return null;
  };

  const bukaTinjau = () => {
    const err = validasi();
    setError(err);
    if (!err) setReview(true);
  };

  const simpan = async (terbitkan: boolean) => {
    const err = await onSubmit({
      nama: nama.trim(),
      jenisDokumen: jenis,
      tahapan: tahapan.map((t) => ({ nama: t.nama.trim(), targets: t.targets.map(({ type, value }) => ({ type, value })) })),
      terbitkan,
      aktif: terbitkan && aktif,
    });
    setReview(false);
    setError(err);
  };

  const labelJenis = (kode: string) => opsi.jenisDokumen.find((j) => j.kode === kode)?.label ?? kode;

  return (
    <>
      <div className="pb-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-wider uppercase text-slate-400">{initial ? 'SUNTING ALUR' : 'ALUR BARU'}</p>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56] dark:text-slate-100 mt-0.5">Rancang Alur Persetujuan</h2>
          <p className="text-xs text-slate-500 mt-0.5">Simpan sebagai draf; hanya versi yang diterbitkan yang dipakai untuk pengajuan berikutnya.</p>
        </div>
        {initial && (
          <button type="button" onClick={onCancelEdit} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            Batal sunting
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_310px] gap-6 pt-5 items-start">
        <div className="space-y-6">
          {/* Nama */}
          <div>
            <label htmlFor="input-nama-alur" className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              Nama alur <span className="text-amber-700 font-semibold">wajib</span>
            </label>
            <input id="input-nama-alur" type="text" value={nama} maxLength={150} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Pembelian rutin klinik" className={`w-full max-w-md px-3.5 py-2.5 ${INPUT}`} />
          </div>

          {/* Jenis dokumen */}
          <fieldset>
            <legend className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2.5">
              Jenis dokumen <span className="text-[11px] font-normal text-slate-400">pilih satu atau lebih</span>
            </legend>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {opsi.jenisDokumen.map((doc) => {
                const checked = jenis.includes(doc.kode);
                return (
                  <label
                    key={doc.kode}
                    className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer select-none transition-all ${
                      checked ? 'bg-[#f0f9fb]/70 border-[#009bb8] dark:bg-cyan-950/30' : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-700 hover:border-[#009bb8]/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setJenis((prev) => (checked ? prev.filter((k) => k !== doc.kode) : [...prev, doc.kode]))}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-[#009bb8] cursor-pointer"
                    />
                    <FileText className={`w-4 h-4 mt-0.5 shrink-0 ${checked ? 'text-[#008ba6]' : 'text-emerald-600'}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0f3d56] dark:text-slate-100">{doc.label}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {doc.modul} · {doc.keputusan.join(' · ')}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Tahapan */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <p className="text-[11px] font-bold tracking-wider uppercase text-slate-400">RANTAI TAHAPAN</p>
                <h3 className="text-sm sm:text-base font-extrabold text-[#0f3d56] dark:text-slate-100">Urutan keputusan</h3>
              </div>
              <button
                type="button"
                disabled={tahapan.length >= 10}
                onClick={() => setTahapan((prev) => [...prev, tahapBaru()])}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-40"
              >
                <ListPlus className="w-4 h-4 text-[#008ba6]" />
                <span>Tambah tahap</span>
              </button>
            </div>

            <div className="space-y-3.5">
              {tahapan.map((t, i) => {
                const q = t.cari.trim().toLowerCase();
                const tersedia = direktori[t.tipe].filter((x) => {
                  if (t.targets.some((s) => s.type === x.type && s.value === x.value)) return false;
                  if (!q) return true;
                  const u = infoPengguna.get(x.value);
                  return x.label.toLowerCase().includes(q) || (t.tipe === 'pengguna' && (u?.username.toLowerCase().includes(q) || u?.peran?.toLowerCase().includes(q)));
                });
                return (
                  <div key={t.key} className="rounded-xl border border-[#009bb8]/70 bg-white dark:bg-slate-900 p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className="w-7 h-7 rounded-full bg-[#e6f6fa] text-[#008ba6] text-xs font-extrabold flex items-center justify-center shrink-0 mt-5">{String(i + 1).padStart(2, '0')}</span>
                      <div className="flex-1 min-w-0 space-y-3.5">
                        <div>
                          <label htmlFor={`nama-tahap-${t.key}`} className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                            Nama tahap <span className="text-amber-700 font-semibold">wajib</span>
                          </label>
                          <div className="flex items-center gap-2">
                            <input id={`nama-tahap-${t.key}`} type="text" maxLength={100} value={t.nama} onChange={(e) => ubah(t.key, { nama: e.target.value })} placeholder="Contoh: Tinjauan kepala unit" className={`flex-1 px-3.5 py-2 ${INPUT}`} />
                            <div className="flex items-center gap-1 shrink-0">
                              <button type="button" disabled={i === 0} onClick={() => geser(i, -1)} aria-label="Geser tahap ke atas" className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 disabled:opacity-35 flex items-center justify-center text-slate-500 cursor-pointer">
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" disabled={i === tahapan.length - 1} onClick={() => geser(i, 1)} aria-label="Geser tahap ke bawah" className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 disabled:opacity-35 flex items-center justify-center text-slate-500 cursor-pointer">
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button type="button" disabled={tahapan.length <= 1} onClick={() => setTahapan((prev) => prev.filter((x) => x.key !== t.key))} aria-label="Hapus tahap" className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-35 flex items-center justify-center text-slate-500 cursor-pointer">
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            Penyetuju <span className="text-[11px] font-normal text-slate-400">salah satu dari daftar ini cukup untuk menyelesaikan tahap</span>
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-[180px_1fr] gap-2">
                            <select
                              aria-label="Jenis penyetuju"
                              value={t.tipe}
                              onChange={(e) => ubah(t.key, { tipe: e.target.value as TipeTarget, pilihan: '', cari: '' })}
                              className={`px-3 py-2 font-semibold ${INPUT}`}
                            >
                              <option value="peran">Peran</option>
                              <option value="pengguna">Pengguna tertentu</option>
                            </select>
                            {t.tipe === 'pengguna' && (
                              <div className="relative">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input type="search" aria-label="Cari pengguna" value={t.cari} onChange={(e) => ubah(t.key, { cari: e.target.value })} placeholder="Cari nama, username, atau peran..." className={`w-full pl-8 pr-3 py-2 ${INPUT}`} />
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <select aria-label="Pilih penyetuju" value={t.pilihan} onChange={(e) => ubah(t.key, { pilihan: e.target.value })} className={`flex-1 px-3 py-2 font-semibold ${INPUT}`}>
                              <option value="">{tersedia.length ? 'Pilih penyetuju...' : 'Tidak ada pilihan'}</option>
                              {tersedia.map((x) => {
                                const u = t.tipe === 'pengguna' ? infoPengguna.get(x.value) : undefined;
                                return (
                                  <option key={x.value} value={x.value}>
                                    {x.label}
                                    {u ? ` (@${u.username}${u.peran ? ` · ${u.peran}` : ''})` : ''}
                                  </option>
                                );
                              })}
                            </select>
                            <button type="button" disabled={!t.pilihan} onClick={() => tambahTarget(t)} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-[#f0f9fb] hover:border-[#009bb8] text-xs font-semibold text-[#008ba6] disabled:opacity-40 cursor-pointer">
                              <Plus className="w-3.5 h-3.5" />
                              <span>Tambah</span>
                            </button>
                          </div>
                          {t.targets.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              {t.targets.map((x) => (
                                <span key={`${x.type}:${x.value}`} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#f0f9fb] dark:bg-cyan-950/40 border border-cyan-200/80 dark:border-cyan-800 text-[11px] font-semibold text-[#008ba6]">
                                  {x.label}
                                  <button type="button" aria-label={`Hapus ${x.label}`} onClick={() => ubah(t.key, { targets: t.targets.filter((s) => s !== x) })} className="hover:text-rose-600 cursor-pointer">
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 p-3.5 cursor-pointer select-none">
            <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-[#009bb8] cursor-pointer" />
            <div>
              <p className="text-xs font-bold text-[#0f3d56] dark:text-slate-100">Aktifkan saat diterbitkan</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Satu jenis dokumen hanya boleh dilayani satu alur aktif. Draf tidak memengaruhi alur yang sedang berlaku.</p>
            </div>
          </label>

          {error && (
            <div role="alert" className="rounded-xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-2 bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
              <span>{error}</span>
              <button type="button" aria-label="Tutup pesan" onClick={() => setError(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button type="button" disabled={busy} onClick={bukaTinjau} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
              <Check className="w-4 h-4 stroke-[2.2]" />
              <span>Tinjau sebelum simpan</span>
            </button>
          </div>
        </div>

        {/* Pratinjau */}
        <aside className="rounded-xl border border-slate-200/90 dark:border-slate-700 bg-[#f8fafc]/70 dark:bg-slate-800/50 p-4 sm:p-5 xl:sticky xl:top-4">
          <p className="text-[11px] font-bold tracking-wider uppercase text-slate-400">PRATINJAU RANTAI</p>
          <h3 className="text-base font-extrabold text-[#0f3d56] dark:text-slate-100 mt-1 wrap-break-word">{nama.trim() || 'Nama alur Anda'}</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {jenis.length} jenis dokumen · {tahapan.length} tahap · {aktif ? 'aktif saat terbit' : 'nonaktif'}
          </p>
          <ol className="mt-4 space-y-2.5">
            {tahapan.map((t, i) => (
              <li key={t.key} className="flex items-start gap-2.5 text-xs">
                <span className="w-6 h-6 rounded-full bg-[#e6f6fa] text-[#008ba6] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">{String(i + 1).padStart(2, '0')}</span>
                <div className="min-w-0">
                  <p className="font-bold text-[#0f3d56] dark:text-slate-100 truncate">{t.nama.trim() || `Tahap ${i + 1}`}</p>
                  <p className="text-[11px] text-slate-400">{t.targets.length ? t.targets.map((x) => x.label).join(' · ') : 'belum ada penyetuju'}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="border-t border-slate-200/70 dark:border-slate-700 mt-4 pt-3 flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-4 h-4 text-[#008ba6] shrink-0" />
            <span>Pengajuan yang berjalan tetap memakai versi saat diajukan.</span>
          </div>
        </aside>
      </div>

      {review &&
        createPortal(
        <div className="fixed inset-0 z-[100] bg-slate-900/40 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="judul-tinjau-alur">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">KONFIRMASI ALUR</p>
                <h3 id="judul-tinjau-alur" className="text-base font-extrabold text-[#0f3d56] dark:text-slate-100">Tinjau Sebelum Simpan</h3>
              </div>
              <button type="button" aria-label="Tutup" disabled={busy} onClick={() => setReview(false)} className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs max-h-[60vh] overflow-y-auto">
              <div>
                <p className="text-slate-400">Nama alur</p>
                <p className="text-sm font-bold text-[#0f3d56] dark:text-slate-100 mt-0.5">{nama.trim()}</p>
              </div>
              <div>
                <p className="text-slate-400 mb-1.5">Jenis dokumen ({jenis.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {jenis.map((k) => (
                    <span key={k} className="px-2.5 py-1 rounded-md bg-[#f0f9fb] dark:bg-cyan-950/40 border border-cyan-200/80 dark:border-cyan-800 text-[#008ba6] font-semibold">{labelJenis(k)}</span>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-slate-400 mb-1.5">Rangkaian tahapan ({tahapan.length})</p>
                <ol className="space-y-1.5">
                  {tahapan.map((t, i) => (
                    <li key={t.key} className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2">
                      <p className="font-bold text-[#0f3d56] dark:text-slate-100">
                        {i + 1}. {t.nama.trim()}
                      </p>
                      <p className="text-slate-500">{t.targets.map((x) => x.label).join(' · ')}</p>
                    </li>
                  ))}
                </ol>
              </div>
              <p className="text-slate-500">
                <b>Terbitkan</b> membuat versi baru yang dipakai pengajuan berikutnya{aktif ? ' dan mengaktifkan alur' : ''}. <b>Simpan draf</b> tidak mengubah alur yang sedang berlaku.
              </p>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-end gap-2">
              <button type="button" disabled={busy} onClick={() => void simpan(false)} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50">
                Simpan sebagai Draf
              </button>
              <button type="button" disabled={busy} onClick={() => void simpan(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Simpan &amp; Terbitkan
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
