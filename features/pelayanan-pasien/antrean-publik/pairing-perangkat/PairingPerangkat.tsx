'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, KeyRound, Loader2, MonitorSmartphone, RefreshCw } from 'lucide-react';
import type { ProfilPerangkatPublik } from '@/types/domain/perangkatPublik';
import { encodeQr, qrSvgPath } from '@/lib/qr/qrEncoder';
import {
  AWALAN_QR,
  aktivasiDenganKode,
  ambilKodePairing,
  cekPerangkatSaya,
  cekPermintaanQr,
  halamanPerangkat,
  mintaKodeQr,
} from '@/lib/perangkat-publik/perangkatApi';

const POLL_MS = 3000;

function QrSvg({ teks }: { teks: string }) {
  const { path, ukuran } = useMemo(() => qrSvgPath(encodeQr(teks)), [teks]);
  return (
    <svg viewBox={`0 0 ${ukuran} ${ukuran}`} className="h-full w-full" role="img" aria-label="QR pairing perangkat" shapeRendering="crispEdges">
      <rect width={ukuran} height={ukuran} fill="#fff" />
      <path d={path} fill="#0f3d56" />
    </svg>
  );
}

function sisaWaktu(sampai: string | null, sekarang: number): string {
  if (!sampai) return '';
  const s = Math.max(0, Math.floor((new Date(sampai).getTime() - sekarang) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** `kembali` hanya boleh path internal (bukan //domain lain). */
const tujuanAman = (kembali: string | null) => (kembali && kembali.startsWith('/') && !kembali.startsWith('//') ? kembali : null);

/** Bingkai halaman (di luar komponen agar input tidak dipasang ulang setiap render). */
function Rangka({ children }: { children: React.ReactNode }) {
  return (
  <main className="flex min-h-screen flex-col bg-slate-50 text-slate-800">
    <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-6 py-4 lg:px-10">
      <MonitorSmartphone className="h-6 w-6 text-[#009bb8]" aria-hidden />
      <p className="text-lg font-bold text-[#0f3d56]">Taramedic</p>
      <span className="text-slate-300" aria-hidden>
        /
      </span>
      <p className="text-sm font-semibold text-slate-500">Pairing perangkat</p>
    </header>
    <div className="flex flex-1 items-center justify-center p-6 lg:p-10">{children}</div>
  </main>
);
}

export default function PairingPerangkat() {
  const router = useRouter();
  const params = useSearchParams();
  const kembali = tujuanAman(params.get('kembali'));

  const [awal, setAwal] = useState<'memuat' | 'siap'>('memuat');
  const [sudah, setSudah] = useState<ProfilPerangkatPublik | null>(null);
  const [terhubung, setTerhubung] = useState<ProfilPerangkatPublik | null>(null);

  const [qr, setQr] = useState<{ kode: string; berlakuSampai: string; rahasia: string } | null>(null);
  const [galatQr, setGalatQr] = useState<string | null>(null);
  const [sekarang, setSekarang] = useState(() => Date.now());

  const [kode, setKode] = useState('');
  const [kirim, setKirim] = useState(false);
  const [galatKode, setGalatKode] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const tujuan = terhubung ? (kembali ?? halamanPerangkat(terhubung)) : null;

  // 1. Sudah terhubung sebelumnya?
  useEffect(() => {
    cekPerangkatSaya()
      .then((s) => setSudah(s.terhubung ? s.perangkat : null))
      .catch(() => undefined)
      .finally(() => setAwal('siap'));
  }, []);

  const mintaQr = useCallback(async () => {
    setGalatQr(null);
    try {
      setQr(await mintaKodeQr());
    } catch (e) {
      setQr(null);
      setGalatQr(e instanceof Error ? e.message : 'Gagal membuat kode.');
    }
  }, []);

  // 2. Kode QR untuk dipindai admin (hanya bila belum terhubung).
  useEffect(() => {
    if (awal !== 'siap' || sudah || terhubung) return;
    let batal = false;
    mintaKodeQr()
      .then((r) => !batal && setQr(r))
      .catch((e: unknown) => !batal && setGalatQr(e instanceof Error ? e.message : 'Gagal membuat kode.'));
    return () => {
      batal = true;
    };
  }, [awal, sudah, terhubung]);

  // 3. Polling: menunggu admin menekan "Hubungkan perangkat".
  useEffect(() => {
    if (!qr || terhubung) return;
    const t = setInterval(async () => {
      setSekarang(Date.now());
      try {
        const s = await cekPermintaanQr(qr.rahasia);
        if (s.status === 'terhubung' && s.perangkat) setTerhubung(s.perangkat);
        else if (s.status === 'kedaluwarsa') {
          // Hanya minta kode baru bila masa berlakunya memang habis. Kedaluwarsa lebih awal berarti
          // permintaan hilang di server: berhenti dan tampilkan tombol, jangan mengulang terus (429).
          if (new Date(qr.berlakuSampai).getTime() <= Date.now()) void mintaQr();
          else {
            setQr(null);
            setGalatQr('Kode pairing tidak ditemukan lagi di server. Buat kode baru.');
          }
        }
      } catch {
        // abaikan: dicoba lagi pada putaran berikutnya
      }
    }, POLL_MS);
    return () => clearInterval(t);
  }, [qr, terhubung, mintaQr]);

  // 4. Setelah terhubung: langsung buka halaman perangkat (Layar/Mesin Antrean), tanpa jeda.
  // router.replace (navigasi SPA) mempertahankan izin suara dari klik "Hubungkan" di halaman ini.
  useEffect(() => {
    if (tujuan) router.replace(tujuan);
  }, [tujuan, router]);

  const aktivasi = async (e: React.FormEvent) => {
    e.preventDefault();
    const k = ambilKodePairing(kode);
    if (!k) {
      setGalatKode('Kode terdiri dari 8 huruf/angka, contoh ABCD-2345.');
      inputRef.current?.focus();
      return;
    }
    setKirim(true);
    setGalatKode(null);
    try {
      setTerhubung(await aktivasiDenganKode(k));
    } catch (err) {
      setGalatKode(err instanceof Error ? err.message : 'Kode tidak valid.');
      inputRef.current?.focus();
    } finally {
      setKirim(false);
    }
  };

  if (awal === 'memuat') {
    return (
      <Rangka>
        <Loader2 className="h-8 w-8 animate-spin text-[#009bb8]" aria-label="Memuat" />
      </Rangka>
    );
  }

  if (terhubung && tujuan) {
    return (
      <Rangka>
        <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center" aria-live="polite">
          <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-500" aria-hidden />
          <h1 className="mt-4 text-3xl font-bold text-[#0f3d56]">Perangkat terhubung</h1>
          <p className="mt-2 text-lg text-slate-600">
            {terhubung.nama} <span className="text-slate-400">({terhubung.jenisLabel}, {terhubung.unitLabel})</span>
          </p>
          <p className="mt-6 inline-flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" aria-hidden />
            Membuka {terhubung.jenis === 'display' ? 'layar antrean' : 'mesin antrean'}…
          </p>
        </section>
      </Rangka>
    );
  }

  if (sudah) {
    return (
      <Rangka>
        <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" aria-hidden />
          <h1 className="mt-4 text-2xl font-bold text-[#0f3d56]">Perangkat ini sudah terhubung</h1>
          <p className="mt-2 text-base text-slate-600">
            {sudah.nama} <span className="text-slate-400">({sudah.jenisLabel}, {sudah.unitLabel})</span>
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => router.replace(kembali ?? halamanPerangkat(sudah))}
              className="rounded-xl bg-[#009bb8] px-6 py-3 text-base font-bold text-white hover:bg-[#00859e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#009bb8]/30"
            >
              Buka halaman {sudah.jenisLabel}
            </button>
            <button
              type="button"
              onClick={() => setSudah(null)}
              className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-base font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#009bb8]/30"
            >
              Hubungkan ulang
            </button>
          </div>
        </section>
      </Rangka>
    );
  }

  return (
    <Rangka>
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-[1.15fr_1fr]">
        {/* Kiri: QR untuk dipindai admin */}
        <section className="flex flex-col items-center bg-[#0f3d56] px-8 py-10 text-center text-white">
          <h1 className="text-2xl font-bold lg:text-3xl">Pindai dari akun admin</h1>
          <p className="mt-2 max-w-sm text-sm text-white/70">
            Buka Pengaturan, Manajemen Perangkat Publik, lalu tekan Scan QR perangkat dan arahkan kamera ke kode ini.
          </p>
          <div className="mt-8 aspect-square w-64 rounded-2xl bg-white p-3 lg:w-72">
            {qr ? (
              <QrSvg teks={`${AWALAN_QR}${qr.kode}`} />
            ) : (
              <div className="flex h-full items-center justify-center">
                {galatQr ? <p className="px-4 text-sm text-rose-600">{galatQr}</p> : <Loader2 className="h-8 w-8 animate-spin text-[#009bb8]" />}
              </div>
            )}
          </div>
          {qr && (
            <>
              <p className="mt-6 text-sm text-white/70">Atau ketik kode ini di layar admin</p>
              <p className="mt-1 font-mono text-4xl font-bold tracking-[0.2em] lg:text-5xl" aria-live="polite">
                {qr.kode}
              </p>
              <p className="mt-3 flex items-center gap-2 text-sm text-white/70">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                Menunggu admin, berlaku {sisaWaktu(qr.berlakuSampai, sekarang)}
              </p>
            </>
          )}
          {galatQr && (
            <button
              type="button"
              onClick={mintaQr}
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/30 px-5 py-2.5 text-sm font-semibold hover:bg-white/10"
            >
              <RefreshCw className="h-4 w-4" /> Buat kode baru
            </button>
          )}
        </section>

        {/* Kanan: kode dari admin */}
        <section className="flex flex-col justify-center px-8 py-10">
          <KeyRound className="h-8 w-8 text-[#009bb8]" aria-hidden />
          <h2 className="mt-4 text-2xl font-bold text-[#0f3d56]">Punya kode dari admin?</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Kode muncul sekali saat admin mendaftarkan perangkat ini atau menekan Pair ulang.
          </p>
          <form onSubmit={aktivasi} className="mt-6" noValidate>
            <label htmlFor="kode-pairing" className="text-sm font-semibold text-slate-700">
              Kode pairing
            </label>
            <input
              ref={inputRef}
              id="kode-pairing"
              value={kode}
              onChange={(e) => {
                setKode(e.target.value.toUpperCase());
                setGalatKode(null);
              }}
              placeholder="ABCD-2345"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={12}
              aria-invalid={Boolean(galatKode)}
              aria-describedby={galatKode ? 'galat-kode' : undefined}
              className={`mt-2 h-16 w-full rounded-xl border bg-white px-4 text-center font-mono text-3xl font-bold tracking-[0.2em] text-[#0f3d56] placeholder:text-slate-300 focus:outline-none focus:ring-4 ${
                galatKode ? 'border-rose-300 focus:ring-rose-100' : 'border-slate-300 focus:border-[#009bb8] focus:ring-[#009bb8]/15'
              }`}
            />
            {galatKode && (
              <p id="galat-kode" className="mt-2 text-sm text-rose-600" role="alert">
                {galatKode}
              </p>
            )}
            <button
              type="submit"
              disabled={kirim || !kode.trim()}
              className="mt-4 inline-flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#009bb8] text-lg font-bold text-white hover:bg-[#00859e] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#009bb8]/30"
            >
              {kirim && <Loader2 className="h-5 w-5 animate-spin" />}
              Hubungkan perangkat
            </button>
          </form>
        </section>
      </div>
    </Rangka>
  );
}
