<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Taramedic — Frontend (Next.js)

Sistem informasi klinik (pendaftaran rawat jalan, antrean, EMR, farmasi, kasir, masterdata). Repo ini hanya UI; semua data dan aturan bisnis ada di backend Laravel (`../../laravel-taramedic/laravel-taramedic`, lihat AGENTS.md di sana). Data yang ditangani adalah **data kesehatan pasien (PHI)** — perlakukan setiap perubahan dengan standar keamanan fasilitas kesehatan.

## Perintah

```bash
npm run dev            # next dev --webpack (webpack wajib: worker TTS & WASM)
npx tsc --noEmit -p .  # cek tipe; abaikan error di .next/types (cache build)
npm run lint           # eslint
npm run build          # build produksi
```

Tidak ada test runner frontend. Verifikasi minimal setiap perubahan: `tsc` + `eslint` pada file yang diubah. Error `@radix-ui/react-dropdown-menu` = dependency belum ter-install (`npm install`), bukan bug kode.

## Env (`.env`)

`NEXT_PUBLIC_API_URL` (default `http://localhost:8000/api`), `NEXT_PUBLIC_REVERB_APP_KEY|HOST|PORT|SCHEME`. Semua `NEXT_PUBLIC_*` terkirim ke browser — **jangan pernah** menaruh secret di sana.

## Arsitektur

```
app/(auth)        login, verify-otp
app/(dashboard)   halaman staf (butuh login) — page.tsx tipis, hanya me-render feature
app/(public)      layar publik tanpa login: kiosq-antrian (TV), kiosq-pendaftaran (kiosk), queue, realtime
features/<kelompok>/<fitur>/ page.tsx, components/, slices/, services/, utils/ (peta: features/README.md)
components/       layouts (Sidebar, Topbar), ui, display
services/api.ts   instance axios `api` + API_BASE_URL
store/index.ts    registrasi semua reducer Redux
lib/              realtime (Echo), announcement + tts (suara TV), printer (ESC/POS Bluetooth), permissions
proxy.ts          gate rute (Next 16: pengganti middleware.ts)
types/            tipe domain; `types/common.ts` StatusAntrean = label backend
```

Aturan:
- Logika fitur tinggal di `features/`; `app/` hanya routing. Fitur baru → folder baru di kelompok `features/` yang sesuai letak menunya di Sidebar (lihat `features/README.md`), reducer didaftarkan di `store/index.ts`.
- Panggilan API **selalu** lewat `api` dari `@/services/api` (menyisipkan Bearer token + refresh otomatis saat 401, single-flight). Pengecualian: layar publik tanpa login memakai `fetch(API_BASE_URL…)` biasa.
- Async: `createAsyncThunk` + `rejectWithValue(pesan server)`. Di komponen, pakai `.unwrap()` dalam try/catch — tanpa `unwrap()` thunk yang gagal tetap dianggap sukses (bug yang pernah terjadi).
- Kontrak respons backend dibaca apa adanya (`data`, `message`, `meta`); jangan mengarang field. Bila tipe frontend dan label backend beda, samakan ke backend.
- Library yang terpasang tapi **tidak dipakai**: zustand, @tanstack/react-query, wouter, framer-motion, react-hook-form, zod. Jangan menambah pola state baru; pakai Redux Toolkit + state lokal. Jangan menambah dependency tanpa alasan kuat.

## Domain penting

