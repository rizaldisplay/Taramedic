'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bluetooth,
  Check,
  ChevronDown,
  Printer,
  Radio,
  Save,
  ShieldCheck,
  Usb,
  Wifi,
} from 'lucide-react';
import { useReceiptPrinter, type PrinterPreferences } from '@/hooks/useReceiptPrinter';
import { useIdentitasKlinik } from '@/lib/printer/institution';
import type { PrinterTransportType } from '@/types/printer';

export type PrintMethodKey = 'browser' | 'webusb' | 'ble';
export type PaperWidthKey = '58mm' | '80mm';

export interface PrinterTerminalSettings {
  method: PrintMethodKey;
  paperWidth: PaperWidthKey;
  autoCut: boolean;
  vendorId: string;
  productId: string;
  bleServiceUuid: string;
  bleCharacteristicUuid: string;
}

const DEFAULT_PRINTER_SETTINGS: PrinterTerminalSettings = {
  method: 'webusb',
  paperWidth: '80mm',
  autoCut: false,
  vendorId: '28E9',
  productId: '0289',
  bleServiceUuid: '000018f0-0000-1000-8000-00805f9b34fb',
  bleCharacteristicUuid: '00002af1-0000-1000-8000-00805f9b34fb',
};

const PRINT_METHODS: Array<{
  key: PrintMethodKey;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: 'browser',
    label: 'Dialog browser',
    description: 'Pilih antrean OS setiap kali mencetak.',
    icon: Printer,
  },
  {
    key: 'webusb',
    label: 'USB langsung',
    description: 'Kirim ESC/POS melalui WebUSB.',
    icon: Usb,
  },
  {
    key: 'ble',
    label: 'Bluetooth BLE',
    description: 'Hubungkan printer termal BLE.',
    icon: Bluetooth,
  },
];

/** Metode di UI <-> jalur koneksi di hook printer (dipakai juga oleh mesin antrean). */
const KE_TRANSPORT: Record<PrintMethodKey, PrinterTransportType> = {
  browser: 'browser',
  webusb: 'usb',
  ble: 'bluetooth',
};
const DARI_TRANSPORT: Record<PrinterTransportType, PrintMethodKey> = {
  browser: 'browser',
  usb: 'webusb',
  bluetooth: 'ble',
};

const HEX_ID = /^(0x)?[0-9a-f]{1,4}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dariPreferensi = (p: PrinterPreferences): PrinterTerminalSettings => ({
  method: DARI_TRANSPORT[p.transport],
  paperWidth: p.paperWidth === 80 ? '80mm' : '58mm',
  autoCut: p.autoCut,
  vendorId: p.usbVendorId || DEFAULT_PRINTER_SETTINGS.vendorId,
  productId: p.usbProductId || DEFAULT_PRINTER_SETTINGS.productId,
  bleServiceUuid: p.bleServiceUuid,
  bleCharacteristicUuid: p.bleCharacteristicUuid,
});

const kePreferensi = (s: PrinterTerminalSettings): PrinterPreferences => ({
  transport: KE_TRANSPORT[s.method],
  paperWidth: s.paperWidth === '80mm' ? 80 : 58,
  autoCut: s.autoCut,
  usbVendorId: s.vendorId.trim(),
  usbProductId: s.productId.trim(),
  bleServiceUuid: s.bleServiceUuid.trim().toLowerCase(),
  bleCharacteristicUuid: s.bleCharacteristicUuid.trim().toLowerCase(),
});

