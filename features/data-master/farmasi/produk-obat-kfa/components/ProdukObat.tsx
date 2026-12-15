"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Check,
  ChevronDown,
  Download,
  FileSpreadsheet,
  Info,
  Layers,
  Package,
  Pencil,
  Pill,
  Plus,
  RotateCcw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { Modal } from "../../components/Modal";
import { Notice, type NoticeState } from "../../components/Notice";
import { RowActionMenu } from "../../components/RowActionMenu";
import { kelasMemuatUlang, useDebouncedValue, useRingkasanFarmasi, useServerList } from "../../components/useServerList";
import {
  KOLOM_PRODUK,
  bacaCsv,
  imporBertahap,
  ringkasImpor,
  templateProdukBmhp,
  templateProdukObat,
  unduhBlob,
} from "../../services/csvFarmasi";
import {
  eksporProduk,
  fetchOpsi,
  fetchProduk,
  imporProduk,
  formulariumDariApi,
  formulariumKeApi,
  pesanError,
  simpanProduk,
  tambahKemasan,
  ubahStatusKemasan,
  ubahStatusProduk,
} from "../../services/farmasiApi";
import type { KesiapanSatuSehat, OpsiFarmasi, OpsiItem, ProdukFarmasi } from "@/types/domain/farmasi";
import { StatusBadge } from "../../components/StatusBadge";
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
} from "../../components/TablePagination";

export type ProductCategoryClass = "Obat" | "BMHP" | "Alkes";
export type ProductStatus = "Aktif" | "Diarsipkan";
export type DrugProductType = "Generik" | "Merek" | "Racikan";
export type FormulariumStatus =
  "Formularium" | "Non-Formularium" | "Perlu Persetujuan";

export type RutePemberian =
  "Inhalasi" | "Intramuskular" | "Intravena" | "Oral" | "Topikal";

export interface UnitConversionItem {
  id: string;
  satuanKemasan: string;
  kodeKemasan: string;
  isiPerKemasan: number;
  status: "Aktif" | "Diarsipkan";
}

export interface PharmacyProductItem {
  id: string;
  /** Kode KFA produk (92/93xxxxxx); kosong bila belum dipetakan. */
  kode: string;
  kodeLokal: string;
  nama: string;
  namaGenerik: string;
  merek: string;
  kelasFormulir: ProductCategoryClass;
  bahanAktif: string;
  kekuatan: string;
  satuanKekuatan: string;
  bentukSediaan: string;
  golonganObat: string;
  kategoriProduk: string;
  produsen: string;
  produsenId: number | null;
  statusFormularium: FormulariumStatus;
  jenisProdukObat: DrugProductType;
  nomorRegistrasi: string;
  unitDasarFarmasi: string;
  rutePemberian?: RutePemberian[];
  status: ProductStatus;
  konversiSatuan: UnitConversionItem[];
  satusehat: KesiapanSatuSehat | null;
}

function dariApi(p: ProdukFarmasi): PharmacyProductItem {
  return {
    id: String(p.id),
    kode: p.kfaCode ?? "",
    kodeLokal: p.kodeLokal,
    nama: p.nama,
    namaGenerik: p.namaGenerik ?? "",
    merek: p.merek ?? "",
    kelasFormulir: p.kelas,
    bahanAktif: p.bahanAktif ?? "",
    kekuatan: p.kekuatan ?? "",
    satuanKekuatan: p.satuanKekuatan ?? "",
    bentukSediaan: p.bentukSediaan,
    golonganObat: p.golongan ?? "",
    kategoriProduk: p.kategori ?? "",
    produsen: p.produsen ?? "",
    produsenId: p.produsenId,
    statusFormularium: formulariumDariApi(p.statusFormularium),
    jenisProdukObat: p.jenisProduk,
    nomorRegistrasi: p.nomorRegistrasi ?? "",
    unitDasarFarmasi: p.satuanDasar ?? "",
    rutePemberian: p.rute,
    status: p.status,
    konversiSatuan: p.kemasan.map((k) => ({
      id: String(k.id),
      satuanKemasan: k.satuan,
      kodeKemasan: k.kode,
      isiPerKemasan: k.isi,
      status: k.status,
    })),
    satusehat: p.satusehat,
  };
}

/** Opsi dari server ("nama · kode"); daftar tetap di bawah dipakai bila server belum punya data. */
const keOpsi = (items: OpsiItem[] | undefined, fallback: { value: string; label: string }[]) =>
  items && items.length > 0
    ? items.map((o) => ({ value: o.nama, label: `${o.nama} · ${o.kode}` }))
    : fallback;

const KFA_PATTERN = /^9[23]\d{6}$/;

const SATUAN_KEKUATAN_OPTIONS = [
  { value: "mg", label: "mg · MG" },
  { value: "mcg", label: "mcg · MCG" },
  { value: "g", label: "g · GRAM" },
  { value: "ml", label: "ml · ML" },
  { value: "mg/ml", label: "mg/ml · MG/ML" },
  { value: "IU", label: "IU · IU" },
  { value: "%", label: "% · PERSEN" },
];

const BENTUK_SEDIAAN_OPTIONS = [
  { value: "Tablet", label: "Tablet · DF-TABLET" },
  { value: "Kapsul", label: "Kapsul · DF-KAPSUL" },
  { value: "Sirup", label: "Sirup · DF-SIRUP" },
  { value: "Tetes Mata", label: "Tetes Mata · DF-TETES-MATA-D8AC2E87" },
  { value: "Injeksi", label: "Injeksi · DF-INJEKSI" },
  { value: "Salep / Krim", label: "Salep / Krim · DF-TOPIKAL" },
];

