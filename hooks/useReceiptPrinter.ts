'use client';

/**
 * Hook printer struk kiosk yang mendukung Bluetooth dan USB.
 *
 * Alur kerjanya tidak bergantung pada jenis koneksi: semua operasi
 * (pair, reconnect, write, disconnect, forget) lewat interface PrinterTransport.
 * Pengguna memilih jalur lewat `setTransport`, pilihannya disimpan di localStorage
 * bersama printer terakhir yang dipasangkan untuk masing-masing jalur.
 *
 * File ini dibuat baru karena useReceiptPrinter asli tidak ikut diunggah.
 * Nama field hasil hook mengikuti yang dipakai PrinterStatusWidget.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { printReceiptInBrowser } from '@/lib/printer/browser-print';
import { encodeEscPosReceipt } from '@/lib/printer/escpos';
import { describePrinterError } from '@/lib/printer/errors';
import {
  BROWSER_DEVICE,
  TRANSPORT_LABEL,
  createTransports,
  type TransportOptions,
} from '@/lib/printer/transports';
import type {
  InstitutionConfig,
  PairedDevice,
  PaperWidth,
  PrinterIdentity,
  PrinterStatus,
  PrinterTransportType,
  StoredPrinterPrefs,
  Ticket,
} from '@/types/printer';

/** Satu kunci untuk mesin antrean dan Pengaturan > Printer & Thermal (preferensi per browser terminal). */
const STORAGE_KEY = 'kiosk-receipt-printer';
const RECONNECT_DELAY_MS = 2500;

/** Warna titik status. Asumsi latar gelap; ubah di sini bila dipasang di latar terang. */
export const STATUS_TONE: Record<PrinterStatus, string> = {
  idle: 'bg-white/35',
  pairing: 'bg-amber-400',
  connecting: 'bg-amber-400',
  connected: 'bg-emerald-400',
  error: 'bg-rose-400',
};

const DEFAULT_PREFS: StoredPrinterPrefs = {
  paperWidth: 58,
  autoCut: true,
  transport: 'bluetooth',
  devices: {},
  autoReconnectEnabled: true,
  usbVendorId: '',
  usbProductId: '',
  bleServiceUuid: '000018f0-0000-1000-8000-00805f9b34fb',
  bleCharacteristicUuid: '00002af1-0000-1000-8000-00805f9b34fb',
};

/** Preferensi yang bisa diubah dari halaman pengaturan. */
export type PrinterPreferences = Pick<StoredPrinterPrefs, 'transport' | 'paperWidth' | 'autoCut'> & PrinterIdentity;

/** "28E9" / "0x28e9" -> 0x28e9; kosong/tidak valid -> undefined. */
export function parseUsbId(value: string): number | undefined {
  const clean = value.trim().replace(/^0x/i, '');
  if (!/^[0-9a-f]{1,4}$/i.test(clean)) return undefined;
  const n = parseInt(clean, 16);
  return n > 0 ? n : undefined;
}

function transportOptions(prefs: StoredPrinterPrefs): TransportOptions {
  return {
    usbVendorId: parseUsbId(prefs.usbVendorId),
    usbProductId: parseUsbId(prefs.usbProductId),
    bleServiceUuid: prefs.bleServiceUuid.trim().toLowerCase() || undefined,
    bleCharacteristicUuid: prefs.bleCharacteristicUuid.trim().toLowerCase() || undefined,
  };
}

export interface AutoReconnectOptions {
  /**
   * true  = jalan diam-diam (saat halaman dibuka / sambungan putus), tanpa dialog.
   * false = dipicu klik tombol; jika printer tidak ditemukan, dialog pemilihan dibuka.
   */
  silent?: boolean;
}

export type PrintOverrides = Partial<Pick<StoredPrinterPrefs, 'paperWidth' | 'autoCut'>>;

export interface UseReceiptPrinterResult {
  /** Apakah jalur yang sedang dipilih didukung browser ini. */
  supported: boolean;
  supportedTransports: Record<PrinterTransportType, boolean>;

  transport: PrinterTransportType;
  transportLabel: string;
  setTransport: (transport: PrinterTransportType) => Promise<void>;

  status: PrinterStatus;
  statusLabel: string;
  statusTone: string;
  lastError: string;

  deviceName: string;
  isPaired: boolean;
  isConnected: boolean;

  paperWidth: PaperWidth;
  setPaperWidth: (width: PaperWidth) => void;