/** Pesan kesalahan isian identitas perangkat, atau null bila valid. */
function validasi(s: PrinterTerminalSettings): string | null {
  if (s.method === 'webusb') {
    for (const [nama, nilai] of [
      ['Vendor ID', s.vendorId],
      ['Product ID', s.productId],
    ] as const) {
      const v = nilai.trim();
      if (!v) return `${nama} wajib diisi.`;
      if (!HEX_ID.test(v) || parseInt(v.replace(/^0x/i, ''), 16) === 0) {
        return `${nama} harus heksadesimal 1–4 digit (mis. 28E9 atau 0x28E9).`;
      }
    }
  }
  if (s.method === 'ble') {
    if (!UUID.test(s.bleServiceUuid.trim())) {
      return 'GATT Service UUID harus berformat UUID lengkap (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx).';
    }
    const ch = s.bleCharacteristicUuid.trim();
    if (ch && !UUID.test(ch)) {
      return 'Write Characteristic UUID harus berformat UUID lengkap, atau kosongkan untuk dicari otomatis.';
    }
  }
  return null;
}

const TIDAK_DIDUKUNG: Record<PrintMethodKey, { title: string; subtitle: string }> = {
  browser: {
    title: 'Dialog cetak tidak tersedia',
    subtitle: 'Browser ini tidak menyediakan dialog cetak.',
  },
  webusb: {
    title: 'WebUSB tidak tersedia pada browser ini',
    subtitle: 'Gunakan Chrome atau Edge melalui HTTPS, atau pilih mode Dialog browser.',
  },
  ble: {
    title: 'Web Bluetooth tidak tersedia pada browser ini',
    subtitle: 'Gunakan Chrome atau Edge melalui HTTPS, atau pilih mode lain.',
  },
};

/**
 * Pengaturan printer untuk terminal (browser) ini. Disimpan di localStorage yang sama dengan
 * mesin antrean, jadi metode, kertas, dan printer yang dipasangkan di sini langsung dipakai
 * saat mencetak tiket. Izin WebUSB/Bluetooth memang hanya berlaku per browser.
 */
