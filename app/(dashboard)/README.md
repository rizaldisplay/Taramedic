# app/(dashboard)

Halaman yang memakai layout dashboard (Sidebar + header). Folder dikelompokkan
mengikuti bagian menu di `components/layouts/Sidebar.tsx`.

Folder bertanda kurung `(nama)` adalah **route group** Next.js: hanya untuk
pengelompokan, **tidak** masuk URL. Contoh:
`(pelayanan-pasien)/(pelayanan-klinis)/poli-rawat-jalan/page.tsx` → `/poli-rawat-jalan`.

| Group | Isi (URL) |
| --- | --- |
| `(pelayanan-pasien)` | `/dashboard` |
| ├ `(administrasi)` | `/pendaftaran-rajal`, `/penjadwalan-kunjungan`, `/rujukan-pasien` |
| ├ `(antrean-publik)` | `/layar-antrean`, `/antrean/{poli,farmasi,kasir}` |
| ├ `(pelayanan-klinis)` | `/poli-rawat-jalan`, `/pemeriksaan-perawat`, `/pemeriksaan-dokter`, `/tindakan-klinis`, `/emr/{perawat,dokter}` |
| └ `(layanan-penunjang)` | `/farmasi`, `/laboratorium`, `/radiologi`, `/kasir` |
| `(manajemen-persetujuan)` | `/kotak-persetujuan`, `/alur-persetujuan` |
| `(logistik-pengadaan)` | |
| ├ `(pembelian-pengadaan)` | `/pemasok-mapping`, `/permintaan-pengadaan`, `/pesanan-pembelian`, `/penerimaan`, `/retur-pemasok`, `/faktur-pemasok`, `/pembayaran`, `/umur-utang-pemasok` |
| └ `(persediaan)` | `/persediaan-*` |
| `(manajemen-klinik)` | `/laporan`, `/informasi-klinik` |
| ├ `(organisasi)` | `/organisasi-*` |
| └ `(sdmk)` | `/sdmk`, `/divisi-jabatan` |
| `(data-master)` | `/master-data-{pasien,radiologi,tindakan,layanan,laboratorium}`, `/masterdata/*` |
| ├ `(master-klinis)` | `/master-data-klinis-{diagnosis,referensi}` |
| └ `(master-farmasi)` | `/master-data-{formularium-restriksi,racikan,obat-khusus,referensi-farmasi}` |
| `(pengaturan-sistem)` | `/pengguna-hak-akses`, `/settings/*` |

## Aturan

- `page.tsx` di sini hanya pembungkus tipis; logika halaman ada di `features/<domain>/...`.
- Halaman baru: taruh di group yang sesuai dengan letak menunya di Sidebar.
- Dua halaman di group berbeda tidak boleh punya URL yang sama (Next.js akan error).