- **Rute publik** didefinisikan di `lib/public-routes.ts` (`PUBLIC_DISPLAY_ROUTES`) dan dipakai `proxy.ts` + `app/layout.tsx`. Layar publik dipaksa mode terang.
- **Antrean**: kiosk → `POST /antrean/daftar` (BPJS→A, Umum→B, Asuransi→C). Kontroler pemanggil di `features/pelayanan-pasien/administrasi/pendaftaran-rajal` memakai `/counter/{loketId}/…`; loket = master Loket tipe "Ruang Pendaftaran". Alur: Panggil → Hadir → Selesai, atau Panggil → Lewati.
- **Realtime**: `getEcho()` (singleton, `lib/realtime/echo.ts`). Channel publik `queue-board` / `.queue.updated` (sinyal muat ulang) dan `display-board` / `.display.updated` (payload pengumuman). Setelah aksi, muat ulang data sendiri — jangan hanya bergantung pada Reverb.
- **Suara layar TV**: satu antrean global di `lib/announcement/queue.ts` (dedup berdasar `call_id` angka, ducking video, Piper TTS offline di worker, fallback Web Speech). Jangan memutar audio di luar antrean ini. Browser mewajibkan klik per halaman sebelum audio; hanya `?autostart=1` (kiosk dengan autoplay diizinkan) yang melewatinya.
- **Pusat Persetujuan**: `features/manajemen-persetujuan` (Kotak + Alur), API di `services/persetujuanApi.ts`, tipe `types/domain/persetujuan.ts`. Tombol aksi di Kotak mengikuti `izin` dari backend; belum ada modul sumber yang mengajukan (lihat AGENTS.md backend).
- **Master Data Pasien**: `features/data-master/pasien` (API di `services/masterPasienApi.ts`, state lokal — tidak memakai `patientSlice` untuk daftar). Tambah/ubah/detail memakai ulang modal Pendaftaran (`RegistrasiPasienModal`/`EditPasienModal` dengan `showDaftarBerobat={false}`, `DetailPasienModal`). Tidak ada hapus: hanya nonaktif dengan alasan. Pratinjau FHIR berisi identitas lengkap — hanya di state komponen.
- **Master Radiologi**: `features/data-master/radiologi` (API `services/radiologiApi.ts`, CSV `services/csvRadiologi.ts`, tipe `types/domain/radiologi.ts`, state lokal). Tampilan mengikuti desain asli: banner, 7 tab katalog (`katalogTabs.ts`), `KatalogRadiologi` (statistik, Template/Export/Import CSV, tabel, paginasi), `OperasionalRadiologi` (Perangkat = jenis `alat` + AE Title, Definisi parameter = jenis `parameter`). Kelas gaya bersama di `tampilan.tsx`. Tab Mapping = pemeriksaan dengan kolom LOINC/DICOM/SNOMED; import Mapping hanya memperbarui LOINC/ICD-9-CM pemeriksaan yang sudah ada. Hanya admin yang melihat tombol ubah/import.
- **Master Diagnosis ICD-10**: `features/data-master/klinis/diagnosis` (API `services/diagnosisApi.ts`, CSV `services/csvDiagnosis.ts` — header fleksibel & pemisah `,`/`;`, tipe `types/domain/diagnosis.ts`, state lokal). Tampilan = mockup asli (cadangan di `../mock-backup/diagnosis/`). Cari/filter/urut/paginasi di server; impor dikirim per 1000 baris; ekspor CSV dibuat backend. Panel detail menampilkan coding SATUSEHAT (Condition.code) + kendala/peringatan dari backend. Hanya admin yang melihat Tambah/Edit/Impor/aktif-nonaktif/validasi mapping.
- **Referensi Klinis**: `features/data-master/klinis/referensi-klinis` (API `services/referensiKlinisApi.ts`, tipe `types/domain/referensiKlinis.ts`). Hanya-baca sesuai mockup (cadangan `../mock-backup/referensi-klinis/`); data dari `ReferensiKlinisSeeder` backend. Panel detail menampilkan atribut + potongan FHIR SATUSEHAT dari backend.
- **Master Tindakan**: `features/data-master/tindakan` (API `services/tindakanApi.ts`, CSV `services/csvTindakan.ts`, tipe `types/domain/tindakan.ts`). Tampilan = mockup asli (cadangan `../mock-backup/tindakan/`); modal tambah & edit digabung dan diberi field yang dibutuhkan SATUSEHAT (nama ICD-9-CM, display SNOMED, tarif BPJS, profesi, billable/BMHP). Tab Tarif/Riwayat memuat `GET /master-tindakan/{id}/riwayat`. Impor per 500 baris, ekspor CSV dari backend.
- **Master Layanan**: `features/data-master/layanan` (API `services/layananApi.ts`, CSV `services/csvLayanan.ts`, tipe `types/domain/layanan.ts`). Tampilan = mockup asli (cadangan `../mock-backup/layanan/`). Tarif Umum/BPJS internal/Asuransi internal = tarif klinik; tab Tarif/Riwayat memuat `GET /master-layanan/{id}/riwayat`. Semua staf bisa melihat, hanya admin yang melihat Tambah/Edit/Impor/aktif-nonaktif. Bukan layanan antrean kiosk (`/services`).
- **Master Laboratorium**: `features/data-master/laboratorium` (API `services/laboratoriumApi.ts`, CSV `services/csvLaboratorium.ts`, tipe `types/domain/laboratorium.ts`). Tampilan = mockup asli (cadangan `../mock-backup/laboratorium/`); `Laboratorium.tsx` = header/KPI/tab Item + modal item & rentang rujukan, `TabReferensiLab.tsx` = Paket/Kategori/Spesimen, `TabLoincLab.tsx` = Pemetaan LOINC, `tampilanLab.tsx` = komponen bersama. Panel detail menampilkan kesiapan SATUSEHAT dari backend. Hanya admin yang melihat tombol ubah/impor/validasi.
- **Konfigurasi layar TV** per unit: `features/pelayanan-pasien/antrean-publik/layar-antrean/services/queueDisplayApi.ts`.

