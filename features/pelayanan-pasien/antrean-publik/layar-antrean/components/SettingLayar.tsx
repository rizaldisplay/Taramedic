'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { QUEUE_DISPLAY_PATH } from './Header';
import {
  CalendarDays,
  Check,
  EyeOff,
  PlaySquare,
  ChevronDown,
  Clipboard,
  ClipboardCheck,
  Info,
  Loader2,
  Maximize2,
  RotateCcw,
  Volume2,
} from 'lucide-react';

export type DisplayMode = 'tv' | 'preview';

/** Isi panel kanan layar TV. Harus sama dengan QueueDisplayConfigService::PANELS. */
export type ContentPanel = 'doctor_schedule' | 'youtube' | 'none';

export interface UnitOption {
  value: string;
  label: string;
}

export interface QueueDisplayConfig {
  unitId: string;
  displayMode: DisplayMode;
  autoFullScreen: boolean;
  showAudioReminder: boolean;
  contentPanel: ContentPanel;
  /** URL embed playlist YouTube (dinormalisasi server). */
  youtubeUrl: string | null;
  videoMuted: boolean;
  /** Volume video 0–100. */
  videoVolume: number;
  /** Volume video saat panggilan antrean disuarakan, 0–100 (≤ videoVolume). */
  videoDuckVolume: number;
}

// Daftar unit sebenarnya diambil dari server (GET /queue-display/units).
export const DEFAULT_UNITS: UnitOption[] = [{ value: 'all', label: 'Semua Unit' }];

// Harus sama dengan QueueDisplayConfigService::DEFAULTS di backend.
export const DEFAULT_CONFIG: QueueDisplayConfig = {
  unitId: 'all',
  displayMode: 'tv',
  autoFullScreen: false,
  showAudioReminder: true,
  contentPanel: 'doctor_schedule',
  youtubeUrl: null,
  videoMuted: false,
  videoVolume: 25,
  videoDuckVolume: 4,
};

const PANEL_OPTIONS: { value: ContentPanel; label: string; desc: string; icon: React.ElementType }[] = [
  { value: 'doctor_schedule', label: 'Jadwal Dokter', desc: 'Jadwal praktik hari ini dari SDMK', icon: CalendarDays },
  { value: 'youtube', label: 'Playlist YouTube', desc: 'Video edukasi/promosi diputar berulang', icon: PlaySquare },
  { value: 'none', label: 'Tanpa Panel', desc: 'Kartu antrean lebih lebar', icon: EyeOff },
];

