/**
 * Cetak struk lewat dialog cetak browser (antrean printer sistem operasi).
 * Isi struk sama dengan versi ESC/POS (escpos.ts), dirender sebagai HTML di iframe tersembunyi
 * dengan lebar kertas 58/80 mm, lalu window.print(). Tidak ada data yang dikirim ke server.
 */
import { DEFAULT_RECEIPT_SETTINGS } from './escpos';
import type { EncodeReceiptOptions, ReceiptSettings, Ticket } from '@/types/printer';

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function buildReceiptHtml(ticket: Ticket, options: EncodeReceiptOptions = {}): string {
  const width = options.paperWidth === 80 ? 80 : 58;
  const r: Required<ReceiptSettings> = { ...DEFAULT_RECEIPT_SETTINGS, ...(options.receiptSettings || {}) };
  const row = (labelText: string, value: string) =>
    `<div class="row"><span>${esc(labelText)}</span><span>${esc(value)}</span></div>`;
  const parts: string[] = [];

  if (r.show_institution_name) parts.push(`<div class="c b">${esc((options.institutionName || 'Antrian').toUpperCase())}</div>`);
  if (r.show_institution_address && options.institutionAddress) parts.push(`<div class="c">${esc(options.institutionAddress)}</div>`);
  if (r.show_institution_phone && options.institutionPhone) parts.push(`<div class="c">${esc(options.institutionPhone)}</div>`);
  if (r.show_receipt_title) parts.push(`<div class="c">${esc(r.receipt_title_label)}</div>`);
  parts.push('<hr class="d">');
  if (r.show_ticket_label) parts.push(`<div class="c">${esc(r.ticket_number_label)}</div>`);
  parts.push(`<div class="c b no">${esc(ticket.ticket_number || '-')}</div>`);
  parts.push('<hr class="d">');
  if (r.show_service_name) parts.push(row(r.service_name_label, ticket.service_name || '-'));
  if (r.show_service_code && ticket.service_code) parts.push(row(r.service_code_label, ticket.service_code));
  if (r.show_estimated_wait) parts.push(row(r.estimated_wait_label, `~${ticket.estimated_wait_minutes ?? 0} ${r.estimated_wait_suffix}`.trim()));
  if (r.show_waiting_count) parts.push(row(r.waiting_count_label, `${ticket.waiting_count ?? 0} ${r.waiting_count_suffix}`.trim()));
  if (r.show_queue_date && ticket.queue_date) parts.push(row(r.queue_date_label, ticket.queue_date));
  if (r.show_issued_time && ticket.issued_at) parts.push(row(r.issued_time_label, `${ticket.issued_at} WIB`));
  parts.push('<hr>');
  if (r.show_footer) {
    if (r.footer_line_1) parts.push(`<div class="c b">${esc(r.footer_line_1)}</div>`);
    if (r.footer_line_2) parts.push(`<div class="c">${esc(r.footer_line_2)}</div>`);
    if (r.thank_you_label) parts.push(`<div class="c" style="margin-top:2mm">${esc(r.thank_you_label)}</div>`);
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Struk</title><style>
@page { size: ${width}mm auto; margin: 0; }
html, body { margin: 0; padding: 0; }
body { width: ${width}mm; padding: 3mm ${width === 80 ? 4 : 2}mm; box-sizing: border-box;
  font: ${width === 80 ? 12 : 10.5}px/1.35 "Courier New", monospace; color: #000; }
.c { text-align: center; } .b { font-weight: 700; }
.no { font-size: ${width === 80 ? 44 : 36}px; line-height: 1.1; margin: 2mm 0; }
.row { display: flex; justify-content: space-between; gap: 2mm; }
.row span:last-child { text-align: right; }
hr { border: 0; border-top: 1px dashed #000; margin: 1.5mm 0; } hr.d { border-top-style: double; border-top-width: 3px; }
</style></head><body>${parts.join('')}</body></html>`;
}

/** Buka dialog cetak untuk struk; selesai saat dialog ditutup (atau setelah batas waktu). */
export function printReceiptInBrowser(ticket: Ticket, options: EncodeReceiptOptions = {}): Promise<void> {
  if (typeof document === 'undefined') {
    return Promise.reject(new Error('Dialog cetak hanya tersedia di browser.'));
  }

  return new Promise<void>((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(frame);

    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    if (!win || !doc) {
      frame.remove();
      reject(new Error('Dialog cetak tidak dapat dibuka.'));
      return;
    }

    let selesai = false;
    const bersihkan = () => {
      if (selesai) return;
      selesai = true;
      // Beri waktu browser menyerahkan dokumen ke antrean cetak sebelum iframe dibuang.
      setTimeout(() => frame.remove(), 500);
      resolve();
    };

    doc.open();
    doc.write(buildReceiptHtml(ticket, options));
    doc.close();

    win.addEventListener('afterprint', bersihkan);
    setTimeout(() => {
      try {
        win.focus();
        win.print(); // memblokir sampai dialog ditutup di sebagian besar browser
      } catch (error) {
        frame.remove();
        reject(error instanceof Error ? error : new Error('Dialog cetak gagal dibuka.'));
        return;
      }
      setTimeout(bersihkan, 1000);
    }, 50);
  });
}