export default function PengaturanPrinterTerminal({
  onSaveSettings,
}: {
  onSaveSettings?: (settings: PrinterTerminalSettings) => void;
}) {
  const identitasKlinik = useIdentitasKlinik();
  const printer = useReceiptPrinter(identitasKlinik);
  const [settings, setSettings] =
    useState<PrinterTerminalSettings>(DEFAULT_PRINTER_SETTINGS);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isTestingPrint, setIsTestingPrint] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  // Isi form dari preferensi tersimpan setelah dimuat dari localStorage (sekali).
  const [termuat, setTermuat] = useState(false);
  useEffect(() => {
    if (!printer.ready || termuat) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron sekali dari localStorage
    setSettings(dariPreferensi(printer.preferences));
    setTermuat(true);
  }, [printer.ready, printer.preferences, termuat]);

  // Kesalahan dari printer (izin ditolak, perangkat hilang, dll.) ditampilkan apa adanya.
  useEffect(() => {
    if (!printer.lastError) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- meneruskan status hook ke notifikasi
    setFeedbackNotice({ type: 'error', message: printer.lastError });
  }, [printer.lastError]);

  const selectedMethodMeta = useMemo(
    () =>
      PRINT_METHODS.find((m) => m.key === settings.method) ?? PRINT_METHODS[1],
    [settings.method],
  );

  const transportDraf = KE_TRANSPORT[settings.method];
  // Perangkat/status hanya relevan bila metode di form sama dengan metode yang aktif di terminal.
  const metodeAktif = printer.transport === transportDraf;
  const didukung = !printer.ready || printer.supportedTransports[transportDraf];
  const connectedDeviceName =
    metodeAktif && printer.isPaired ? printer.deviceName : null;
  const isConnected =
    settings.method === 'browser'
      ? didukung
      : metodeAktif && printer.isConnected;

  const readinessBanner = useMemo(() => {
    if (!didukung) return TIDAK_DIDUKUNG[settings.method];
    if (settings.method === 'browser') {
      return {
        title: 'Dialog cetak sistem siap digunakan',
        subtitle: 'Browser akan membuka dialog antrean printer OS saat mencetak.',
      };
    }
    if (settings.method === 'ble') {
      return {
        title: 'Perangkat Bluetooth siap digunakan',
        subtitle: 'Web Bluetooth tersedia pada browser ini.',
      };
    }
    return {
      title: 'Perangkat langsung siap digunakan',
      subtitle: 'WebUSB tersedia pada browser ini.',
    };
  }, [settings.method, didukung]);

  const handleMethodChange = (nextMethod: PrintMethodKey) => {
    setSettings((prev) => ({ ...prev, method: nextMethod }));
    setFeedbackNotice(null);
  };

  const handleConnectDevice = async () => {
    if (settings.method === 'browser') {
      setFeedbackNotice({
        type: 'info',
        message: 'Mode Dialog browser tidak memerlukan pemasangan perangkat.',
      });
      return;
    }

    if (!didukung) {
      setFeedbackNotice({ type: 'error', message: TIDAK_DIDUKUNG[settings.method].subtitle });
      return;
    }

    const salah = validasi(settings);
    if (salah) {
      setFeedbackNotice({ type: 'error', message: salah });
      return;
    }

    setIsConnecting(true);
    setFeedbackNotice(null);

    try {
      // Metode & identitas perangkat dipakai untuk dialog pemilihan, lalu tersimpan untuk terminal ini.
      const pref = kePreferensi(settings);
      await printer.savePreferences({
        transport: pref.transport,
        usbVendorId: pref.usbVendorId,
        usbProductId: pref.usbProductId,
        bleServiceUuid: pref.bleServiceUuid,
        bleCharacteristicUuid: pref.bleCharacteristicUuid,
      });
      const ok = await printer.pairPrinter();
      if (ok) {
        setFeedbackNotice({
          type: 'success',
          message: `Printer ${settings.method === 'webusb' ? 'USB' : 'Bluetooth'} terhubung.`,
        });
      } else {
        // Bila gagal karena error, notifikasi diganti pesan error dari printer (efek lastError).
        setFeedbackNotice((cur) =>
          cur?.type === 'error'
            ? cur
            : { type: 'info', message: 'Pemilihan perangkat dibatalkan atau tidak ada printer dipilih.' },
        );
      }
    } finally {
      setIsConnecting(false);
    }
  };

  const handleTestPrint = async () => {
    if (settings.method !== 'browser' && !metodeAktif) {
      setFeedbackNotice({
        type: 'info',
        message: 'Hubungkan printer untuk metode ini terlebih dahulu.',
      });
      return;
    }

    setIsTestingPrint(true);
    setFeedbackNotice(null);
    try {
      if (settings.method === 'browser' && !metodeAktif) {
        await printer.savePreferences({ transport: 'browser' });
      }
      const pref = kePreferensi(settings);
      const ok = await printer.testPrint({ paperWidth: pref.paperWidth, autoCut: pref.autoCut });
      const ukuran = settings.paperWidth === '80mm' ? '80 Mm' : '58 Mm';
      if (ok) {
        setFeedbackNotice({
          type: 'info',
          message:
            settings.method === 'browser'
              ? `Dialog cetak halaman uji (${ukuran}) dibuka.`
              : `Perintah cetak halaman uji (${ukuran}) dikirim.`,
        });
      } else {
        setFeedbackNotice((cur) =>
          cur?.type === 'error'
            ? cur
            : { type: 'error', message: 'Halaman uji gagal dicetak. Periksa sambungan printer.' },
        );
      }
    } finally {
      setIsTestingPrint(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const salah = validasi(settings);
    if (salah) {
      setFeedbackNotice({ type: 'error', message: salah });
      return;
    }
    await printer.savePreferences(kePreferensi(settings));
    onSaveSettings?.(settings);
    setFeedbackNotice({
      type: 'success',
      message: 'Pengaturan printer terminal lokal berhasil disimpan.',
    });
  };

  return (
    <form
      onSubmit={(e) => void handleSave(e)}
      className="w-full h-full font-sans text-slate-700"
    >
      {/* =====================================================================
          GRID UTAMA 2 KOLOM: KONFIGURASI STEP 01-03 (KIRI) & STATUS TERMINAL (KANAN)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
        {/* ===================================================================
            KOLOM KIRI: LANGKAH 01, 02, 03
           =================================================================== */}
        <div className="space-y-4">
          {/* -----------------------------------------------------------------
              STEP 01: METODE CETAK
             ----------------------------------------------------------------- */}
          <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 sm:p-6">
            {/* Header Step 01 */}
            <div className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-lg bg-[#e6f6f9] border border-[#b8e6ef] text-[#008ba6] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                01
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#0f3d56] leading-snug">
                  Metode Cetak
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih cara printer diakses oleh terminal.
                </p>
              </div>
            </div>

            {/* 3 Kartu Pilihan Metode Cetak */}
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              {PRINT_METHODS.map((item) => {
                const IconComponent = item.icon;
                const isSelected = settings.method === item.key;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleMethodChange(item.key)}
                    className={`relative rounded-xl border p-4 text-left transition-all cursor-pointer flex items-start justify-between gap-2.5 min-h-[96px] ${
                      isSelected
                        ? 'bg-[#edf9f8] border-[#009bb8] shadow-[0_1px_3px_rgba(0,155,184,0.08)]'
                        : 'bg-white border-slate-200/90 hover:bg-slate-50/70 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-white border-[#b8e6ef] text-[#008ba6]'
                            : 'bg-slate-50 border-slate-200/80 text-slate-500'
                        }`}
                      >
                        <IconComponent className="w-4 h-4" />
                      </div>

                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-extrabold text-[#0f3d56] leading-snug">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500 leading-relaxed mt-1">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    {/* Radio Indicator Kanan Atas */}
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? 'border-[#009bb8] bg-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && (
                        <span className="w-2 h-2 rounded-full bg-[#009bb8]" />
                      )}
                    </span>

                    {/* Tanda Centang Kecil di Kanan Bawah Saat Terpilih */}
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[#008ba6] absolute right-3.5 bottom-3" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Banner Kesiapan Perangkat */}
            <div
              className={`mt-3.5 rounded-xl border px-4 py-3 flex items-start gap-3 ${
                didukung
                  ? 'border-emerald-200/80 bg-[#f2faf6]'
                  : 'border-amber-200/90 bg-[#fdf8f0]'
              }`}
            >
              {didukung ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div className="text-xs">
                <p className={`font-bold ${didukung ? 'text-emerald-900' : 'text-amber-900'}`}>
                  {readinessBanner.title}
                </p>
                <p className={`text-[11px] mt-0.5 ${didukung ? 'text-emerald-700/90' : 'text-amber-800/90'}`}>
                  {readinessBanner.subtitle}
                </p>
              </div>
            </div>
          </section>

          {/* -----------------------------------------------------------------
              STEP 02: KERTAS & HASIL CETAK
             ----------------------------------------------------------------- */}
          <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 sm:p-6">
            {/* Header Step 02 */}
            <div className="flex items-start gap-3">
              <span className="w-7 h-7 rounded-lg bg-[#e6f6f9] border border-[#b8e6ef] text-[#008ba6] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                02
              </span>
              <div>
                <h2 className="text-base font-extrabold text-[#0f3d56] leading-snug">
                  Kertas &amp; Hasil Cetak
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Sesuaikan ukuran gulungan dan pemotongan.
                </p>
              </div>
            </div>

            {/* Grid Lebar Kertas & Potong Kertas Otomatis */}
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {/* Select Lebar Kertas */}
              <div>
                <label
                  htmlFor="printer-lebar-kertas"
                  className="block text-xs font-bold text-[#0f3d56] mb-1.5"
                >
                  Lebar Kertas
                </label>
                <div className="relative">
                  <select
                    id="printer-lebar-kertas"
                    value={settings.paperWidth}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        paperWidth: e.target.value as PaperWidthKey,
                      }))
                    }
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="80mm">80 Mm &mdash; Lebar</option>
                    <option value="58mm">58 Mm &mdash; Standar</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  Gunakan ukuran yang sesuai dengan gulungan printer.
                </p>
              </div>

              {/* Card Checkbox Potong Kertas Otomatis */}
              <div className="lg:pt-6">
                <label className="w-full rounded-xl border border-slate-200/90 bg-white hover:bg-slate-50/70 px-4 py-3.5 flex items-start gap-3 cursor-pointer select-none transition-colors">
                  <input
                    type="checkbox"
                    checked={settings.autoCut}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        autoCut: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 mt-0.5 rounded border-slate-300 text-[#009bb8] focus:ring-[#009bb8]"
                  />
                  <div className="text-xs">
                    <p className="font-bold text-[#0f3d56]">
                      Potong Kertas Otomatis
                    </p>
                    <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">
                      Meminta printer memotong setelah cetak langsung. Didukung
                      jika printer memiliki pemotong.
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </section>

          {/* -----------------------------------------------------------------
              STEP 03: IDENTITAS USB (ATAU BLUETOOTH BLE)
             ----------------------------------------------------------------- */}
          {settings.method !== 'browser' && (
            <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 sm:p-6">
              {/* Header Step 03 */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-[#e6f6f9] border border-[#b8e6ef] text-[#008ba6] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    03
                  </span>
                  <div>
                    <h2 className="text-base font-extrabold text-[#0f3d56] leading-snug">
                      {settings.method === 'webusb'
                        ? 'Identitas Usb'
                        : 'Identitas Bluetooth BLE'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Filter perangkat yang ditampilkan pada dialog pemilihan.
                    </p>
                  </div>
                </div>

                {settings.method === 'webusb' ? (
                  <Usb className="w-4 h-4 text-[#008ba6] shrink-0 mt-1" />
                ) : (
                  <Bluetooth className="w-4 h-4 text-[#008ba6] shrink-0 mt-1" />
                )}
              </div>

              {settings.method === 'webusb' ? (
                <>
                  {/* Input Vendor ID & Product ID */}
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="usb-vendor-id"
                        className="flex items-center gap-1.5 text-xs font-bold text-[#0f3d56] mb-1.5"
                      >
                        <span>Vendor ID</span>
                        <span className="text-[10px] font-extrabold uppercase tracking-wide text-amber-600">
                          WAJIB
                        </span>
                      </label>
                      <input
                        id="usb-vendor-id"
                        type="text"
                        maxLength={6}
                        value={settings.vendorId}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            vendorId: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="28E9"
                        className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs font-mono uppercase text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="usb-product-id"
                        className="flex items-center gap-1.5 text-xs font-bold text-[#0f3d56] mb-1.5"
                      >
                        <span>Product ID</span>
                        <span className="text-[10px] font-extrabold uppercase tracking-wide text-amber-600">
                          WAJIB
                        </span>
                      </label>
                      <input
                        id="usb-product-id"
                        type="text"
                        maxLength={6}
                        value={settings.productId}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            productId: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="0289"
                        className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs font-mono uppercase text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                      />
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-2">
                    Nilai heksadesimal hingga 4 digit; awalan 0x boleh
                    digunakan. Isi ID perangkat dari dokumentasi printer.
                  </p>

                  {/* Callout Perhatian Driver Windows */}
                  <div className="mt-4 rounded-xl border border-amber-200/90 bg-[#fdf8f0] px-4 py-3.5 flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs">
                      <p className="font-bold text-amber-900">
                        Perhatian driver Windows
                      </p>
                      <p className="text-[11px] text-amber-800/90 leading-relaxed mt-0.5">
                        Mengambil akses USB langsung dengan driver WinUSB dapat
                        menghapus printer dari antrean cetak Windows. Untuk
                        cetak melalui antrean OS, gunakan mode Dialog browser.
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="ble-service-uuid"
                      className="block text-xs font-bold text-[#0f3d56] mb-1.5"
                    >
                      GATT Service UUID
                    </label>
                    <input
                      id="ble-service-uuid"
                      type="text"
                      value={settings.bleServiceUuid}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          bleServiceUuid: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs font-mono text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="ble-char-uuid"
                      className="block text-xs font-bold text-[#0f3d56] mb-1.5"
                    >
                      Write Characteristic UUID
                    </label>
                    <input
                      id="ble-char-uuid"
                      type="text"
                      value={settings.bleCharacteristicUuid}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          bleCharacteristicUuid: e.target.value,
                        }))
                      }
                      className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs font-mono text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                    />
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* ===================================================================
            KOLOM KANAN: STATUS TERMINAL, KONFIRMASI FISIK & SIMPAN PENGATURAN
           =================================================================== */}
        <aside className="space-y-4">
          {/* Kartu Status Terminal */}
          <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5">
            {/* Header Status Terminal */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                STATUS TERMINAL
              </span>

              {isConnected ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Terhubung</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 text-[11px] font-semibold text-slate-500">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  <span>Terputus</span>
                </span>
              )}
            </div>

            {/* Info Perangkat Printer */}
            <div className="mt-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl border border-slate-200/80 bg-slate-50/70 flex items-center justify-center text-[#008ba6] shrink-0">
                <selectedMethodMeta.icon className="w-4 h-4" />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0f3d56] truncate">
                  {settings.method === 'browser'
                    ? 'Antrean Sistem Operasi'
                    : connectedDeviceName || 'Belum ada printer terpilih'}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedMethodMeta.label}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 mt-3.5">
              Hubungkan printer dari halaman Settings.
            </p>

            {/* Divider & Info Terminal Lokal */}
            <div className="my-4 border-t border-slate-100" />

            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Radio className="w-3.5 h-3.5 text-slate-400" />
                <span>Terminal ini</span>
              </span>
              <span className="font-bold text-[#0f3d56]">Lokal</span>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed mt-2">
              Preferensi dan izin perangkat hanya berlaku di browser terminal
              ini.
            </p>

            {/* Tombol Pilih & Hubungkan + Cetak Halaman Uji */}
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => void handleConnectDevice()}
                disabled={isConnecting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0077b6] hover:bg-[#00669e] active:bg-[#005787] disabled:opacity-60 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              >
                <selectedMethodMeta.icon className="w-3.5 h-3.5" />
                <span>
                  {isConnecting ? 'Menghubungkan...' : 'Pilih & hubungkan'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleTestPrint()}
                disabled={isTestingPrint}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0f3d56] text-xs font-bold transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 text-slate-500" />
                <span>
                  {isTestingPrint ? 'Mencetak uji...' : 'Cetak Halaman Uji'}
                </span>
              </button>
            </div>
          </div>

          {/* Kartu Konfirmasi Hasil Fisik */}
          <div className="rounded-xl border border-slate-200/90 bg-[#f6fafa] p-4 flex items-start gap-3">
            <div className="w-7 h-7 rounded-lg bg-[#e6f6f9] text-[#008ba6] flex items-center justify-center shrink-0 mt-0.5">
              <Wifi className="w-3.5 h-3.5" />
            </div>

            <div className="text-[11px] leading-relaxed text-slate-500">
              <p className="font-bold text-[#0f3d56]">Konfirmasi hasil fisik</p>
              <p className="mt-1">
                Status browser maupun pengiriman data{' '}
                <strong className="font-bold text-[#0f3d56]">
                  tidak menjamin kertas benar-benar tercetak.
                </strong>{' '}
                Periksa printer setelah setiap uji cetak.
              </p>
            </div>
          </div>

          {/* Tombol Simpan Pengaturan */}
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#0077b6] hover:bg-[#00669e] active:bg-[#005787] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Pengaturan</span>
          </button>

          {/* Notifikasi Feedback Aksi */}
          {feedbackNotice && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-[11px] leading-relaxed ${
                feedbackNotice.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : feedbackNotice.type === 'error'
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-sky-200 bg-sky-50 text-[#0f3d56]'
              }`}
              role={feedbackNotice.type === 'error' ? 'alert' : 'status'}
            >
              {feedbackNotice.message}
            </div>
          )}
        </aside>
      </div>
    </form>
  );
}