## UI & styling

- Tailwind 4. Dark mode lewat kelas `dark` di `<html>` + lapisan override di `app/globals.css` (bagian 17 dibuat otomatis). Untuk komponen baru, tulis varian `dark:` eksplisit; jangan menambah override global.
- Teks UI dalam Bahasa Indonesia. Tombol aksi: nonaktifkan saat proses berjalan (cegah klik ganda), tampilkan error dari server, jangan tampilkan "berhasil" sebelum respons sukses.

## Keamanan (wajib)

Frontend **bukan** batas keamanan. `proxy.ts` hanya mengecek keberadaan cookie, dan `lib/permissions.ts` hanya menyembunyikan menu. Setiap otorisasi harus ditegakkan backend; perubahan hak akses di UI tanpa perubahan di backend = celah.

- Token JWT tersimpan di cookie yang bisa dibaca JS (js-cookie), jadi **XSS = pencurian sesi**:
  - Dilarang `dangerouslySetInnerHTML` dengan data dari API/pengguna, `eval`, `new Function`, atau menyusun URL `javascript:`.
  - Link eksternal/`window.open` wajib `noopener,noreferrer`.
- Jangan simpan PHI (nama, NIK, No. RM, diagnosis, nomor HP) di `localStorage`, `sessionStorage`, URL query, atau `console.log`. Hapus `console.log` debug sebelum selesai (masih ada ±20 sisa lama).
- Jangan menampilkan pesan error mentah (stack, SQL) ke pengguna; tampilkan `message` dari backend atau pesan generik.
- Layar publik (TV/kiosk) hanya boleh menampilkan nomor antrean dan nama loket/layanan — tidak pernah nama pasien.
- Validasi input di form untuk UX, tetapi anggap backend satu-satunya validator yang dipercaya.

## Utang teknis yang diketahui

- Cookie token tanpa `Secure`/`SameSite`; refresh token 30 hari bisa dibaca JS. Target: cookie httpOnly yang di-set backend (butuh perubahan auth di kedua sisi).
- Jadwal dokter di `/kiosq-antrian` masih data contoh.
- Halaman Organisasi di Sidebar (`/organisasi-*`, `features/manajemen-klinik/organisasi`) masih mockup; versi yang tersambung API ada di `/masterdata/organisasi/*` (`features/data-master/umum/master-organisasi`).