const GOLONGAN_OBAT_OPTIONS = [
  { value: "Obat Bebas", label: "Obat Bebas · KFA_CONTROLLED_OBAT BEBAS" },
  { value: "Obat Bebas Terbatas", label: "Obat Bebas Terbatas · KFA_OBT" },
  { value: "Obat Keras", label: "Obat Keras · KFA_OBAT_KERAS" },
  { value: "Psikotropika", label: "Psikotropika · KFA_PSIKOTROPIKA" },
  { value: "Narkotika", label: "Narkotika · KFA_NARKOTIKA" },
];

const KATEGORI_PRODUK_OPTIONS = [
  { value: "Obat Generik", label: "Obat Generik · GENERIC" },
  { value: "Obat Paten / Merek", label: "Obat Paten / Merek · BRAND" },
  { value: "Obat Bahan Alam", label: "Obat Bahan Alam · HERBAL" },
  { value: "Suplemen & Vitamin", label: "Suplemen & Vitamin · SUPPLEMENT" },
];

const RUTE_PEMBERIAN_OPTIONS: RutePemberian[] = [
  "Inhalasi",
  "Intramuskular",
  "Intravena",
  "Oral",
  "Topikal",
];

const SATUAN_DASAR_STOK_OPTIONS = [
  { value: "Tablet", label: "Tablet · TAB" },
  { value: "Kapsul", label: "Kapsul · CAP" },
  { value: "Kaplet", label: "Kaplet · KAPLET" },
  { value: "Botol", label: "Botol · BTL" },
  { value: "Ampul", label: "Ampul · AMP" },
  { value: "Vial", label: "Vial · VIAL" },
  { value: "Tube", label: "Tube · TUBE" },
  { value: "Sachet", label: "Sachet · SACHET" },
  { value: "Pcs", label: "Pcs · PCS" },
  { value: "mg", label: "mg · MG" },
  { value: "ml", label: "ml · ML" },
];

const SATUAN_KEMASAN_OPTIONS = [
  { value: "Bungkus", code: "BUNGKUS" },
  { value: "Strip", code: "STRIP" },
  { value: "Blister", code: "BLISTER" },
  { value: "Box", code: "BOX" },
  { value: "Botol", code: "BOTOL" },
  { value: "Dus", code: "DUS" },
  { value: "Tube", code: "TUBE" },
];

const toolbarButtonClass =
  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait";