  /** Preferensi tersimpan (halaman Pengaturan > Printer & Thermal). */
  preferences: PrinterPreferences;
  /** Simpan preferensi; berlaku langsung untuk pair/cetak berikutnya. Ganti jalur = putus dari jalur lama. */
  savePreferences: (patch: Partial<PrinterPreferences>) => Promise<void>;

  autoReconnectEnabled: boolean;
  toggleAutoReconnect: () => void;

  pairPrinter: () => Promise<boolean>;
  autoReconnect: (options?: AutoReconnectOptions) => Promise<boolean>;
  disconnect: () => Promise<void>;
  forgetPrinter: () => Promise<void>;

  /** `overrides`: lebar kertas / potong otomatis yang belum disimpan (cetak uji dari halaman pengaturan). */
  printTicket: (ticket: Ticket, overrides?: PrintOverrides) => Promise<boolean>;
  testPrint: (overrides?: PrintOverrides) => Promise<boolean>;

  /** Preferensi dari localStorage sudah dimuat dan dukungan API browser sudah diperiksa. */
  ready: boolean;
}

function loadPrefs(): StoredPrinterPrefs {
  if (typeof window === 'undefined') {
    return DEFAULT_PREFS;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return DEFAULT_PREFS;
    }

    const parsed = JSON.parse(raw) as Partial<StoredPrinterPrefs>;
    const devices = { ...(parsed.devices ?? {}) };

    // Migrasi dari format lama yang hanya mengenal Bluetooth.
    if (!devices.bluetooth && parsed.deviceId) {
      devices.bluetooth = { id: parsed.deviceId, name: parsed.deviceName ?? '' };
    }

    const transport =
      parsed.transport === 'usb' || parsed.transport === 'browser' ? parsed.transport : 'bluetooth';
    const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);

    return {
      paperWidth: parsed.paperWidth === 80 ? 80 : 58,
      autoCut: parsed.autoCut !== false,
      transport,
      devices: transport === 'browser' ? { ...devices, browser: BROWSER_DEVICE } : devices,
      autoReconnectEnabled: parsed.autoReconnectEnabled !== false,
      usbVendorId: str(parsed.usbVendorId, DEFAULT_PREFS.usbVendorId),
      usbProductId: str(parsed.usbProductId, DEFAULT_PREFS.usbProductId),
      bleServiceUuid: str(parsed.bleServiceUuid, DEFAULT_PREFS.bleServiceUuid),
      bleCharacteristicUuid: str(parsed.bleCharacteristicUuid, DEFAULT_PREFS.bleCharacteristicUuid),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function buildTestTicket(): Ticket {
  const now = new Date();

  return {
    ticket_number: 'A-001',
    service_name: 'Tes Cetak',
    service_code: 'TST',
    estimated_wait_minutes: 5,
    waiting_count: 3,
    queue_date: now.toLocaleDateString('id-ID'),
    issued_at: now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
  };
}

export function useReceiptPrinter(config: InstitutionConfig): UseReceiptPrinterResult {
  const [transports] = useState(createTransports);
  // Dimulai dari default (sama di server & klien), lalu dibaca dari localStorage setelah mount.
  const [prefs, setPrefs] = useState<StoredPrinterPrefs>(DEFAULT_PREFS);
  const [status, setStatus] = useState<PrinterStatus>('idle');
  const [lastError, setLastError] = useState('');
  const [hydrated, setHydrated] = useState(false);

  // Dukungan API browser baru diketahui setelah mount (server tidak punya navigator).
  const supportedTransports: Record<PrinterTransportType, boolean> = {
    bluetooth: hydrated && transports.bluetooth.isSupported(),
    usb: hydrated && transports.usb.isSupported(),
    browser: hydrated && transports.browser.isSupported(),
  };

  // Ref agar callback async selalu membaca nilai terbaru tanpa jadi dependency.
  const prefsRef = useRef(prefs);
  const configRef = useRef(config);
  const busyRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoReconnectRef = useRef<(options?: AutoReconnectOptions) => Promise<boolean>>(async () => false);
  const printQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(() => {
    prefsRef.current = prefs;
    configRef.current = config;
  });

  // Muat preferensi tersimpan sekali setelah mount. (Dulu `hydrated` tidak pernah true sehingga
  // sambung otomatis saat halaman dibuka tidak pernah berjalan.)
  useEffect(() => {
    const loaded = loadPrefs();
    prefsRef.current = loaded;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- membaca localStorage hanya bisa di klien
    setPrefs(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !hydrated) {
      return;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // localStorage bisa penuh atau dinonaktifkan; abaikan.
    }
  }, [prefs, hydrated]);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const rememberDevice = useCallback((type: PrinterTransportType, device: PairedDevice) => {
    setPrefs((current) => ({ ...current, devices: { ...current.devices, [type]: device } }));
  }, []);

  const fail = useCallback((type: PrinterTransportType, error: unknown) => {
    setLastError(describePrinterError(error, type));
    setStatus('error');
  }, []);

  /** Pasang handler putus-sambung dan jadwalkan sambung ulang otomatis. */
  const watchDisconnect = useCallback(
    (type: PrinterTransportType) => {
      transports[type].setDisconnectHandler(() => {
        if (prefsRef.current.transport !== type) {
          return;
        }

        setStatus('idle');
        clearReconnectTimer();

        if (prefsRef.current.autoReconnectEnabled) {
          reconnectTimerRef.current = setTimeout(() => {
            void autoReconnectRef.current({ silent: true });
          }, RECONNECT_DELAY_MS);
        }
      });
    },
    [transports, clearReconnectTimer],
  );

  const pairPrinter = useCallback(async (): Promise<boolean> => {
    const type = prefsRef.current.transport;
    const transport = transports[type];

    if (!transport.isSupported() || busyRef.current) {
      return false;
    }

    busyRef.current = true;
    clearReconnectTimer();
    setLastError('');
    setStatus('pairing');

    try {
      const device = await transport.pair(transportOptions(prefsRef.current));

      if (!device) {
        setStatus(transport.isConnected() ? 'connected' : 'idle');

        return false;
      }

      watchDisconnect(type);
      rememberDevice(type, device);
      setStatus('connected');

      return true;
    } catch (error) {
      fail(type, error);

      return false;
    } finally {
      busyRef.current = false;
    }
  }, [transports, clearReconnectTimer, watchDisconnect, rememberDevice, fail]);

  const autoReconnect = useCallback(
    async (options: AutoReconnectOptions = {}): Promise<boolean> => {
      const type = prefsRef.current.transport;
      const transport = transports[type];
      const saved = prefsRef.current.devices[type];

      if (!transport.isSupported() || busyRef.current) {
        return false;
      }

      if (transport.isConnected()) {
        setStatus('connected');

        return true;
      }

      if (!saved) {
        return false;
      }

      busyRef.current = true;
      setLastError('');
      setStatus('connecting');

      let found = false;

      try {
        const device = await transport.reconnect(saved, transportOptions(prefsRef.current));

        if (device) {
          watchDisconnect(type);
          rememberDevice(type, device);
          setStatus('connected');
          found = true;
        } else {
          setStatus('idle');
        }
      } catch (error) {
        fail(type, error);

        return false;
      } finally {
        busyRef.current = false;
      }

      if (found) {
        return true;
      }

      // Klik manual tapi izin/perangkat hilang: buka dialog pemilihan.
      return options.silent ? false : pairPrinter();
    },
    [transports, watchDisconnect, rememberDevice, fail, pairPrinter],
  );

  useEffect(() => {
    autoReconnectRef.current = autoReconnect;
  }, [autoReconnect]);

  // Sambung otomatis saat halaman dibuka dan saat jalur diganti.
  useEffect(() => {
    if (!hydrated || !prefsRef.current.autoReconnectEnabled) {
      return;
    }

    if (prefsRef.current.devices[prefs.transport]) {
      void autoReconnectRef.current({ silent: true });
    }

    return clearReconnectTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, prefs.transport]);

  const disconnect = useCallback(async () => {
    clearReconnectTimer();

    try {
      await transports[prefsRef.current.transport].disconnect();
    } catch {
      // sudah putus
    }

    setLastError('');
    setStatus('idle');
  }, [transports, clearReconnectTimer]);

  const forgetPrinter = useCallback(async () => {
    const type = prefsRef.current.transport;
    const saved = prefsRef.current.devices[type];

    clearReconnectTimer();

    try {
      await transports[type].forget(saved);
    } catch {
      // izin browser mungkin sudah tercabut
    }

    setPrefs((current) => {
      const devices = { ...current.devices };
      delete devices[type];

      return { ...current, devices };
    });
    setLastError('');
    setStatus('idle');
  }, [transports, clearReconnectTimer]);

  const setTransport = useCallback(
    async (next: PrinterTransportType) => {
      const current = prefsRef.current.transport;

      if (next === current || busyRef.current) {
        return;
      }

      clearReconnectTimer();

      try {
        await transports[current].disconnect();
      } catch {
        // sudah putus
      }

      const updated: StoredPrinterPrefs = {
        ...prefsRef.current,
        transport: next,
        devices: next === 'browser' ? { ...prefsRef.current.devices, browser: BROWSER_DEVICE } : prefsRef.current.devices,
      };
      prefsRef.current = updated;
      setPrefs(updated);
      setLastError('');
      setStatus(next === 'browser' && transports.browser.isSupported() ? 'connected' : 'idle');
    },
    [transports, clearReconnectTimer],
  );

  const savePreferences = useCallback(
    async (patch: Partial<PrinterPreferences>) => {
      const { transport: nextTransport, ...rest } = patch;

      if (nextTransport && nextTransport !== prefsRef.current.transport) {
        await setTransport(nextTransport);
      }

      // Langsung ke ref agar pair()/cetak yang dipanggil setelah ini memakai nilai baru.
      const updated: StoredPrinterPrefs = { ...prefsRef.current, ...rest };
      prefsRef.current = updated;
      setPrefs(updated);
    },
    [setTransport],
  );

  const setPaperWidth = useCallback((width: PaperWidth) => {
    setPrefs((current) => ({ ...current, paperWidth: width }));
  }, []);

  const toggleAutoReconnect = useCallback(() => {
    setPrefs((current) => ({ ...current, autoReconnectEnabled: !current.autoReconnectEnabled }));
  }, []);

  /** Cetak berurutan: tiket yang datang bersamaan antre, tidak saling menimpa. */
  const printTicket = useCallback(
    (ticket: Ticket, overrides: PrintOverrides = {}): Promise<boolean> => {
      const job = async (): Promise<boolean> => {
        const type = prefsRef.current.transport;
        const transport = transports[type];

        try {
          if (!transport.isConnected()) {
            const restored = prefsRef.current.autoReconnectEnabled
              ? await autoReconnectRef.current({ silent: true })
              : false;

            if (!restored) {
              throw new Error('Printer belum tersambung.');
            }
          }

          const options = {
            ...configRef.current,
            paperWidth: overrides.paperWidth ?? prefsRef.current.paperWidth,
            autoCut: overrides.autoCut ?? prefsRef.current.autoCut,
          };

          if (type === 'browser') {
            await printReceiptInBrowser(ticket, options);
          } else {
            await transport.write(await encodeEscPosReceipt(ticket, options));
          }
          setLastError('');
          setStatus('connected');

          return true;
        } catch (error) {
          fail(type, error);

          return false;
        }
      };

      const run = printQueueRef.current.then(job, job);
      printQueueRef.current = run;

      return run;
    },
    [transports, fail],
  );

  const testPrint = useCallback(
    (overrides?: PrintOverrides) => printTicket(buildTestTicket(), overrides),
    [printTicket],
  );

  const transport = prefs.transport;
  const saved = prefs.devices[transport];
  const deviceName = saved?.name ?? '';
  const isPaired = Boolean(saved);
  const transportLabel = TRANSPORT_LABEL[transport];

  const statusLabel = (() => {
    switch (status) {
      case 'pairing':
        return 'Memilih printer…';
      case 'connecting':
        return 'Menyambung…';
      case 'connected':
        return `${deviceName || 'Printer'} (${transportLabel})`;
      case 'error':
        return 'Printer bermasalah';
      default:
        return isPaired ? 'Printer terputus' : 'Printer belum siap';
    }
  })();

  return {
    supported: supportedTransports[transport],
    supportedTransports,

    transport,
    transportLabel,
    setTransport,

    status,
    statusLabel,
    statusTone: STATUS_TONE[status],
    lastError,

    deviceName,
    isPaired,
    isConnected: status === 'connected',

    paperWidth: prefs.paperWidth,
    setPaperWidth,

    preferences: {
      transport: prefs.transport,
      paperWidth: prefs.paperWidth,
      autoCut: prefs.autoCut,
      usbVendorId: prefs.usbVendorId,
      usbProductId: prefs.usbProductId,
      bleServiceUuid: prefs.bleServiceUuid,
      bleCharacteristicUuid: prefs.bleCharacteristicUuid,
    },
    savePreferences,

    autoReconnectEnabled: prefs.autoReconnectEnabled,
    toggleAutoReconnect,

    pairPrinter,
    autoReconnect,
    disconnect,
    forgetPrinter,

    printTicket,
    testPrint,

    ready: hydrated,
  };
}