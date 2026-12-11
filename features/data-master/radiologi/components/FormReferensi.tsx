'use client';

import React, { useState } from 'react';
import type { JenisReferensiRadiologi, OpsiRadiologi, ReferensiRadiologi, RuteKontras, SimpanReferensiPayload, TipeInputParameter } from '@/types/domain/radiologi';
import { errorField, pesanError, simpanReferensi } from '../services/radiologiApi';
import { AksiForm, INPUT, INPUT_MONO, LABEL, ModalRadiologi, PesanField, PesanGagal, SELECT } from './tampilan';
import { CATALOG_TABS } from './katalogTabs';

type Props = {
  jenis: JenisReferensiRadiologi;
  initial: ReferensiRadiologi | null;
  opsi: OpsiRadiologi;
  urutanAwal: number;
  onClose: () => void;
  onSaved: (data: ReferensiRadiologi, message: string) => void;
};

const JUDUL: Record<JenisReferensiRadiologi, { eyebrow: string; tunggal: string }> = {
  kategori: { eyebrow: 'KATALOG RADIOLOGI', tunggal: 'Kategori' },
  modalitas: { eyebrow: 'KATALOG RADIOLOGI', tunggal: 'Modalitas' },
  proyeksi: { eyebrow: 'KATALOG RADIOLOGI', tunggal: 'Proyeksi' },
  lokasi_anatomi: { eyebrow: 'KATALOG RADIOLOGI', tunggal: 'Lokasi Anatomi' },
  bahan_kontras: { eyebrow: 'KATALOG RADIOLOGI', tunggal: 'Bahan Kontras' },
  alat: { eyebrow: 'KONFIGURASI OPERASIONAL', tunggal: 'Perangkat Radiologi' },
  parameter: { eyebrow: 'KONFIGURASI OPERASIONAL', tunggal: 'Definisi Parameter' },
};

const SIMPAN: Partial<Record<JenisReferensiRadiologi, string>> = { alat: 'Simpan Perangkat', parameter: 'Simpan Parameter' };