export default function MasterProdukFarmasi() {
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const [saving, setSaving] = useState(false);
  const [opsi, setOpsi] = useState<OpsiFarmasi | null>(null);
  // Impor CSV: satu input file, grup tombol (Obat/BMHP) menentukan kelas bawaan baris tanpa kolom kelas.
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imporKelas, setImporKelas] = useState<"Obat" | "BMHP">("Obat");
  const [sibukCsv, setSibukCsv] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState<
    "Semua" | ProductCategoryClass
  >("Semua");
  const [statusFilter, setStatusFilter] = useState<"Semua" | ProductStatus>(
    "Semua",
  );
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [currentPage, setCurrentPage] = useState(1);

  // Drawer / Modal Daftarkan & Edit Produk + Tab Konversi Satuan
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [drawerTab, setDrawerTab] = useState<"master" | "konversi">("master");
  const [editingProduct, setEditingProduct] =
    useState<PharmacyProductItem | null>(null);
  const editingProductId = editingProduct?.id ?? null;

  // Form State Identitas Utama & Detail Klinis
  const [formKelas, setFormKelas] = useState<ProductCategoryClass>("Obat");
  const [formKodeLokal, setFormKodeLokal] = useState("");
  const [formKodeKfa, setFormKodeKfa] = useState("");
  const [formNama, setFormNama] = useState("");
  const [formNamaGenerik, setFormNamaGenerik] = useState("");
  const [formMerek, setFormMerek] = useState("");
  const [formBahanAktif, setFormBahanAktif] = useState("");
  const [formKekuatan, setFormKekuatan] = useState("");
  const [formSatuanKekuatan, setFormSatuanKekuatan] = useState("mg");
  const [formBentukSediaan, setFormBentukSediaan] = useState("");
  const [formGolonganObat, setFormGolonganObat] = useState("Obat Bebas");
  const [formKategoriProduk, setFormKategoriProduk] = useState("");
  const [formProdusen, setFormProdusen] = useState("");
  const [formStatusFormularium, setFormStatusFormularium] =
    useState<FormulariumStatus>("Formularium");
  const [formJenisProdukObat, setFormJenisProdukObat] =
    useState<DrugProductType>("Generik");
  const [formNomorRegistrasi, setFormNomorRegistrasi] = useState("");
  const [formUnitDasar, setFormUnitDasar] = useState("");
  const [formRutePemberian, setFormRutePemberian] = useState<RutePemberian[]>(
    [],
  );

  // Form State Konversi Satuan Kemasan
  const [selectedKemasan, setSelectedKemasan] = useState("");
  const [isiPerKemasan, setIsiPerKemasan] = useState("");

  const q = useDebouncedValue(searchQuery);
  const kelasApi = classFilter === "Semua" ? "" : classFilter;
  const statusApi =
    statusFilter === "Semua" ? "" : statusFilter === "Aktif" ? "aktif" : "diarsipkan";
  const {
    items: paginatedProducts,
    meta,
    loading,
    refreshing,
    version,
    reload,
  } = useServerList<PharmacyProductItem>(
    async () => {
      const res = await fetchProduk({ q, kelas: kelasApi, status: statusApi, page: currentPage, limit: pageSize });
      return { ...res, data: res.data.map(dariApi) };
    },
    `${q}|${kelasApi}|${statusApi}|${currentPage}|${pageSize}`,
    (text) => setNotice({ type: "error", text }),
  );
  const ringkasan = useRingkasanFarmasi(version);
  const activeCount = ringkasan?.produk.aktif ?? 0;
  const totalCount = meta.totalData;
  const safePage = Math.min(currentPage, Math.max(1, meta.lastPage));

  useEffect(() => {
    fetchOpsi()
      .then(setOpsi)
      .catch(() => undefined); // daftar tetap dipakai sebagai cadangan
  }, []);

  const bentukSediaanOptions = keOpsi(opsi?.bentukSediaan, BENTUK_SEDIAAN_OPTIONS);
  const golonganObatOptions = keOpsi(opsi?.golonganObat, GOLONGAN_OBAT_OPTIONS);
  const kategoriProdukOptions = keOpsi(opsi?.kategoriProduk, KATEGORI_PRODUK_OPTIONS);
  const satuanDasarOptions = keOpsi(opsi?.satuan, SATUAN_DASAR_STOK_OPTIONS);
  const produsenOptions = [
    { value: "", label: "Tidak ada produsen" },
    ...(opsi?.produsen ?? []).map((m) => ({ value: String(m.id), label: `${m.nama} · ${m.kode}` })),
  ];

  /** Respons server menggantikan produk yang sedang dibuka (kemasan, status, kesiapan). */
  const terapkan = (p: ProdukFarmasi) => {
    const item = dariApi(p);
    setEditingProduct((cur) => (cur && cur.id === item.id ? item : cur));
    return item;
  };

  const openCreateDrawer = () => {
    setEditingProduct(null);
    setDrawerTab("master");
    setFormKelas("Obat");
    setFormKodeLokal("");
    setFormKodeKfa("");
    setFormNama("");
    setFormNamaGenerik("");
    setFormMerek("");
    setFormBahanAktif("");
    setFormKekuatan("");
    setFormSatuanKekuatan("mg");
    setFormBentukSediaan("");
    setFormGolonganObat("Obat Bebas");
    setFormKategoriProduk("");
    setFormProdusen("");
    setFormStatusFormularium("Formularium");
    setFormJenisProdukObat("Generik");
    setFormNomorRegistrasi("");
    setFormUnitDasar("");
    setFormRutePemberian([]);
    setSelectedKemasan("");
    setIsiPerKemasan("");
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (
    item: PharmacyProductItem,
    initialTab: "master" | "konversi" = "master",
  ) => {
    setEditingProduct(item);
    setDrawerTab(initialTab);
    setFormKelas(item.kelasFormulir);
    setFormKodeLokal(item.kodeLokal);
    setFormKodeKfa(item.kode);
    setFormNama(item.nama);
    setFormNamaGenerik(item.namaGenerik);
    setFormMerek(item.merek);
    setFormBahanAktif(item.bahanAktif);
    setFormKekuatan(item.kekuatan);
    setFormSatuanKekuatan(item.satuanKekuatan || "mg");
    setFormBentukSediaan(item.bentukSediaan);
    setFormGolonganObat(item.golonganObat || "Obat Bebas");
    setFormKategoriProduk(item.kategoriProduk);
    setFormProdusen(item.produsenId ? String(item.produsenId) : "");
    setFormStatusFormularium(item.statusFormularium || "Formularium");
    setFormJenisProdukObat(item.jenisProdukObat || "Generik");
    setFormNomorRegistrasi(item.nomorRegistrasi);
    setFormUnitDasar(item.unitDasarFarmasi);
    setFormRutePemberian(item.rutePemberian ?? []);
    setSelectedKemasan("");
    setIsiPerKemasan("");
    setIsDrawerOpen(true);
  };

  // ── Template, ekspor & impor CSV ──
  const handleTemplate = (kelompok: "obat" | "bmhp") => {
    unduhBlob(
      kelompok === "obat" ? "template-produk-obat.csv" : "template-produk-bmhp.csv",
      kelompok === "obat" ? templateProdukObat() : templateProdukBmhp(),
    );
  };

  /** Ekspor dibuat server, mengikuti pencarian & filter aktif + grup (Obat / BMHP & Alkes). */
  const handleEkspor = async (kelompok: "obat" | "bmhp") => {
    if (sibukCsv) return;
    setSibukCsv(true);
    setNotice({ type: "info", text: "Menyiapkan file ekspor…" });
    try {
      const blob = await eksporProduk({ q, kelas: kelasApi, status: statusApi, kelompok });
      unduhBlob(kelompok === "obat" ? "produk-obat.csv" : "produk-bmhp-alkes.csv", blob);
      setNotice({ type: "success", text: "File ekspor diunduh." });
    } catch (err) {
      setNotice({ type: "error", text: pesanError(err, "Gagal mengekspor data.") });
    } finally {
      setSibukCsv(false);
    }
  };

  const bukaImpor = (kelas: "Obat" | "BMHP") => {
    if (sibukCsv) return;
    setImporKelas(kelas);
    fileInputRef.current?.click();
  };

  const handleImpor = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || sibukCsv) return;

    const { rows, headerValid } = bacaCsv(await file.text(), KOLOM_PRODUK, ["kode_lokal", "nama_produk", "kode_kfa"]);
    if (!headerValid || rows.length === 0) {
      setNotice({
        type: "error",
        text: "File tidak dapat dibaca. Gunakan header sesuai template (kode_lokal, kode_kfa, nama_produk, …).",
      });
      return;
    }

    setSibukCsv(true);
    try {
      const hasil = await imporBertahap(
        rows,
        (batch) => imporProduk(imporKelas, batch),
        (n, total) => setNotice({ type: "info", text: `Mengimpor ${n} / ${total} baris…` }),
      );
      setNotice({
        type: hasil.gagal.length ? "error" : "success",
        text: `Impor selesai: ${ringkasImpor(hasil)}.`,
        detail: hasil.gagal.slice(0, 50).map((g) => `Baris ${g.baris}${g.kode ? ` (${g.kode})` : ""}: ${g.pesan}`),
      });
    } catch (err) {
      setNotice({ type: "error", text: `Impor berhenti: ${pesanError(err)}` });
    } finally {
      setSibukCsv(false);
      reload();
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNama.trim() || !formUnitDasar || saving) return;
    const kfa = formKodeKfa.trim();
    if (kfa && !KFA_PATTERN.test(kfa)) {
      setNotice({ type: "error", text: "Kode KFA produk harus 8 digit diawali 92 (virtual) atau 93 (aktual)." });
      return;
    }

    setSaving(true);
    try {
      const res = await simpanProduk(editingProduct ? Number(editingProduct.id) : null, {
        kelas: formKelas,
        kfaCode: kfa || null,
        kodeLokal: formKodeLokal.trim() || null,
        nama: formNama.trim(),
        namaGenerik: formNamaGenerik.trim() || formNama.trim(),
        merek: formMerek.trim() || null,
        bahanAktif: formBahanAktif.trim() || null,
        kekuatan: formKekuatan.trim() || "0",
        satuanKekuatan: formSatuanKekuatan,
        bentukSediaan: formBentukSediaan || "Tablet",
        golongan: formGolonganObat || null,
        kategori: formKategoriProduk || null,
        produsenId: formProdusen ? Number(formProdusen) : null,
        statusFormularium: formulariumKeApi(formStatusFormularium),
        jenisProduk: formJenisProdukObat,
        nomorRegistrasi: formNomorRegistrasi.trim() || null,
        satuanDasar: formUnitDasar,
        rute: formRutePemberian,
      });
      terapkan(res.data);
      setNotice({ type: "success", text: res.message });
      setIsDrawerOpen(false);
      reload();
    } catch (err) {
      setNotice({ type: "error", text: pesanError(err, "Gagal menyimpan produk.") });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (item: PharmacyProductItem) => {
    try {
      const res = await ubahStatusProduk(Number(item.id), item.status !== "Aktif");
      terapkan(res.data);
      setNotice({ type: "success", text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: pesanError(err, "Gagal mengubah status produk.") });
    }
  };

  const handleAddConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !selectedKemasan) return;
    const qty = Number(isiPerKemasan);
    if (!qty || qty <= 0) return;

    const option = SATUAN_KEMASAN_OPTIONS.find(
      (opt) => opt.value === selectedKemasan,
    );

    try {
      const res = await tambahKemasan(Number(editingProduct.id), {
        satuan: selectedKemasan,
        kode: option?.code ?? selectedKemasan.toUpperCase(),
        isi: qty,
      });
      terapkan(res.data);
      setSelectedKemasan("");
      setIsiPerKemasan("");
      setNotice({ type: "success", text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: pesanError(err, "Gagal menambah konversi kemasan.") });
    }
  };

  const handleToggleConversionStatus = async (conversionId: string) => {
    if (!editingProduct) return;
    const conv = editingProduct.konversiSatuan.find((c) => c.id === conversionId);
    if (!conv) return;
    try {
      const res = await ubahStatusKemasan(Number(editingProduct.id), Number(conversionId), conv.status !== "Aktif");
      terapkan(res.data);
      setNotice({ type: "success", text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: pesanError(err, "Gagal mengubah status kemasan.") });
    }
  };

  return (
    <div className="w-full h-full font-sans text-slate-700">
      {/* =====================================================================
          KARTU UTAMA: MASTER OBAT LOKAL / KATALOG PRODUK OBAT & ALKES
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Header Kartu */}
        <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
            Daftar Produk Obat &amp; Alkes
          </h2>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500 tabular-nums">
              {activeCount} aktif &middot; {totalCount} hasil
            </span>

            <button
              type="button"
              onClick={openCreateDrawer}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah</span>
            </button>
          </div>
        </div>

        {/* Deskripsi Sub-header + Aksi Import / Export (Obat & BMHP) */}
        <div className="px-5 py-3 border-b border-slate-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Katalog produk obat dan alkes yang digunakan di unit pelayanan dan
            inventori.
          </span>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Grup Aksi Master Obat */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50/60 p-1">
              <button
                type="button"
                onClick={() => handleTemplate("obat")}
                className={toolbarButtonClass}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                <span>Template Obat</span>
              </button>
              <button
                type="button"
                onClick={() => handleEkspor("obat")}
                disabled={sibukCsv}
                className={toolbarButtonClass}
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Ekspor</span>
              </button>
              <button
                type="button"
                onClick={() => bukaImpor("Obat")}
                disabled={sibukCsv}
                className={toolbarButtonClass}
              >
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>Impor</span>
              </button>
            </div>

            {/* Grup Aksi Master BMHP */}
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-50/60 p-1">
              <button
                type="button"
                onClick={() => handleTemplate("bmhp")}
                className={toolbarButtonClass}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                <span>Template BMHP</span>
              </button>
              <button
                type="button"
                onClick={() => handleEkspor("bmhp")}
                disabled={sibukCsv}
                className={toolbarButtonClass}
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Ekspor</span>
              </button>
              <button
                type="button"
                onClick={() => bukaImpor("BMHP")}
                disabled={sibukCsv}
                className={toolbarButtonClass}
              >
                <Upload className="w-3.5 h-3.5 text-slate-500" />
                <span>Impor</span>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
              onChange={handleImpor}
            />
          </div>
        </div>

        {/* Bar Pencarian & Filter Kelas / Status */}
        <div className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-[1fr_1.45fr] gap-4 items-end text-xs">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Cari produk"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari Nama, Kode, Generik, atau Merek..."
              className="w-full pl-9 pr-8 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
                aria-label="Hapus pencarian produk"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Dropdown Kelas */}
            <div>
              <label
                htmlFor="filter-produk-kelas"
                className="block text-[11px] font-bold text-[#0f3d56] mb-1.5"
              >
                Kelas
              </label>
              <div className="relative">
                <select
                  id="filter-produk-kelas"
                  value={classFilter}
                  onChange={(e) => {
                    setClassFilter(
                      e.target.value as "Semua" | ProductCategoryClass,
                    );
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="Semua">Semua kelas</option>
                  <option value="Obat">Obat</option>
                  <option value="BMHP">BMHP</option>
                  <option value="Alkes">Alkes</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Dropdown Status */}
            <div>
              <label
                htmlFor="filter-produk-status"
                className="block text-[11px] font-bold text-[#0f3d56] mb-1.5"
              >
                Status
              </label>
              <div className="relative">
                <select
                  id="filter-produk-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as "Semua" | ProductStatus);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="Semua">Semua status</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Diarsipkan">Diarsipkan</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>
        </div>

        {/* Tabel Data Master Produk */}
        <div className="overflow-x-auto border-t border-slate-200/80">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="pl-5 pr-3 py-3.5">IDENTITAS PRODUK</th>
                <th className="px-3 py-3.5">KELAS / SEDIAAN</th>
                <th className="px-3 py-3.5">BAHAN &amp; KEKUATAN</th>
                <th className="px-3 py-3.5">UNIT DASAR</th>
                <th className="px-3 py-3.5">STATUS</th>
                <th className="pl-3 pr-5 py-3.5 text-right">AKSI</th>
              </tr>
            </thead>

            <tbody aria-busy={refreshing} className={`divide-y divide-slate-200/70 text-xs${kelasMemuatUlang(refreshing)}`}>
              {loading || paginatedProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 px-5 text-center text-slate-400"
                  >
                    {loading
                      ? "Memuat data produk…"
                      : "Tidak ada produk obat atau alkes yang sesuai filter."}
                  </td>
                </tr>
              ) : (
                paginatedProducts.map((item) => {
                  const isBeingEdited =
                    isDrawerOpen && editingProductId === item.id;

                  return (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        isBeingEdited
                          ? "bg-[#edf7fc]"
                          : "bg-white hover:bg-slate-50/80"
                      }`}
                    >
                      {/* IDENTITAS PRODUK */}
                      <td className="pl-5 pr-3 py-4 align-middle">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-[#e6f6f9] border border-[#bfe6ee] text-[#008ba6] flex items-center justify-center shrink-0">
                            <Pill className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[#0f3d56] leading-snug">
                              {item.nama}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                              {item.kode || (
                                <span className="font-sans text-amber-600">Belum ada KFA</span>
                              )}
                              {item.kodeLokal && (
                                <span> &middot; {item.kodeLokal}</span>
                              )}
                              <span className="font-sans text-slate-400">
                                {" "}
                                &middot; {item.merek}
                              </span>
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* KELAS / SEDIAAN */}
                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#e6f6f9] border border-[#bfe6ee] text-[11px] font-semibold text-[#008ba6]">
                          {item.kelasFormulir}
                        </span>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {item.bentukSediaan}
                        </p>
                      </td>

                      {/* BAHAN & KEKUATAN */}
                      <td className="px-3 py-4 align-middle max-w-[240px]">
                        <p
                          className="font-semibold text-[#0f3d56] truncate"
                          title={item.bahanAktif}
                        >
                          {item.bahanAktif}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                          {item.kekuatan} {item.satuanKekuatan}
                        </p>
                      </td>

                      {/* UNIT DASAR */}
                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        <p className="font-semibold text-[#0f3d56]">
                          {item.unitDasarFarmasi}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {
                            item.konversiSatuan.filter(
                              (c) => c.status === "Aktif",
                            ).length
                          }{" "}
                          kemasan aktif
                        </p>
                      </td>

                      {/* STATUS */}
                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>

                      {/* AKSI */}
                      <td className="pl-3 pr-5 py-4 align-middle text-right whitespace-nowrap">
                        <RowActionMenu
                          label={item.nama}
                          actions={[
                            {
                              label: "Edit",
                              icon: Pencil,
                              onSelect: () => openEditDrawer(item, "master"),
                            },
                            {
                              label: "Konversi Satuan",
                              icon: Layers,
                              onSelect: () => openEditDrawer(item, "konversi"),
                            },
                            {
                              label:
                                item.status === "Aktif" ? "Arsipkan" : "Aktifkan",
                              icon:
                                item.status === "Aktif" ? Archive : ArchiveRestore,
                              onSelect: () => handleToggleArchive(item),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <TablePagination
          id="produk-obat"
          page={safePage}
          pageSize={pageSize}
          totalItems={totalCount}
          itemLabel="produk"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </section>

      {/* =====================================================================
          MODAL TENGAH: DAFTARKAN PRODUK & EDIT IDENTITAS PRODUK
          (Pola modal sama dengan Master Data Pasien)
         ===================================================================== */}
      <Modal
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        eyebrow={editingProduct ? "Edit identitas produk" : "Daftarkan produk"}
        title={editingProduct ? "Edit Produk" : "Tambah Produk"}
        description="Data induk bersama untuk proyeksi klinis dan inventori."
        widthClassName="max-w-2xl"
      >
              {/* Tab Navigasi Drawer saat Mode Edit (MASTER PRODUK | KONVERSI SATUAN) */}
              {editingProduct && (
                <div
                  role="tablist"
                  aria-label="Bagian data produk"
                  className="px-5 border-b border-slate-200/80 flex items-center gap-6 bg-white shrink-0"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === "master"}
                    onClick={() => setDrawerTab("master")}
                    className={`py-2.5 text-[11px] font-extrabold tracking-wide uppercase border-b-2 transition-colors cursor-pointer ${
                      drawerTab === "master"
                        ? "border-[#009bb8] text-[#008ba6]"
                        : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    MASTER PRODUK
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={drawerTab === "konversi"}
                    onClick={() => setDrawerTab("konversi")}
                    className={`py-2.5 text-[11px] font-extrabold tracking-wide uppercase border-b-2 transition-colors cursor-pointer ${
                      drawerTab === "konversi"
                        ? "border-[#009bb8] text-[#008ba6]"
                        : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                  >
                    KONVERSI SATUAN
                  </button>
                </div>
              )}

              {/* ===============================================================
                TAB 1: FORM REGISTER / EDIT IDENTITAS PRODUK
               =============================================================== */}
              {(!editingProduct || drawerTab === "master") && (
                <form
                  onSubmit={handleSaveForm}
                  className="flex-1 flex flex-col min-h-0"
                >
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                    {/* SECTION: IDENTITAS UTAMA */}
                    <div className="space-y-3">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                        IDENTITAS UTAMA
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="produk-field-1" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Kelas Produk{" "}
                            <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <select id="produk-field-1"
                              value={formKelas}
                              onChange={(e) =>
                                setFormKelas(
                                  e.target.value as ProductCategoryClass,
                                )
                              }
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              <option value="Obat">Obat</option>
                              <option value="BMHP">BMHP</option>
                              <option value="Alkes">Alkes</option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="produk-field-2" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Kode Lokal{" "}
                            <span className="text-slate-400 font-normal">
                              &bull; Opsional
                            </span>
                          </label>
                          <input id="produk-field-2"
                            type="text"
                            value={formKodeLokal}
                            onChange={(e) => setFormKodeLokal(e.target.value)}
                            placeholder="Masukkan Kode Lokal"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8]"
                          />
                          {editingProduct && (
                            <p className="text-[10px] text-slate-400 mt-1">
                              Internal code dibuat oleh server saat identitas
                              tersimpan.
                            </p>
                          )}
                        </div>
                      </div>

                      <div>
                        <label htmlFor="produk-field-kfa" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                          Kode KFA{" "}
                          <span className="text-slate-400 font-normal">
                            &bull; Opsional
                          </span>
                        </label>
                        <input id="produk-field-kfa"
                          type="text"
                          inputMode="numeric"
                          maxLength={8}
                          value={formKodeKfa}
                          onChange={(e) => setFormKodeKfa(e.target.value.replace(/\D/g, ""))}
                          placeholder="Contoh: 93000123"
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8]"
                        />
                        <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                          Kode produk KFA SATUSEHAT (8 digit, diawali 92/93). Wajib untuk kelas Obat agar siap dikirim ke SATUSEHAT.
                          {editingProduct?.satusehat && editingProduct.satusehat.status !== "tidak_berlaku" && (
                            <span className={editingProduct.satusehat.status === "siap" ? "text-emerald-600" : "text-amber-600"}>
                              {" "}
                              {editingProduct.satusehat.status === "siap"
                                ? "Status: siap SATUSEHAT."
                                : `Perlu dilengkapi: ${[...editingProduct.satusehat.kendala, ...editingProduct.satusehat.saran].join(" ")}`}
                            </span>
                          )}
                        </p>
                      </div>

                      <div>
                        <label htmlFor="produk-field-3" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                          Nama Produk <span className="text-rose-500">*</span>
                        </label>
                        <input id="produk-field-3"
                          type="text"
                          required
                          value={formNama}
                          onChange={(e) => setFormNama(e.target.value)}
                          placeholder="Masukkan Nama Produk"
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="produk-field-4" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Nama Generik{" "}
                            <span className="text-rose-500">*</span>
                          </label>
                          <input id="produk-field-4"
                            type="text"
                            required
                            value={formNamaGenerik}
                            onChange={(e) => setFormNamaGenerik(e.target.value)}
                            placeholder="Masukkan Nama Generik"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8]"
                          />
                        </div>

                        <div>
                          <label htmlFor="produk-field-5" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Nama Merek{" "}
                            <span className="text-slate-400 font-normal">
                              &bull; Opsional
                            </span>
                          </label>
                          <input id="produk-field-5"
                            type="text"
                            value={formMerek}
                            onChange={(e) => setFormMerek(e.target.value)}
                            placeholder="Masukkan Nama Merek"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* SECTION: DETAIL KLINIS & KLASIFIKASI */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                        DETAIL KLINIS &amp; KLASIFIKASI
                      </p>

                      <div>
                        <label htmlFor="produk-field-6" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                          Bahan Aktif
                        </label>
                        <input id="produk-field-6"
                          type="text"
                          value={formBahanAktif}
                          onChange={(e) => setFormBahanAktif(e.target.value)}
                          placeholder="Masukkan zat aktif utama..."
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                        <div>
                          <label htmlFor="produk-field-7" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Kekuatan <span className="text-rose-500">*</span>
                          </label>
                          <input id="produk-field-7"
                            type="text"
                            required
                            value={formKekuatan}
                            onChange={(e) => setFormKekuatan(e.target.value)}
                            placeholder="500"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-[#0f3d56] tabular-nums focus:outline-none focus:border-[#009bb8]"
                          />
                          <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                            Nilai kekuatan atau konsentrasi kandungan produk
                            obat.
                          </p>
                        </div>

                        <div>
                          <label htmlFor="produk-field-8" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Satuan Kekuatan{" "}
                            <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <select id="produk-field-8"
                              value={formSatuanKekuatan}
                              onChange={(e) =>
                                setFormSatuanKekuatan(e.target.value)
                              }
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              {SATUAN_KEKUATAN_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                            Satuan untuk menyatakan kekuatan atau konsentrasi
                            obat, misalnya mg, mcg, atau mg/ml. Tidak digunakan
                            sebagai satuan stok secara otomatis.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                        <div>
                          <label htmlFor="produk-field-9" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Bentuk Sediaan{" "}
                            <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <select id="produk-field-9"
                              required
                              value={formBentukSediaan}
                              onChange={(e) =>
                                setFormBentukSediaan(e.target.value)
                              }
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              <option value="">Pilih Bentuk Sediaan</option>
                              {bentukSediaanOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                            Bentuk fisik produk obat, misalnya tablet, kapsul,
                            sirup, tetes mata, atau injeksi.
                          </p>
                        </div>

                        <div>
                          <label htmlFor="produk-field-10" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Golongan Obat
                          </label>
                          <div className="relative">
                            <select id="produk-field-10"
                              value={formGolonganObat}
                              onChange={(e) =>
                                setFormGolonganObat(e.target.value)
                              }
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              {golonganObatOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="produk-field-11" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Kategori Produk
                          </label>
                          <div className="relative">
                            <select id="produk-field-11"
                              value={formKategoriProduk}
                              onChange={(e) =>
                                setFormKategoriProduk(e.target.value)
                              }
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              <option value="">Pilih Kategori Produk</option>
                              {kategoriProdukOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="produk-field-12" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Produsen
                          </label>
                          <div className="relative">
                            <select id="produk-field-12"
                              value={formProdusen}
                              onChange={(e) => setFormProdusen(e.target.value)}
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              {produsenOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="produk-field-13" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Status Formularium
                          </label>
                          <div className="relative">
                            <select id="produk-field-13"
                              value={formStatusFormularium}
                              onChange={(e) =>
                                setFormStatusFormularium(
                                  e.target.value as FormulariumStatus,
                                )
                              }
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              <option value="Formularium">Formularium</option>
                              <option value="Non-Formularium">
                                Non-Formularium
                              </option>
                              <option value="Perlu Persetujuan">
                                Perlu Persetujuan
                              </option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="produk-field-14" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Jenis Produk Obat
                          </label>
                          <div className="relative">
                            <select id="produk-field-14"
                              value={formJenisProdukObat}
                              onChange={(e) =>
                                setFormJenisProdukObat(
                                  e.target.value as DrugProductType,
                                )
                              }
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              <option value="Generik">Generik</option>
                              <option value="Merek">Merek</option>
                              <option value="Racikan">Racikan</option>
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="produk-field-15" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                          Nomor Registrasi
                        </label>
                        <input id="produk-field-15"
                          type="text"
                          value={formNomorRegistrasi}
                          onChange={(e) =>
                            setFormNomorRegistrasi(e.target.value)
                          }
                          placeholder="Nomor registrasi NIE / BPOM"
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8]"
                        />
                      </div>

                      {/* Rute Pemberian */}
                      <fieldset className="pt-3 border-t border-dashed border-slate-200">
                        <legend className="sr-only">Rute pemberian</legend>
                        <p className="text-[11px] font-bold text-[#0f3d56] mb-2">
                          Rute pemberian
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {RUTE_PEMBERIAN_OPTIONS.map((rute) => {
                            const checked = formRutePemberian.includes(rute);
                            return (
                              <label
                                key={rute}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold cursor-pointer select-none transition-colors ${
                                  checked
                                    ? "border-[#009bb8] bg-[#e6f6f9] text-[#008ba6]"
                                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) =>
                                    setFormRutePemberian((prev) =>
                                      e.target.checked
                                        ? [...prev, rute]
                                        : prev.filter((r) => r !== rute),
                                    )
                                  }
                                  className="w-3.5 h-3.5 rounded border-slate-300 accent-[#009bb8]"
                                />
                                <span>{rute}</span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    </div>

                    {/* SECTION: IDENTITAS INVENTORI */}
                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                        IDENTITAS INVENTORI
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="produk-satuan-dasar-stok"
                            className="block text-[11px] font-bold text-[#0f3d56] mb-1"
                          >
                            Satuan Dasar Stok{" "}
                            <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <select
                              id="produk-satuan-dasar-stok"
                              required
                              value={formUnitDasar}
                              onChange={(e) => setFormUnitDasar(e.target.value)}
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              <option value="">Pilih Satuan Dasar Stok</option>
                              {satuanDasarOptions.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                              {formUnitDasar &&
                                !satuanDasarOptions.some(
                                  (opt) => opt.value === formUnitDasar,
                                ) && (
                                  <option value={formUnitDasar}>
                                    {formUnitDasar}
                                  </option>
                                )}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                            Satuan utama yang digunakan sistem untuk menghitung
                            saldo persediaan dan seluruh pergerakan stok produk.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Drawer Form */}
                  <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsDrawerOpen(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Batal</span>
                    </button>

                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-bold shadow-[0_1px_2px_rgba(15,23,42,0.06)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {saving ? "Menyimpan…" : editingProduct ? "Simpan Perubahan" : "Simpan"}
                      </span>
                    </button>
                  </div>
                </form>
              )}

              {/* ===============================================================
                TAB 2: KONVERSI SATUAN (SESUAI CAPTURE 3)
               =============================================================== */}
              {editingProduct && drawerTab === "konversi" && (
                <div className="flex-1 flex flex-col min-h-0">
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                    {/* Info Banner Kemasan */}
                    <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 flex items-start gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-[#e6f6f9] border border-[#bfe6ee] text-[#008ba6] flex items-center justify-center shrink-0 mt-0.5">
                        <Package className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-[#0f3d56]">
                          Kemasan {editingProduct.nama}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                          Atur isi kemasan terhadap satuan dasar stok{" "}
                          <span className="font-bold text-[#0f3d56]">
                            {editingProduct.unitDasarFarmasi}
                          </span>
                          .
                        </p>
                      </div>
                    </div>

                    {/* Form Tambah Konversi Kemasan */}
                    <form
                      onSubmit={handleAddConversion}
                      className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="produk-field-16" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Satuan Kemasan
                          </label>
                          <div className="relative">
                            <select id="produk-field-16"
                              required
                              value={selectedKemasan}
                              onChange={(e) =>
                                setSelectedKemasan(e.target.value)
                              }
                              className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                            >
                              <option value="">Pilih Satuan Kemasan</option>
                              {SATUAN_KEMASAN_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.value}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="produk-field-17" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                            Isi per Kemasan ({editingProduct.unitDasarFarmasi}){" "}
                            <span className="text-rose-500">*</span>
                          </label>
                          <input id="produk-field-17"
                            type="number"
                            min={1}
                            required
                            value={isiPerKemasan}
                            onChange={(e) => setIsiPerKemasan(e.target.value)}
                            placeholder="Contoh: 50"
                            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-[#0f3d56] tabular-nums focus:outline-none focus:border-[#009bb8]"
                          />
                        </div>
                      </div>

                      <div className="pt-1 flex items-center justify-between gap-3">
                        <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                          1 kemasan ={" "}
                          {isiPerKemasan && Number(isiPerKemasan) > 0
                            ? isiPerKemasan
                            : "-"}{" "}
                          {editingProduct.unitDasarFarmasi}
                        </span>

                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white text-[11px] font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Tambah Kemasan</span>
                        </button>
                      </div>
                    </form>

                    {/* Daftar Konversi yang Tersimpan */}
                    <div className="space-y-2">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Konversi yang Tersimpan
                      </p>

                      <div className="rounded-xl border border-slate-200/90 overflow-hidden">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                            <tr>
                              <th className="px-3 py-2.5">KEMASAN</th>
                              <th className="px-3 py-2.5">
                                SETARA SATUAN DASAR
                              </th>
                              <th className="px-3 py-2.5">STATUS</th>
                              <th className="px-3 py-2.5 text-right">AKSI</th>
                            </tr>
                          </thead>

                          <tbody className="divide-y divide-slate-200/75">
                            {editingProduct.konversiSatuan.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={4}
                                  className="py-6 px-3 text-center text-[11px] text-slate-400"
                                >
                                  Belum ada konversi kemasan yang tersimpan.
                                </td>
                              </tr>
                            ) : (
                              editingProduct.konversiSatuan.map((conv) => (
                                <tr key={conv.id} className="bg-white">
                                  <td className="px-3 py-2.5 align-middle">
                                    <p className="font-bold text-[#0f3d56]">
                                      {conv.satuanKemasan}
                                    </p>
                                    <p className="text-[10px] font-mono text-slate-400">
                                      {conv.kodeKemasan}
                                    </p>
                                  </td>
                                  <td className="px-3 py-2.5 align-middle font-bold text-[#0f3d56] tabular-nums">
                                    1 {conv.satuanKemasan} ={" "}
                                    {conv.isiPerKemasan}{" "}
                                    {editingProduct.unitDasarFarmasi}
                                  </td>
                                  <td className="px-3 py-2.5 align-middle">
                                    {conv.status === "Aktif" ? (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10px] font-bold text-emerald-700">
                                        Aktif
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200/80 text-[10px] font-bold text-slate-500">
                                        Diarsipkan
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5 align-middle text-right">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleConversionStatus(conv.id)
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0f3d56] cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3 text-slate-500" />
                                      <span>
                                        {conv.status === "Aktif"
                                          ? "Arsipkan"
                                          : "Pulihkan"}
                                      </span>
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Catatan Informasi Konversi */}
                    <div className="rounded-xl border border-[#bfe6ee] bg-[#f2fafc] px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
                      <Info className="w-3.5 h-3.5 text-[#008ba6] shrink-0 mt-0.5" />
                      <p>
                        Perubahan konversi berlaku untuk transaksi baru. Riwayat
                        pembelian dan penerimaan yang sudah tersimpan tidak
                        diubah.
                      </p>
                    </div>
                  </div>

                  {/* Footer Tab Konversi */}
                  <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex justify-end">
                    <button
                      type="button"
                      onClick={() => setIsDrawerOpen(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Tutup</span>
                    </button>
                  </div>
                </div>
              )}
      </Modal>
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
