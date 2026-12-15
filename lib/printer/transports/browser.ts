import type { PairedDevice } from '@/types/printer';
import type { PrinterTransport } from './types';

/** Perangkat semu untuk mode dialog browser: selalu "terpasang" karena printer dipilih di dialog OS. */
export const BROWSER_DEVICE: PairedDevice = { id: 'browser', name: 'Antrean Sistem Operasi' };

/**
 * Mode Dialog browser. Tidak mengirim byte ESC/POS: useReceiptPrinter mencetak lewat
 * printReceiptInBrowser (HTML + window.print) bila jalur ini dipilih.
 */
export class BrowserTransport implements PrinterTransport {
  readonly type = 'browser' as const;

  isSupported(): boolean {
    return typeof window !== 'undefined' && typeof window.print === 'function';
  }

  isConnected(): boolean {
    return this.isSupported();
  }

  async pair(): Promise<PairedDevice | null> {
    return BROWSER_DEVICE;
  }

  async reconnect(): Promise<PairedDevice | null> {
    return BROWSER_DEVICE;
  }

  async write(): Promise<void> {
    throw new Error('Mode Dialog browser tidak mengirim perintah ESC/POS.');
  }

  async disconnect(): Promise<void> {}

  async forget(): Promise<void> {}

  setDisconnectHandler(): void {}
}