/** Cek ringan di sisi klien; validasi sebenarnya di server. */
const looksLikePlaylist = (url: string) => /^https?:\/\/([a-z]+\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\/.*[?&]list=[A-Za-z0-9_-]{10,}/i.test(url.trim());

export default function KonfigurasiTampilanAntrean({
  units = DEFAULT_UNITS,
  initialConfig = DEFAULT_CONFIG,
  baseDisplayUrl,
  onSaveConfig,
  onLoadConfig,
  onResetTodayQueue,
  onOpenFullScreen,
}: {
  units?: UnitOption[];
  initialConfig?: QueueDisplayConfig;
  baseDisplayUrl?: string;
  onSaveConfig?: (config: QueueDisplayConfig) => Promise<void> | void;
  /** Dipanggil saat unit diganti agar form memuat konfigurasi tersimpan unit tsb. */
  onLoadConfig?: (unitId: string) => Promise<QueueDisplayConfig>;
  onResetTodayQueue?: (unitId: string) => Promise<void> | void;
  onOpenFullScreen?: (url: string, config: QueueDisplayConfig) => void;
}) {
  // Default: halaman layar TV di domain aplikasi ini (bukan URL yang ditulis mati).
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  );
  const resolvedBaseUrl = baseDisplayUrl ?? `${origin}${QUEUE_DISPLAY_PATH}`;
  // Backend belum punya API konfigurasi layar; tombol terkait dinonaktifkan
  // sampai handler disediakan, agar tidak menampilkan "tersimpan" palsu.
  const canSave = Boolean(onSaveConfig);
  const canReset = Boolean(onResetTodayQueue);

  // Lengkapi kolom yang mungkin belum ada (mis. respons server versi lama).
  const [config, setConfig] = useState<QueueDisplayConfig>(() => ({ ...DEFAULT_CONFIG, ...initialConfig }));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [isLoadingUnit, setIsLoadingUnit] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const youtubeInvalid =
    config.contentPanel === 'youtube' && !looksLikePlaylist(config.youtubeUrl ?? '');

  const selectedUnitLabel = useMemo(() => {
    return (
      units.find((u) => u.value === config.unitId)?.label ?? 'Semua Unit'
    );
  }, [units, config.unitId]);

  const displayUrl = useMemo(() => {
    if (config.unitId === 'all') return resolvedBaseUrl;
    const separator = resolvedBaseUrl.includes('?') ? '&' : '?';
    return `${resolvedBaseUrl}${separator}unit=${encodeURIComponent(config.unitId)}`;
  }, [resolvedBaseUrl, config.unitId]);

  const updateConfig = <K extends keyof QueueDisplayConfig>(
    key: K,
    value: QueueDisplayConfig[K],
  ) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setHasUnsavedChanges(true);
    setFeedback(null);
  };

  const handleUnitChange = async (unitId: string) => {
    if (!onLoadConfig) {
      updateConfig('unitId', unitId);
      return;
    }
    if (hasUnsavedChanges && !window.confirm('Perubahan unit ini belum disimpan. Tetap pindah unit?')) {
      return;
    }
    setConfig((prev) => ({ ...prev, unitId }));
    setFeedback(null);
    try {
      setIsLoadingUnit(true);
      setConfig(await onLoadConfig(unitId));
      setHasUnsavedChanges(false);
    } catch {
      setFeedback({ type: 'error', text: 'Gagal memuat konfigurasi unit ini.' });
    } finally {
      setIsLoadingUnit(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveConfig) return;
    try {
      setIsSaving(true);
      setFeedback(null);
      await onSaveConfig(config);
      setHasUnsavedChanges(false);
      setFeedback({ type: 'success', text: 'Konfigurasi tersimpan.' });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Gagal menyimpan konfigurasi.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetQueue = async () => {
    if (!onResetTodayQueue) return;
    try {
      setIsResetting(true);
      await onResetTodayQueue(config.unitId);
    } finally {
      setIsResetting(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(displayUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = displayUrl;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="w-full h-full font-sans text-slate-700">
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_350px] gap-4 items-start">
        {/* KOLOM KIRI: KONFIGURASI TAMPILAN */}
        <section className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-base sm:text-lg font-bold text-[#0f3d56] mb-5">
            Konfigurasi Tampilan
          </h2>

          <form onSubmit={handleSave}>
            {/* Pilih Unit Layanan */}
            <div className="mb-5">
              <label
                htmlFor="pilih-unit-layanan"
                className="block text-xs font-bold text-slate-600 mb-2"
              >
                Pilih Unit Layanan
              </label>
              <div className="relative max-w-[440px]">
                <select
                  id="pilih-unit-layanan"
                  value={config.unitId}
                  onChange={(e) => handleUnitChange(e.target.value)}
                  disabled={isLoadingUnit}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-10 py-2.5 text-xs sm:text-sm text-slate-700 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15 transition-all cursor-pointer"
                >
                  {units.map((unit) => (
                    <option key={unit.value} value={unit.value}>
                      {unit.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Mode Tampilan */}
            <div className="mb-5">
              <span className="block text-xs font-bold text-slate-600 mb-2.5">
                Mode Tampilan
              </span>
              <div className="space-y-2.5">
                <label className="flex items-center gap-2.5 text-xs sm:text-[13px] text-slate-700 cursor-pointer select-none">
                  <input
                    type="radio"
                    name="displayMode"
                    value="tv"
                    checked={config.displayMode === 'tv'}
                    onChange={() => updateConfig('displayMode', 'tv')}
                    className="w-4 h-4 accent-[#009bb8] cursor-pointer"
                  />
                  <span>Mode TV (tanpa Kontrol Pratinjau)</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs sm:text-[13px] text-slate-700 cursor-pointer select-none">
                  <input
                    type="radio"
                    name="displayMode"
                    value="preview"
                    checked={config.displayMode === 'preview'}
                    onChange={() => updateConfig('displayMode', 'preview')}
                    className="w-4 h-4 accent-[#009bb8] cursor-pointer"
                  />
                  <span>Mode Pratinjau (dengan Kontrol Petugas)</span>
                </label>
              </div>
            </div>

            {/* Opsi Perilaku Layar */}
            <div className="space-y-2.5 mb-6">
              <label className="flex items-center gap-2.5 text-xs sm:text-[13px] text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.autoFullScreen}
                  onChange={(e) =>
                    updateConfig('autoFullScreen', e.target.checked)
                  }
                  className="w-4 h-4 rounded border-slate-300 accent-[#009bb8] cursor-pointer"
                />
                <span>Aktifkan Full Screen saat layar dibuka</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs sm:text-[13px] text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.showAudioReminder}
                  onChange={(e) =>
                    updateConfig('showAudioReminder', e.target.checked)
                  }
                  className="w-4 h-4 rounded border-slate-300 accent-[#009bb8] cursor-pointer"
                />
                <span>Tampilkan pengingat aktivasi suara panggilan</span>
              </label>


            </div>

            {/* Panel Kanan Layar */}
            <fieldset className="mb-6">
              <legend className="block text-xs font-bold text-slate-600 mb-2.5">
                Panel Kanan Layar
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PANEL_OPTIONS.map(({ value, label, desc, icon: Icon }) => {
                  const active = config.contentPanel === value;
                  return (
                    <label
                      key={value}
                      className={`flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer select-none transition-colors ${
                        active
                          ? 'border-[#009bb8] bg-[#f0f9fb] ring-2 ring-[#009bb8]/15'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="contentPanel"
                        value={value}
                        checked={active}
                        onChange={() => updateConfig('contentPanel', value)}
                        className="sr-only"
                      />
                      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${active ? 'text-[#008ba6]' : 'text-slate-400'}`} />
                      <span>
                        <span className={`block text-xs font-semibold ${active ? 'text-[#0f3d56]' : 'text-slate-700'}`}>{label}</span>
                        <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">{desc}</span>
                      </span>
                    </label>
                  );
                })}
              </div>

              {config.contentPanel === 'youtube' && (
                <div className="mt-4 space-y-4 rounded-lg border border-slate-200 p-4">
                  <div>
                    <label htmlFor="youtube-url" className="block text-xs font-bold text-slate-600 mb-1.5">
                      URL Playlist YouTube
                    </label>
                    <input
                      id="youtube-url"
                      type="url"
                      inputMode="url"
                      maxLength={500}
                      value={config.youtubeUrl ?? ''}
                      onChange={(e) => updateConfig('youtubeUrl', e.target.value || null)}
                      placeholder="https://www.youtube.com/playlist?list=PLxxxxxxxx"
                      aria-invalid={youtubeInvalid}
                      aria-describedby="youtube-url-help"
                      className={`w-full bg-white border rounded-lg px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 focus:outline-none focus:ring-2 transition-all ${
                        youtubeInvalid
                          ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/15'
                          : 'border-slate-200 focus:border-[#009bb8] focus:ring-[#009bb8]/15'
                      }`}
                    />
                    <p id="youtube-url-help" className={`mt-1.5 text-[11px] leading-relaxed ${youtubeInvalid ? 'text-rose-600' : 'text-slate-500'}`}>
                      {youtubeInvalid
                        ? 'URL harus tautan playlist YouTube yang mengandung parameter list=.'
                        : 'Tempel tautan playlist (Bagikan → Salin link) atau URL embed videoseries. Pastikan playlist Publik/Tidak publik dan videonya boleh disematkan.'}
                    </p>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs sm:text-[13px] text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.videoMuted}
                      onChange={(e) => updateConfig('videoMuted', e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 accent-[#009bb8] cursor-pointer"
                    />
                    <span>Bisukan video (hanya gambar)</span>
                  </label>

                  {!config.videoMuted && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <VolumeSlider
                        id="video-volume"
                        label="Volume video"
                        value={config.videoVolume}
                        onChange={(v) => {
                          updateConfig('videoVolume', v);
                          if (config.videoDuckVolume > v) updateConfig('videoDuckVolume', v);
                        }}
                      />
                      <VolumeSlider
                        id="video-duck-volume"
                        label="Volume saat panggilan"
                        hint="Video dikecilkan selama nomor antrean disuarakan."
                        value={config.videoDuckVolume}
                        max={config.videoVolume}
                        onChange={(v) => updateConfig('videoDuckVolume', v)}
                      />
                    </div>
                  )}
                </div>
              )}
            </fieldset>

            {/* Tombol Simpan & Status Perubahan */}
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <button
                type="submit"
                disabled={isSaving || isLoadingUnit || !canSave || youtubeInvalid}
                title={canSave ? undefined : 'Penyimpanan ke server belum tersedia'}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Simpan Konfigurasi</span>
              </button>

              {!canSave ? (
                <span className="text-xs text-amber-700">
                  Penyimpanan ke server belum tersedia.
                </span>
              ) : isLoadingUnit ? (
                <span className="text-xs text-slate-500">Memuat konfigurasi unit…</span>
              ) : feedback ? (
                <span
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`text-xs ${feedback.type === 'error' ? 'text-rose-600' : 'text-emerald-600'}`}
                >
                  {feedback.text}
                </span>
              ) : hasUnsavedChanges ? (
                <span className="text-xs text-slate-500">
                  Perubahan belum disimpan.
                </span>
              ) : null}
            </div>
          </form>

          {/* Info Callout Box */}
          <div className="rounded-lg bg-[#f0f9fb] border border-cyan-200/70 p-3.5 mb-5">
            <Info className="w-3.5 h-3.5 text-[#008ba6] mb-1.5" />
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Pengaturan disimpan di server per unit dan digunakan perangkat
              yang sudah diaktivasi. Browser tetap meminta interaksi petugas
              untuk mengaktifkan Full Screen atau suara.
            </p>
          </div>

          {/* Tombol Reset Antrean Hari Ini */}
          <div>
            <button
              type="button"
              onClick={handleResetQueue}
              disabled={isResetting || !canReset}
              title={canReset ? undefined : 'Reset antrean belum tersedia'}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#fffafa] hover:bg-rose-50 active:bg-rose-100/70 disabled:opacity-60 disabled:cursor-not-allowed border border-rose-200/90 text-rose-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {isResetting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-700" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5 text-rose-700" />
              )}
              <span>Reset antrean hari ini</span>
            </button>
          </div>
        </section>

        {/* KOLOM KANAN: PRATINJAU & TAUTAN MONITOR */}
        <aside className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h2 className="text-base sm:text-lg font-bold text-[#0f3d56] mb-4">
            Pratinjau &amp; Tautan Monitor
          </h2>

          {/* Box Unit yang Dipilih */}
          <div className="rounded-lg bg-[#f8fafc] border border-slate-200/80 p-3.5 mb-4">
            <p className="text-xs font-semibold text-slate-500">
              Unit yang Dipilih
            </p>
            <p className="text-sm font-bold text-[#008ba6] mt-1">
              {selectedUnitLabel}
            </p>
          </div>

          {/* Mini Live Preview Monitor */}
          <div className="rounded-xl border border-slate-200/90 bg-[#f8fafc] p-2.5 mb-4 max-h-[275px] overflow-y-auto relative">
            {/* Bar Kontrol Pratinjau Mengambang */}
            <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-2.5 flex items-center justify-between gap-2 relative z-10">
              <span className="text-xs font-bold text-slate-800 leading-snug pl-1">
                {config.displayMode === 'preview'
                  ? 'Pratinjau (dengan kontrol)'
                  : 'Pratinjau (mode TV)'}
              </span>
              <button
                type="button"
                onClick={() =>
                  onOpenFullScreen
                    ? onOpenFullScreen(displayUrl, config)
                    : window.open(displayUrl, '_blank', 'noopener,noreferrer')
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white text-xs font-semibold rounded-lg shrink-0 transition-colors cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Aktifkan Full Screen</span>
              </button>
            </div>

            {/* Sub-header Simulasi Layar TV */}
            <div className="flex items-center justify-between px-2 pt-2.5 pb-2 text-[9px] text-slate-400 select-none">
              <span className="font-bold tracking-wider uppercase text-slate-400">
                TARAMEDIC · {selectedUnitLabel}
              </span>
              <span>
                {new Date().toLocaleDateString('id-ID', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>

            {/* Kartu Gradient Cyan "Sedang Dipanggil" */}
            <div className="rounded-2xl bg-gradient-to-br from-[#00b4cc] via-[#009bb8] to-[#00748f] p-6 text-white flex flex-col items-center justify-center min-h-[155px] relative overflow-hidden">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wide">
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>Sedang Dipanggil</span>
                <span className="w-7 h-[1.5px] bg-white/75 inline-block ml-1" />
              </div>

              {/* Placeholder Nomor Antrean */}
              <div className="w-16 h-3 bg-white rounded-[2px] mt-7 shadow-xs" />

              {/* Indikator Tambahan Sesuai Opsi Checkbox */}
              {(config.contentPanel !== 'none' || config.showAudioReminder) && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
                  {config.contentPanel !== 'none' && (
                    <span className="px-2 py-0.5 rounded-full bg-white/15 text-[9px] font-medium text-white/95">
                      {config.contentPanel === 'youtube' ? 'Playlist YouTube' : 'Jadwal Dokter'}
                    </span>
                  )}
                  {config.showAudioReminder && (
                    <span className="px-2 py-0.5 rounded-full bg-white/15 text-[9px] font-medium text-white/95">
                      Pengingat Suara
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Box URL Tautan Monitor */}
          <div className="rounded-lg bg-[#f8fafc] border border-slate-200/80 p-3 mb-3">
            <p className="text-xs text-slate-600 break-all leading-relaxed">
              {displayUrl}
            </p>
          </div>

          {/* Tombol Salin Tautan Layar */}
          <button
            type="button"
            onClick={handleCopyUrl}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white hover:bg-[#f0f9fb] active:bg-cyan-50/70 border border-slate-200 hover:border-[#009bb8]/40 rounded-lg text-xs font-bold text-slate-700 hover:text-[#008ba6] transition-colors cursor-pointer mb-3.5"
          >
            {copied ? (
              <>
                <ClipboardCheck className="w-4 h-4 text-[#008ba6]" />
                <span className="text-[#008ba6]">Tautan Tersalin</span>
              </>
            ) : (
              <>
                <Clipboard className="w-4 h-4 text-slate-500" />
                <span>Salin Tautan Layar</span>
              </>
            )}
          </button>

          {/* Keterangan Bawah */}
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Tautan membuka layar aktivasi perangkat. Setelah dipasang, layar
            mengambil unit dan konfigurasi tersimpan dari server.
          </p>
        </aside>
      </div>
    </div>
  );
}

function VolumeSlider({
  id,
  label,
  hint,
  value,
  max = 100,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: number;
  max?: number;
  onChange: (value: number) => void;
}) {
  const safeMax = Number.isFinite(max) ? max : 100;
  const safeValue = Number.isFinite(value) ? Math.min(value, safeMax) : 0;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label htmlFor={id} className="text-xs font-bold text-slate-600">
          {label}
        </label>
        <span className="text-xs font-semibold text-[#008ba6] tabular-nums">{safeValue}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={safeMax}
        step={1}
        value={safeValue}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#009bb8] cursor-pointer"
      />
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}
