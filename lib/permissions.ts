import { Role } from "@/types/role";

/** Peta akses menu; harus sejalan dengan policy backend (backend tetap penentu akhir). */
export const permissions = {
  dashboard: Object.values(Role),

  emr: [Role.ADMIN, Role.ADMIN_SISTEM, Role.DOKTER, Role.PERAWAT],

  antrianPoli: [Role.ADMIN, Role.ADMIN_SISTEM, Role.DOKTER, Role.PERAWAT, Role.PENDAFTARAN, Role.KASIR],

  pendaftaran: [Role.ADMIN, Role.ADMIN_SISTEM, Role.PERAWAT, Role.PENDAFTARAN],

  farmasi: [Role.ADMIN, Role.ADMIN_SISTEM, Role.FARMASI, Role.PENGADAAN],

  laporan: [Role.ADMIN, Role.ADMIN_SISTEM, Role.DOKTER, Role.PERAWAT],

  pembayaran: [Role.ADMIN, Role.ADMIN_SISTEM, Role.KASIR],

  penggunaHakAkses: [Role.ADMIN],
};
