'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileText,
  History,
} from 'lucide-react';

export type ClinicalOrderStatus =
  | 'dibatalkan'
  | 'menunggu_penerimaan'
  | 'sedang_dilaksanakan'
  | 'selesai';

export type ClinicalOrderPriority = 'Rutin' | 'Segera' | 'Cito';

export interface ClinicalOrderItem {
  id: string;
  orderNumber: number;
  title: string;
  masterCode: string;
  doctorInstruction: string;
  cancellationReason?: string;
  orderTime: string;
  cancellationTime?: string;
  realizationNote: string;
  requestingDoctor: string;
  realizationStatusText: string;
  cancelledBy?: string;
  status: ClinicalOrderStatus;
  priority: ClinicalOrderPriority;
  canOpenRealization?: boolean;
}

export interface RingkasanPemeriksaanData {
  statusKunjungan: string;
  detailKunjungan: string;
  penjamin: string;
  statusPembayaran: string;
  alergiSummary: string;
  diagnosisTerakhir: string;
  catatanRiwayatMedis: string;
  riwayatTindakan: ClinicalOrderItem[];
}

const DEFAULT_RINGKASAN_DATA: RingkasanPemeriksaanData = {
  statusKunjungan: 'Sedang Diperiksa Dokter',
  detailKunjungan: 'Poli Umum · Pemeriksaan Umum',
  penjamin: 'Umum',
  statusPembayaran: 'Pembayaran: Belum Bayar',
  alergiSummary:
    'Riwayat alergi belum tersedia; status alergi belum dapat disimpulkan.',
  diagnosisTerakhir:
    'Data diagnosis dari kunjungan terdahulu belum tersedia.',
  catatanRiwayatMedis:
    'Belum ada catatan riwayat medis untuk ditampilkan.',
  riwayatTindakan: [
    {
      id: 'ord-1',
      orderNumber: 1,
      title: 'Edukasi pasien dan keluarga',
      masterCode: 'TND-0002',
      doctorInstruction: 'Tidak ada instruksi tambahan.',
      cancellationReason: 'teststt',
      orderTime: '12 Nov 2026, 11.09',
      cancellationTime: '12 Nov 2026, 16.48',
      realizationNote: 'Belum ada realisasi tindakan.',
      requestingDoctor: 'dr. Altharrazka Kenigara Rizfan',
      realizationStatusText: 'Belum ada realisasi',
      cancelledBy: 'dr. Altharrazka Kenigara Rizfan',
      status: 'dibatalkan',
      priority: 'Segera',
      canOpenRealization: false,
    },
    {
      id: 'ord-2',
      orderNumber: 2,
      title: 'Edukasi pasien dan keluarga',
      masterCode: 'TND-0002',
      doctorInstruction: 'test',
      cancellationReason: 'testttt',
      orderTime: '12 Nov 2026, 11.10',
      cancellationTime: '12 Nov 2026, 16.48',
      realizationNote: 'Belum ada realisasi tindakan.',
      requestingDoctor: 'dr. Altharrazka Kenigara Rizfan',
      realizationStatusText: 'Belum ada realisasi',
      cancelledBy: 'dr. Altharrazka Kenigara Rizfan',
      status: 'dibatalkan',
      priority: 'Rutin',
      canOpenRealization: false,
    },
    {
      id: 'ord-3',
      orderNumber: 3,
      title: 'Edukasi pasien dan keluarga',
      masterCode: 'TND-0002',
      doctorInstruction: 'Tidak ada instruksi tambahan.',
      orderTime: '18 Nov 2026, 14.58',
      realizationNote: 'Belum ada realisasi tindakan.',
      requestingDoctor: 'dr. Altharrazka Kenigara Rizfan',
      realizationStatusText: 'Belum ada realisasi',
      status: 'menunggu_penerimaan',
      priority: 'Rutin',
      canOpenRealization: true,
    },
  ],
};

const ORDER_STATUS_BADGE: Record<
  ClinicalOrderStatus,
  { label: string; className: string }
