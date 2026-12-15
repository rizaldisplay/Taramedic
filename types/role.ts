/**
 * Peran pengguna, sama dengan backend App\Enums\UserRole (nilai & urutan).
 * `admin` = Superadmin (nilai lama dipertahankan); hanya Superadmin yang mengelola pengguna.
 */
export enum Role {
  ADMIN = "admin",
  DOKTER = "dokter",
  ADMIN_SISTEM = "admin_sistem",
  PENDAFTARAN = "pendaftaran",
  FARMASI = "farmasi",
  PENGADAAN = "pengadaan",
  PERAWAT = "perawat",
  KASIR = "kasir",
}

/** Label tampilan; harus sama dengan UserRole::label() di backend. */
export const ROLE_LABEL: Record<Role, string> = {
  [Role.ADMIN]: "Superadmin",
  [Role.DOKTER]: "Dokter",
  [Role.ADMIN_SISTEM]: "Admin Sistem",
  [Role.PENDAFTARAN]: "Petugas Pendaftaran",
  [Role.FARMASI]: "Farmasi",
  [Role.PENGADAAN]: "Pengelola Pembelian dan Pengadaan",
  [Role.PERAWAT]: "Perawat",
  [Role.KASIR]: "Kasir & Billing",
};

/** Pengelola sistem (Superadmin + Admin Sistem): boleh mengubah master data & konfigurasi. */
export const isPengelola = (roles: string[] | undefined): boolean =>
  !!roles?.some((r) => r === Role.ADMIN || r === Role.ADMIN_SISTEM);

/** Hanya Superadmin yang menetapkan peran & status akun. */
export const isSuperadmin = (roles: string[] | undefined): boolean => !!roles?.includes(Role.ADMIN);
