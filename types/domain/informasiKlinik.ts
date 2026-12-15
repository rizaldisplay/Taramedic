/** Kontrak API Manajemen Klinik > Informasi Klinik (/api/informasi-klinik). */

export type KategoriInformasiApi = 'teks_berjalan' | 'jam_operasional' | 'reservasi_layanan';
export type KecepatanTeksBerjalanApi = 'lambat' | 'normal' | 'cepat';

export interface ProfilKlinikApi {
  logoUrl: string | null;
  namaKlinik: string;
  slogan: string;
  alamatKlinik: string;
  nomorTelepon: string;
  email: string;
  situsWeb: string;
  catatanTiketAntrean: string;
  diperbaruiAt: string | null;
}

export interface TeksBerjalanApi {
  aktif: boolean;
  kecepatan: KecepatanTeksBerjalanApi;
  jedaMs: number;
}

export interface InformasiLayarApi {
  id: number;
  kategori: KategoriInformasiApi;
  judul: string;
  deskripsi: string;
  kontakAtauJam: string | null;
  tautanReservasi: string | null;
  urutan: number;
  status: 'aktif' | 'nonaktif';
  diperbaruiOleh: string;
  diperbaruiAt: string | null;
}

export interface InformasiKlinikApi {
  profil: ProfilKlinikApi;
  teksBerjalan: TeksBerjalanApi;
  informasi: InformasiLayarApi[];
}

export interface SimpanInformasiPayload {
  kategori?: KategoriInformasiApi;
  judul: string;
  deskripsi: string;
  kontakAtauJam?: string | null;
  tautanReservasi?: string | null;
  urutan: string | number;
  status: 'aktif' | 'nonaktif';
}

export interface SimpanProfilPayload {
  namaKlinik: string;
  slogan: string;
  alamatKlinik: string;
  nomorTelepon: string;
  email: string;
  situsWeb: string;
  catatanTiketAntrean: string;
  logo?: File | null;
  hapusLogo?: boolean;
}

/** GET /informasi-klinik/publik (tanpa login) untuk layar antrean & kiosk. */
export interface InformasiKlinikPublik {
  klinik: {
    nama: string;
    slogan: string;
    alamat: string;
    telepon: string;
    email: string;
    situsWeb: string;
    catatanTiket: string;
    logoUrl: string | null;
  };
  teksBerjalan: TeksBerjalanApi & { pesan: ItemPublik[] };
  jamOperasional: ItemPublik[];
  reservasiLayanan: ItemPublik[];
}

interface ItemPublik {
  judul: string;
  deskripsi: string;
  kontakAtauJam: string | null;
  tautanReservasi: string | null;
}
