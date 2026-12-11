# features/

Logika tiap fitur (komponen, slice Redux, service API, util). Halaman di
`app/` hanya me-render `page.tsx` dari sini. Kelompok folder mengikuti bagian
menu di `components/layouts/Sidebar.tsx` (sama dengan route group di
`app/(dashboard)`).

```
features/
├── auth/                      login, OTP, authSlice
├── dashboard/                 dashboard per peran
├── notification/              notificationSlice
│
├── pelayanan-pasien/
│   ├── administrasi/          pendaftaran-rajal, penjadwalan-kunjungan, rujukan-pasien, shared
│   ├── antrean-publik/        layar-antrean (TV), mesin-antrean (kiosk + kioskSlice), panel antrean poli/farmasi/kasir
│   ├── pelayanan-klinis/      poli-rawat-jalan, pemeriksaan-perawat, pemeriksaan-dokter, tindakan-klinis
│   ├── pemeriksaan/           form EMR: dokter/*, perawat/*
│   └── penunjang/             farmasi, laboratorium, radiologi, kasir
│
├── manajemen-persetujuan/     kotak-persetujuan, alur-persetujuan
├── logistik-pengadaan/        pembelian-pengadaan, persediaan
├── manajemen-klinik/          laporan, informasi-klinik, organisasi, sdmk
│
├── data-master/
│   ├── umum/                  master organisasi (unit-poli, lokasi, loket), produk & tarif obat (API), sdmkSlice
│   ├── farmasi/               formularium, obat khusus, racikan, referensi formula
│   ├── klinis/                diagnosis, referensi klinis
│   └── pasien/ layanan/ tindakan/ laboratorium/ radiologi/
│
└── pengaturan-sistem/         pengguna-hak-akses, pengaturan (printer, metode bayar, perangkat publik)
```

## Isi satu fitur

```
<fitur>/
├── page.tsx       komponen halaman (diimpor app/.../page.tsx)
├── components/    UI fitur
├── slices/        Redux Toolkit (daftarkan di store/index.ts)
├── services/      panggilan API lewat `api` dari @/services/api
├── utils/         helper murni
└── types.ts       tipe khusus fitur (tipe domain bersama di /types)
```

## Aturan

- Import antar-fitur memakai alias `@/features/...`; di dalam satu fitur boleh relatif.
- Fitur baru: taruh di kelompok yang sama dengan letak menunya di Sidebar.
