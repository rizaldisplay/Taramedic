import type { JenisReferensiRadiologi } from '@/types/domain/radiologi';

export type RadiologyCatalogTabKey = 'pemeriksaan' | 'kategori' | 'modalitas' | 'proyeksi' | 'lokasi_anatomi' | 'bahan_kontras' | 'mapping';

export interface CatalogTabConfig {
  key: RadiologyCatalogTabKey;
  label: string;
  singularLabel: string;
  secondaryColumnHeader: string;
  /** Jenis referensi di backend (null = katalog pemeriksaan). */
  jenis: JenisReferensiRadiologi | null;
}

export const CATALOG_TABS: CatalogTabConfig[] = [
  { key: 'pemeriksaan', label: 'Pemeriksaan', singularLabel: 'Pemeriksaan', secondaryColumnHeader: 'Modalitas / area', jenis: null },
  { key: 'kategori', label: 'Kategori', singularLabel: 'Kategori', secondaryColumnHeader: 'Kelompok layanan', jenis: 'kategori' },
  { key: 'modalitas', label: 'Modalitas', singularLabel: 'Modalitas', secondaryColumnHeader: 'Kode DICOM / jenis', jenis: 'modalitas' },
  { key: 'proyeksi', label: 'Proyeksi / View', singularLabel: 'Proyeksi', secondaryColumnHeader: 'Arah berkas sinar', jenis: 'proyeksi' },
  { key: 'lokasi_anatomi', label: 'Lokasi anatomi', singularLabel: 'Lokasi Anatomi', secondaryColumnHeader: 'Regio / terminologi SNOMED', jenis: 'lokasi_anatomi' },
  { key: 'bahan_kontras', label: 'Bahan kontras', singularLabel: 'Bahan Kontras', secondaryColumnHeader: 'Rute pemberian / zat aktif', jenis: 'bahan_kontras' },
  { key: 'mapping', label: 'Mapping', singularLabel: 'Mapping', secondaryColumnHeader: 'Standar LOINC / SNOMED CT', jenis: null },
];
