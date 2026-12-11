@AGENTS.md

# Catatan khusus Claude

- Pengguna berkomunikasi dalam Bahasa Indonesia; balas dalam Bahasa Indonesia.
- Perubahan yang menyentuh kontrak API: baca controller/resource di backend (`../../laravel-taramedic/laravel-taramedic`) dulu, ubah kedua sisi bersamaan, dan jalankan test backend (`php artisan test`).
- Sebelum menyatakan selesai: `npx tsc --noEmit -p .` dan `npx eslint <file yang diubah>`; laporkan error lama secara terpisah dari error baru.
- Jangan commit kecuali diminta.