export default function FormReferensi({ jenis, initial, opsi, urutanAwal, onClose, onSaved }: Props) {
  const judul = JUDUL[jenis];
  const labelSekunder = CATALOG_TABS.find((t) => t.jenis === jenis)?.secondaryColumnHeader ?? 'Keterangan';
  const [f, setF] = useState({
    kode: initial?.kode ?? '',
    nama: initial?.nama ?? '',
    keterangan: initial?.keterangan ?? '',
    urutan: initial?.urutan ?? urutanAwal,
    kodeStandar: initial?.kodeStandar ?? '',
    displayStandar: initial?.displayStandar ?? '',
    rute: (initial?.rute ?? '') as RuteKontras | '',
    modalitasId: initial?.modalitas?.id ? String(initial.modalitas.id) : '',
    merkTipe: initial?.merkTipe ?? '',
    nomorSeri: initial?.nomorSeri ?? '',
    aeTitle: initial?.aeTitle ?? '',
    satuan: initial?.satuan ?? 'kVp',
    tipeInput: (initial?.tipeInput ?? 'Angka') as TipeInputParameter,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [gagal, setGagal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const pilihDicom = (kode: string) => {
    const d = opsi.dicom.find((x) => x.kode === kode);
    setF((p) => ({ ...p, kodeStandar: kode, kode: p.kode || kode, nama: p.nama || d?.nama || '' }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: SimpanReferensiPayload = {
      jenis: initial ? undefined : jenis,
      kode: f.kode.trim().toUpperCase().replace(/\s+/g, '-'),
      nama: f.nama.trim(),
      keterangan: f.keterangan.trim() || null,
      urutan: Math.max(0, Number(f.urutan) || 0),
    };
    if (jenis === 'modalitas' || jenis === 'lokasi_anatomi' || jenis === 'bahan_kontras') {
      payload.kodeStandar = f.kodeStandar.trim() || null;
      payload.displayStandar = f.displayStandar.trim() || null;
    }
    if (jenis === 'bahan_kontras' && f.rute) payload.rute = f.rute;
    if (jenis === 'alat') {
      payload.modalitasId = f.modalitasId ? Number(f.modalitasId) : undefined;
      payload.merkTipe = f.merkTipe.trim() || null;
      payload.nomorSeri = f.nomorSeri.trim() || null;
      payload.aeTitle = f.aeTitle.trim() || null;
    }
    if (jenis === 'parameter') {
      payload.satuan = f.satuan.trim();
      payload.tipeInput = f.tipeInput;
    }

    setBusy(true);
    setErrors({});
    setGagal(null);
    try {
      const res = await simpanReferensi(initial?.id ?? null, payload);
      onSaved(res.data, res.message);
    } catch (err) {
      const fe = errorField(err);
      setErrors(fe);
      if (Object.keys(fe).length === 0) setGagal(pesanError(err, 'Gagal menyimpan data.'));
    } finally {
      setBusy(false);
    }
  };

  const kodeUrutan = (labelKode: string, placeholder: string) => (
    <div className="grid grid-cols-3 gap-3">
      <div className="col-span-2">
        <label className={LABEL}>{labelKode}</label>
        <input type="text" required value={f.kode} onChange={set('kode')} placeholder={placeholder} maxLength={30} className={INPUT_MONO} />
        <PesanField pesan={errors.kode} />
      </div>
      <div>
        <label className={LABEL}>Urutan</label>
        <input type="number" min={0} required value={f.urutan} onChange={(e) => setF((p) => ({ ...p, urutan: Math.max(0, Number(e.target.value) || 0) }))} className={`${INPUT} font-semibold tabular-nums`} />
        <PesanField pesan={errors.urutan} />
      </div>
    </div>
  );

  const nama = (label: string, placeholder: string) => (
    <div>
      <label className={LABEL}>{label}</label>
      <input type="text" required value={f.nama} onChange={set('nama')} placeholder={placeholder} maxLength={150} className={INPUT} />
      <PesanField pesan={errors.nama} />
    </div>
  );

  const keterangan = (label: string, placeholder: string) => (
    <div>
      <label className={LABEL}>{label}</label>
      <input type="text" value={f.keterangan} onChange={set('keterangan')} placeholder={placeholder} maxLength={255} className={INPUT} />
      <PesanField pesan={errors.keterangan} />
    </div>
  );

  return (
    <ModalRadiologi eyebrow={initial ? initial.kode : judul.eyebrow} title={`${initial ? 'Ubah' : 'Tambah'} ${judul.tunggal}`} onClose={onClose} busy={busy}>
      <form onSubmit={submit} className="p-5 space-y-3.5 text-xs overflow-y-auto">
        {jenis === 'alat' ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Kode Alat</label>
                <input type="text" required value={f.kode} onChange={set('kode')} placeholder="ALAT-DR-01" maxLength={30} className={INPUT_MONO} />
                <PesanField pesan={errors.kode} />
              </div>
              <div>
                <label className={LABEL}>Modalitas</label>
                <select required value={f.modalitasId} onChange={set('modalitasId')} className={SELECT}>
                  <option value="">Pilih modalitas</option>
                  {opsi.modalitas.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nama} ({m.kodeStandar})
                    </option>
                  ))}
                </select>
                <PesanField pesan={errors.modalitasId} />
              </div>
            </div>
            {nama('Nama Perangkat', 'Contoh: Mesin X-Ray Digital Ruang 1')}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Merk &amp; Tipe</label>
                <input type="text" value={f.merkTipe} onChange={set('merkTipe')} placeholder="Contoh: Fujifilm FDR" maxLength={100} className={INPUT} />
                <PesanField pesan={errors.merkTipe} />
              </div>
              <div>
                <label className={LABEL}>Nomor Seri (Opsional)</label>
                <input type="text" value={f.nomorSeri} onChange={set('nomorSeri')} placeholder="SN-..." maxLength={60} className={`${INPUT} font-mono`} />
                <PesanField pesan={errors.nomorSeri} />
              </div>
            </div>
            <div>
              <label className={LABEL}>AE Title DICOM (Opsional)</label>
              <input type="text" value={f.aeTitle} onChange={set('aeTitle')} placeholder="Contoh: DR_RUANG1" maxLength={16} className={INPUT_MONO} />
              <PesanField pesan={errors.aeTitle} />
              <p className="text-[11px] text-slate-400 mt-1">Dipakai DICOM Router untuk mengenali alat pengirim citra ke SATUSEHAT (maks. 16 karakter).</p>
            </div>
          </>
        ) : jenis === 'parameter' ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL}>Kode Parameter</label>
                <input type="text" required value={f.kode} onChange={set('kode')} placeholder="EXP-KVP" maxLength={30} className={INPUT_MONO} />
                <PesanField pesan={errors.kode} />
              </div>
              <div>
                <label className={LABEL}>Satuan</label>
                <input type="text" required value={f.satuan} onChange={set('satuan')} placeholder="kVp / mAs / mGy" maxLength={20} className={INPUT} />
                <PesanField pesan={errors.satuan} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">{nama('Nama Parameter', 'Contoh: Tegangan Tabung (kVp)')}</div>
              <div>
                <label className={LABEL}>Tipe Input</label>
                <select value={f.tipeInput} onChange={set('tipeInput')} className={SELECT}>
                  <option value="Angka">Angka</option>
                  <option value="Teks">Teks</option>
                  <option value="Pilihan">Pilihan</option>
                </select>
                <PesanField pesan={errors.tipeInput} />
              </div>
            </div>
            {keterangan('Keterangan (Opsional)', 'Catatan penggunaan saat akuisisi')}
          </>
        ) : (
          <>
            {jenis === 'modalitas' && (
              <div>
                <label className={LABEL}>Kode DICOM</label>
                <select required value={f.kodeStandar} onChange={(e) => pilihDicom(e.target.value)} className={SELECT}>
                  <option value="">Pilih kode DICOM</option>
                  {opsi.dicom.map((d) => (
                    <option key={d.kode} value={d.kode}>
                      {d.kode} · {d.nama}
                    </option>
                  ))}
                </select>
                <PesanField pesan={errors.kodeStandar} />
              </div>
            )}
            {kodeUrutan(`Kode ${judul.tunggal}`, jenis === 'proyeksi' ? 'Contoh: AP' : 'Contoh: RAD-KONVENSIONAL')}
            {nama(`Nama ${judul.tunggal}`, jenis === 'lokasi_anatomi' ? 'Contoh: Thorax' : 'Contoh: Radiologi Konvensional (X-Ray)')}

            {jenis === 'lokasi_anatomi' && (
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={LABEL}>Kode SNOMED CT</label>
                  <input type="text" inputMode="numeric" required value={f.kodeStandar} onChange={set('kodeStandar')} placeholder="51185008" maxLength={18} className={`${INPUT} font-mono`} />
                </div>
                <div className="col-span-2">
                  <label className={LABEL}>Nama SNOMED CT</label>
                  <input type="text" required value={f.displayStandar} onChange={set('displayStandar')} placeholder="Contoh: Thoracic structure" maxLength={150} className={INPUT} />
                </div>
                <div className="col-span-3 -mt-2">
                  <PesanField pesan={errors.kodeStandar ?? errors.displayStandar} />
                </div>
              </div>
            )}

            {jenis === 'bahan_kontras' && (
              <>
                <div>
                  <label className={LABEL}>Rute Pemberian</label>
                  <select required value={f.rute} onChange={set('rute')} className={SELECT}>
                    <option value="">Pilih rute</option>
                    {opsi.ruteKontras.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                  <PesanField pesan={errors.rute} />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className={LABEL}>Kode KFA (Opsional)</label>
                    <input type="text" inputMode="numeric" value={f.kodeStandar} onChange={set('kodeStandar')} placeholder="93xxxxxx" maxLength={12} className={`${INPUT} font-mono`} />
                  </div>
                  <div className="col-span-2">
                    <label className={LABEL}>Nama KFA</label>
                    <input type="text" value={f.displayStandar} onChange={set('displayStandar')} disabled={!f.kodeStandar} maxLength={150} className={INPUT} />
                  </div>
                  <div className="col-span-3 -mt-2">
                    <PesanField pesan={errors.kodeStandar ?? errors.displayStandar} />
                  </div>
                </div>
              </>
            )}

            {keterangan(
              jenis === 'kategori' || jenis === 'proyeksi' ? labelSekunder : 'Keterangan (Opsional)',
              jenis === 'proyeksi' ? 'Contoh: Arah sinar dari anterior ke posterior' : jenis === 'bahan_kontras' ? 'Contoh: Kontras non-ionik rendah osmolar' : 'Contoh: Pemeriksaan foto polos standar & kontras',
            )}
          </>
        )}

        <PesanGagal pesan={gagal} />
        <AksiForm onBatal={onClose} busy={busy} labelSimpan={SIMPAN[jenis] ?? (initial ? 'Simpan Perubahan' : 'Simpan Data')} />
      </form>
    </ModalRadiologi>
  );
}