> = {
  dibatalkan: {
    label: 'Dibatalkan',
    className:
      'bg-rose-50/90 text-rose-500 border border-rose-200/80',
  },
  menunggu_penerimaan: {
    label: 'Menunggu penerimaan',
    className:
      'bg-amber-50/90 text-amber-600 border border-amber-200/80',
  },
  sedang_dilaksanakan: {
    label: 'Sedang dilaksanakan',
    className:
      'bg-[#edf7fc] text-[#0077b6] border border-[#b8e6ef]',
  },
  selesai: {
    label: 'Selesai',
    className:
      'bg-emerald-50 text-emerald-600 border border-emerald-200/80',
  },
};

const ORDER_PRIORITY_BADGE: Record<ClinicalOrderPriority, string> = {
  Rutin: 'bg-slate-100/90 text-slate-600 border border-slate-200/80',
  Segera: 'bg-amber-50/80 text-amber-600 border border-amber-200/80',
  Cito: 'bg-rose-50 text-rose-600 border border-rose-200/80',
};

export default function HalamanRingkasan({
  data = DEFAULT_RINGKASAN_DATA,
  onOpenClinicalActions,
  onOpenRealization,
}: {
  data?: RingkasanPemeriksaanData;
  onOpenClinicalActions?: () => void;
  onOpenRealization?: (item: ClinicalOrderItem) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'semua' | ClinicalOrderStatus>(
    'semua',
  );

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'semua') return data.riwayatTindakan;
    return data.riwayatTindakan.filter((item) => item.status === statusFilter);
  }, [data.riwayatTindakan, statusFilter]);

  return (
    <div className="w-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          1. SECTION HEADING: RINGKASAN KUNJUNGAN / RINGKASAN PEMERIKSAAN
         ===================================================================== */}
      <div className="pt-0.5">
        <p className="text-[11px] font-medium text-slate-400">
          Ringkasan Kunjungan
        </p>
        <h2 className="text-sm font-extrabold text-[#0f3d56] mt-0.5 leading-snug">
          Ringkasan Pemeriksaan
        </h2>
      </div>

      {/* =====================================================================
          2. GRID 2 KOLOM: STATUS KUNJUNGAN & PENJAMIN
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
        {/* Kartu Status Kunjungan */}
        <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)] flex items-start gap-3">
          <Activity className="w-4 h-4 text-[#008ba6] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#0f3d56]">
              Status Kunjungan
            </p>
            <p className="text-xs font-extrabold text-[#0f3d56] mt-1">
              {data.statusKunjungan}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {data.detailKunjungan}
            </p>
          </div>
        </div>

        {/* Kartu Penjamin */}
        <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)] flex items-start gap-3">
          <CreditCard className="w-4 h-4 text-[#008ba6] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#0f3d56]">Penjamin</p>
            <p className="text-xs font-extrabold text-[#0f3d56] mt-1">
              {data.penjamin}
            </p>
            <span className="inline-flex items-center mt-1.5 px-2 py-0.5 rounded-md bg-amber-50/90 border border-amber-200/80 text-[10px] font-bold text-amber-700">
              {data.statusPembayaran}
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================================
          3. GRID 2 KOLOM: ALERGI & DIAGNOSIS TERAKHIR
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
        {/* Kartu Alergi */}
        <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)] flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#0f3d56]">Alergi</p>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              {data.alergiSummary}
            </p>
          </div>
        </div>

        {/* Kartu Diagnosis Terakhir */}
        <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)] flex items-start gap-3">
          <FileText className="w-4 h-4 text-[#008ba6] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#0f3d56]">
              Diagnosis Terakhir
            </p>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
              {data.diagnosisTerakhir}
            </p>
          </div>
        </div>
      </div>

      {/* =====================================================================
          4. KARTU FULL-WIDTH: CATATAN DARI RIWAYAT MEDIS
         ===================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200/90 px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)] flex items-start gap-3">
        <History className="w-4 h-4 text-[#008ba6] shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#0f3d56]">
            Catatan Dari Riwayat Medis
          </p>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            {data.catatanRiwayatMedis}
          </p>
        </div>
      </div>

      {/* =====================================================================
          5. KARTU INDUK: RIWAYAT TINDAKAN KLINIS
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.02)] overflow-hidden">
        {/* Header Riwayat Tindakan Klinis + Filter Status Order + Link Tindakan Klinis */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <ClipboardList className="w-4 h-4 text-[#008ba6] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <h3 className="text-xs font-extrabold text-[#0f3d56] leading-snug">
                Riwayat Tindakan Klinis
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Instruksi, pelaksana, hasil, validasi, dan status billing
                kunjungan ini.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-slate-400 font-medium">Status Order</span>
              <div className="relative">
                <select
                  aria-label="Filter status order tindakan klinis"
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(
                      e.target.value as 'semua' | ClinicalOrderStatus,
                    )
                  }
                  className="appearance-none bg-white border border-slate-200/90 rounded-lg pl-2.5 pr-7 py-1 text-[11px] font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="semua">Semua Status</option>
                  <option value="dibatalkan">Dibatalkan</option>
                  <option value="menunggu_penerimaan">Menunggu penerimaan</option>
                  <option value="sedang_dilaksanakan">Sedang dilaksanakan</option>
                  <option value="selesai">Selesai</option>
                </select>
                <ChevronDown className="w-3 h-3 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenClinicalActions}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0077b6] hover:text-[#005b8e] transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Tindakan Klinis</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Daftar Item Order Tindakan Klinis */}
        {filteredOrders.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-400">
            Belum ada riwayat order tindakan klinis untuk filter ini.
          </div>
        ) : (
          <div className="divide-y divide-slate-200/75">
            {filteredOrders.map((order) => {
              const statusBadge = ORDER_STATUS_BADGE[order.status];
              const priorityClass = ORDER_PRIORITY_BADGE[order.priority];

              return (
                <div
                  key={order.id}
                  className="px-4 sm:px-5 py-4 bg-white hover:bg-slate-50/40 transition-colors"
                >
                  {/* Baris Atas Item: Judul, Kode Master, Badge Status, Prioritas & Aksi */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-extrabold text-[#0f3d56]">
                        {order.title}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Kode Master:{' '}
                        <span className="font-mono font-semibold text-slate-500">
                          {order.masterCode}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${statusBadge.className}`}
                      >
                        {statusBadge.label}
                      </span>

                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${priorityClass}`}
                      >
                        {order.priority}
                      </span>

                      {order.canOpenRealization && (
                        <button
                          type="button"
                          onClick={() => onOpenRealization?.(order)}
                          className="inline-flex items-center gap-0.5 ml-1 text-[11px] font-bold text-[#0077b6] hover:text-[#005b8e] transition-colors cursor-pointer"
                        >
                          <span>Buka realisasi</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Baris Tengah Item: 2 Kolom Detail Order & Pemesan/Realisasi */}
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px]">
                    {/* Kolom Kiri */}
                    <div className="space-y-2.5">
                      <div>
                        <p className="text-[10px] text-slate-400">
                          Instruksi dokter:
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          {order.doctorInstruction}
                        </p>
                      </div>

                      {order.cancellationReason && (
                        <div>
                          <p className="text-[10px] text-slate-400">
                            Alasan pembatalan:
                          </p>
                          <p className="text-slate-600 mt-0.5">
                            {order.cancellationReason}
                          </p>
                        </div>
                      )}

                      <div>
                        <p className="text-[10px] text-slate-400">ID order</p>
                        <p className="font-mono font-semibold text-slate-700 mt-0.5">
                          #{order.orderNumber}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-slate-400">
                          Waktu pemesanan
                        </p>
                        <p className="text-slate-700 font-medium tabular-nums mt-0.5">
                          {order.orderTime}
                        </p>
                      </div>

                      {order.cancellationTime && (
                        <div>
                          <p className="text-[10px] text-slate-400">
                            Waktu pembatalan
                          </p>
                          <p className="text-slate-700 font-medium tabular-nums mt-0.5">
                            {order.cancellationTime}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Kolom Kanan */}
                    <div className="space-y-2.5">
                      <div>
                        <p className="text-[10px] text-slate-400">
                          Dokter pemesan
                        </p>
                        <p className="text-slate-700 font-semibold mt-0.5">
                          {order.requestingDoctor}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-slate-400">Realisasi</p>
                        <p className="text-slate-600 mt-0.5">
                          {order.realizationStatusText}
                        </p>
                      </div>

                      {order.cancelledBy && (
                        <div>
                          <p className="text-[10px] text-slate-400">
                            Dibatalkan oleh
                          </p>
                          <p className="text-slate-700 font-semibold mt-0.5">
                            {order.cancelledBy}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Catatan Realisasi di Bagian Bawah Setiap Item */}
                  <p className="text-[10px] text-slate-400 mt-3 pt-2 border-t border-slate-100/80">
                    {order.realizationNote}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}