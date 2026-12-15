import type { PrinterTransportType } from '@/types/printer';
import { BluetoothTransport } from './bluetooth';
import { BrowserTransport } from './browser';
import { UsbTransport } from './usb';
import type { PrinterTransport } from './types';

export type { PrinterTransport, TransportOptions } from './types';
export { BROWSER_DEVICE } from './browser';

export const TRANSPORT_TYPES: PrinterTransportType[] = ['bluetooth', 'usb', 'browser'];

export const TRANSPORT_LABEL: Record<PrinterTransportType, string> = {
  bluetooth: 'Bluetooth',
  usb: 'USB',
  browser: 'Browser',
};

export function createTransports(): Record<PrinterTransportType, PrinterTransport> {
  return {
    bluetooth: new BluetoothTransport(),
    usb: new UsbTransport(),
    browser: new BrowserTransport(),
  };
}