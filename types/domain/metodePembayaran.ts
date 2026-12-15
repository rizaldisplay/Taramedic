/** Kontrak /api/pengaturan/metode-pembayaran (MetodePembayaranController di backend). */
export interface MetodePembayaranApi {
  transferBank: {
    aktif: boolean;
    namaMetode: string;
    namaBank: string;
    namaPemilikRekening: string;
    nomorRekening: string;
    petunjuk: string;
  };
  debitEdc: {
    aktif: boolean;
    namaMetode: string;
    namaMerchant: string;
    idTerminal: string;
    petunjuk: string;
  };
  qris: {
    aktif: boolean;
    namaMetode: string;
    namaMerchant: string;
    idMerchant: string;
    petunjuk: string;
    /** URL bertanda tangan (berlaku 30 menit) ke gambar QRIS privat; null bila belum diunggah. */
    gambarUrl: string | null;
    namaFile: string | null;
  };
  diperbaruiAt: string | null;
  /** Superadmin/Admin Sistem boleh mengubah; kasir hanya membaca. */
  bisaKelola: boolean;
}

export type SimpanMetodePembayaranPayload = {
  transferBank: MetodePembayaranApi['transferBank'];
  debitEdc: MetodePembayaranApi['debitEdc'];
  qris: Omit<MetodePembayaranApi['qris'], 'gambarUrl' | 'namaFile'>;
  qrisGambar?: File | null;
  hapusGambarQris?: boolean;
};
