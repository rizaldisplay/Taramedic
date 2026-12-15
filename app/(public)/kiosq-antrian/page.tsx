"use client";

/* eslint-disable @next/next/no-img-element */

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAnnouncement } from "@/hooks/useAnnouncement";
import { usePerangkatPublik } from "@/hooks/usePerangkatPublik";
import { useQueueRealtime } from "@/hooks/use-queue-realtime";
import type { AnnouncementSettings } from "@/types/announcement";
import { DEFAULT_CONFIG } from "@/features/pelayanan-pasien/antrean-publik/layar-antrean/components/SettingLayar";
import {
  fetchPublicDisplayBoard,
  fetchPublicDisplayConfig,
  type PublicDisplayBoard,
  type PublicQueueDisplayConfig,
} from "@/features/pelayanan-pasien/antrean-publik/layar-antrean/services/queueDisplayApi";
import { getEcho } from "@/lib/realtime/echo";
import DoctorSchedulePanel from "@/features/pelayanan-pasien/antrean-publik/layar-antrean/components/tv/DoctorSchedulePanel";
import YouTubePanel from "@/features/pelayanan-pasien/antrean-publik/layar-antrean/components/tv/YouTubePanel";
import type { RawAnnouncementPayload } from "@/types/announcement";
import {
  Volume2,
  Monitor,
  Users,
  Calendar,
  Bell,
  Phone,
  AtSign,
  Globe,
  Clock,
  MessageCircle,
  QrCode,
  Headphones,
  Maximize2,
  Minimize2,
  type LucideIcon,
} from "lucide-react";

// ================= TIPE & KONSTANTA =================
export interface AnnouncementPayload {
  message: string;
  ticket_number: string;
  service_name?: string;
  service_code?: string;
  counter_name?: string;
  counter_code?: string;
  call_id?: number | null;
  called_at?: string;
}

const LOGO_SRC = "/logo/06%20Taramedic%20Logo%20-%20Biru%20Full%20Horizontal.png";
const TIME_ZONE = "Asia/Jakarta";
const ANIMATION_DURATION_MS = 2500;
// Layar TV jarang dimuat ulang; ambil ulang konfigurasi berkala agar
// perubahan dari halaman Layar Antrean ikut berlaku.
const CONFIG_REFRESH_MS = 60_000;

const DEFAULT_DISPLAY_CONFIG: PublicQueueDisplayConfig = {
  ...DEFAULT_CONFIG,
  unitLabel: "Semua Unit",
};

function useDisplayConfig(unitId: string | null) {
  const [config, setConfig] = useState<PublicQueueDisplayConfig>(DEFAULT_DISPLAY_CONFIG);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchPublicDisplayConfig(unitId)
        .then((next) => {
          if (!cancelled) setConfig(next);
        })
        // Server tidak terjangkau: tetap tampil dengan konfigurasi terakhir/default.
        .catch(() => {});

    load();
    const timer = setInterval(load, CONFIG_REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [unitId]);

  return config;
}

// Cadangan bila event realtime terlewat (Reverb putus, TV tidur, dsb.).
const BOARD_REFRESH_MS = 30_000;

/**
 * Keadaan papan dari server untuk unit layar ini: panggilan terakhir & antrean
 * berikutnya. Dimuat saat layar dibuka, setiap ada perubahan antrean
 * (`queue-board`), dan berkala — sehingga refresh tidak mengosongkan layar.
 */
function useDisplayBoard(unitId: string) {
  const [board, setBoard] = useState<PublicDisplayBoard | null>(null);

  const refresh = useCallback(() => {
    fetchPublicDisplayBoard(unitId)
      .then(setBoard)
      // Gagal sementara: pertahankan data terakhir yang tampil.
      .catch(() => {});
  }, [unitId]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, BOARD_REFRESH_MS);

    const echo = getEcho();
    const channel = echo?.channel("queue-board").listen(".queue.updated", refresh);

    return () => {
      clearInterval(timer);
      channel?.stopListening(".queue.updated", refresh);
    };
  }, [refresh]);

  return { board, refresh };
}

/**
 * Apakah browser sudah mengizinkan suara tanpa sentuhan baru: ada interaksi sebelumnya di dokumen ini
 * (mis. klik "Hubungkan perangkat" lalu pindah halaman tanpa reload) atau kebijakan autoplay mengizinkan
 * (browser kiosk dengan --autoplay-policy=no-user-gesture-required).
 */
function bisaPutarSuara(): boolean {
  const nav = navigator as Navigator & {
    userActivation?: { hasBeenActive: boolean };
    getAutoplayPolicy?: (tipe: string) => string;
  };
  try {
    if (nav.getAutoplayPolicy?.("mediaelement") === "allowed") return true;
  } catch {
    // belum didukung
  }
  return nav.userActivation?.hasBeenActive ?? false;
}

function enterFullScreen() {
  if (document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.().catch(() => {});
}

function useIsFullScreen() {
  const [isFullScreen, setIsFullScreen] = useState(false);
  useEffect(() => {
    const onChange = () => setIsFullScreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  return isFullScreen;
}

// Di luar komponen supaya referensinya stabil (tidak dibuat ulang tiap render)
const DISPLAY_SETTINGS: Partial<AnnouncementSettings> = {
  voice_mode: "offline_tts",
  announcement_enabled: true,
  audio_volume: 100,
  repeat_count: 1,
  opening_enabled: true,
  closing_enabled: true,
  cue_gap_ms: 0,
  repeat_pause_ms: 800,
  speak_zero_digits: true,
  tts_speed: 0.8,
  tts_style: "natural",
  online_pitch: 1,
};

const infoItems: {
  icon: LucideIcon;
  title: string;
  desc: string;
  titleColor?: string;
}[] = [
  {
    icon: Clock,
    title: "Jam Operasional",
    desc: "Senin - Sabtu\n08.00 - 20.00 WIB",
  },
  {
    icon: Calendar,
    title: "Reservasi Layanan",
    desc: "Hubungi kami untuk\nbooking kunjungan",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp Carezka",
    desc: "0812-3456-7890\n(Chat Only)",
  },
  {
    icon: QrCode,
    title: "Scan untuk Layanan",
    desc: "Pindai QR untuk informasi\nlayanan lengkap",
  },
  {
    icon: Headphones,
    title: "Butuh Bantuan?",
    desc: "Tim kami siap membantu Anda\n0812-3456-7890",
    titleColor: "text-cyan-700",
  },
];

// Perkiraan nomor berikutnya (dipakai hanya jika `nextQueues` tidak dikirim).
// Contoh: "A058" + 1 -> "A059"
function estimateNextTicket(ticket: string, add: number) {
  const num = parseInt(ticket.replace(/\D/g, ""), 10) || 0;
  const prefix = ticket.replace(/[0-9]/g, "") || "A";
  if (ticket === "---" || num === 0) return "---";
  return `${prefix}${String(num + add).padStart(3, "0")}`;
}

interface QueueBoardProps {
  /** Kirim true bila halaman dibuka dengan ?autostart=1 (mode kiosk). */
  autostart?: boolean;
  /**
   * Opsional: maksimal 3 nomor antrean berikutnya dari server.
   * Jika tidak dikirim, nomor diperkirakan dari nomor yang sedang dipanggil.
   */
  nextQueues?: string[];
  /** Konfigurasi dari halaman Layar Antrean (per unit). */
  displayConfig?: PublicQueueDisplayConfig;
  /** Panggilan terakhir dari server untuk unit ini (ditampilkan saat layar dibuka). */
  serverCall?: RawAnnouncementPayload | null;
  /** Hanya pengumuman yang lolos filter ini yang disuarakan (unit layar). */
  acceptAnnouncement?: (announcement: RawAnnouncementPayload) => boolean;
  /** Muat ulang papan dari server setelah ada pengumuman. */
  onRealtimeUpdate?: () => void;
}

function QueueBoard({
  autostart = false,
  nextQueues,
  displayConfig = DEFAULT_DISPLAY_CONFIG,
  serverCall = null,
  acceptAnnouncement,
  onRealtimeUpdate,
}: QueueBoardProps) {
  // Tanpa layar pembuka: papan langsung tampil. Browser hanya mengizinkan suara (TTS) setelah ada
  // sentuhan PADA HALAMAN INI — mis. klik "Hubungkan" saat pairing dengan kode (navigasi SPA tetap
  // membawa izin itu) atau browser kiosk dengan autoplay diizinkan. Bila belum, papan tetap tampil
  // dan panggilan ditahan di antrean suara sampai layar disentuh sekali (lihat pita di atas papan).
  const [izinSuara, setIzinSuara] = useState<"cek" | "boleh" | "perlu-sentuh">("cek");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- izin autoplay hanya bisa dibaca di browser
    setIzinSuara(autostart || bisaPutarSuara() ? "boleh" : "perlu-sentuh");
  }, [autostart]);

  const { currentCall, unlocked, unlock, ttsStatus } = useAnnouncement(
    DISPLAY_SETTINGS,
    { autostart: izinSuara === "boleh", serverCall },
  );

  // Echo tersambung sejak awal; payload yang datang sebelum audio dibuka
  // tetap masuk antrean dan diputar setelah tombol ditekan.
  const realtime = useQueueRealtime({
    role: "display",
    acceptAnnouncement,
    onUpdate: onRealtimeUpdate,
  });
  const isConnected = realtime === "connected";
  const isFullScreen = useIsFullScreen();
  const {
    autoFullScreen,
    showAudioReminder,
    contentPanel,
    youtubeUrl,
    videoMuted,
    videoVolume,
    videoDuckVolume,
    displayMode,
    unitId,
    unitLabel,
  } = displayConfig;
  // Panel kanan: jadwal dokter, playlist YouTube, atau tidak ada (kotak info saja).
  const showPanel = contentPanel === "doctor_schedule" || (contentPanel === "youtube" && Boolean(youtubeUrl));

  // Full screen hanya bisa diminta dari klik pengguna (aturan browser),
  // jadi dipicu oleh sentuhan pertama pada layar (lihat `perluSentuh`).
  const handleStart = () => {
    if (autoFullScreen) enterFullScreen();
    void unlock();
  };

  // State untuk jam digital
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);

  // Identitas panggilan saat ini. Berganti tiap panggilan baru, dipakai untuk
  // memicu animasi dan sebagai `key` agar elemen di-remount (animasi jalan sekali).
  const callKey = currentCall
    ? String(currentCall.call_id ?? currentCall.ticket_number)
    : null;

  // Effect Jam Digital
  useEffect(() => {
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Effect Animasi: jalan setiap ada panggilan baru
  useEffect(() => {
    if (!unlocked || callKey === null) return;

    setIsAnimating(true);
    const timer = setTimeout(() => setIsAnimating(false), ANIMATION_DURATION_MS);
    return () => clearTimeout(timer);
  }, [callKey, unlocked]);

  // Pertama sentuh: bila browser belum mengizinkan suara, sentuhan/tombol pertama di mana saja
  // menyalakan suara (+ layar penuh). Panggilan yang masuk sebelumnya tetap antre, tidak hilang.
  useEffect(() => {
    if (izinSuara !== "perlu-sentuh") return;
    const aktifkan = () => {
      handleStart();
      setIzinSuara("boleh");
    };
    window.addEventListener("pointerdown", aktifkan, { once: true });
    window.addEventListener("keydown", aktifkan, { once: true });
    return () => {
      window.removeEventListener("pointerdown", aktifkan);
      window.removeEventListener("keydown", aktifkan);
    };
    // handleStart dibuat ulang tiap render; cukup dipasang sekali per status izin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [izinSuara]);

  // Data yang ditampilkan
  const currentQueue = currentCall?.ticket_number ?? "---";
  const currentRoom = currentCall ? currentCall.counter_name || "Loket" : "---";

  const upcomingQueues = nextQueues
    ? [0, 1, 2].map((i) => nextQueues[i] ?? "---")
    : [1, 2, 3].map((add) => estimateNextTicket(currentQueue, add));

  // Format jam dan tanggal (hari & tanggal dipisah agar tidak bergantung pada tanda koma locale)
  const formattedTime = currentTime
    ? currentTime
        .toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZone: TIME_ZONE,
        })
        .replace(/\./g, ":")
    : "--:--:--";

  const dayName = currentTime
    ? currentTime.toLocaleDateString("id-ID", {
        weekday: "long",
        timeZone: TIME_ZONE,
      })
    : "";

  const dateText = currentTime
    ? currentTime.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: TIME_ZONE,
      })
    : "Memuat...";

  return (
    <>
      <CustomAnimations />
      {izinSuara === "perlu-sentuh" && showAudioReminder && (
        <div
          role="status"
          className="fixed top-28 left-1/2 z-50 -translate-x-1/2 inline-flex items-center gap-3 rounded-full bg-[#0f3d56] px-6 py-3 text-base font-semibold text-white shadow-xl"
        >
          <Volume2 className="w-5 h-5 text-cyan-300 animate-pulse" />
          Sentuh layar sekali untuk menyalakan suara panggilan
        </div>
      )}
      <div className="h-screen w-screen bg-slate-50 flex flex-col font-sans overflow-hidden text-slate-800">
        {/* ================= HEADER ================= */}
        <header className="h-24 bg-white flex items-center justify-between px-8 shadow-sm relative z-10 shrink-0 border-b border-slate-100">
          {/* Logo Kiri */}
          <div className="flex items-center gap-4 w-1/4">
            <img
              src={LOGO_SRC}
              alt="Taramedic Logo"
              className="h-[72px] w-auto object-contain"
            />
          </div>

          {/* Judul Tengah */}
          <div className="flex flex-col items-center justify-center w-2/4">
            <div className="flex items-center gap-4">
              <div className="h-px w-12 bg-cyan-600/30"></div>
              <h1 className="text-3xl font-extrabold text-slate-800 tracking-wide uppercase">
                Layar Antrean
              </h1>
              <div className="h-px w-12 bg-cyan-600/30"></div>
            </div>
            <h2 className="text-xl font-medium text-cyan-600 mt-0.5 flex items-center gap-2">
              Klinik Taramedic
              {unitId !== "all" && (
                <span className="text-slate-500">· {unitLabel}</span>
              )}
              {/* Indikator Koneksi Realtime */}
              <span
                className="relative flex h-3 w-3 ml-2"
                title={isConnected ? "Terhubung ke Server" : "Menyambungkan..."}
              >
                {isConnected ? (
                  <>
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                  </>
                ) : (
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                )}
              </span>
              {/* Status Suara (TTS) */}
              <span
                className="text-xs font-normal text-slate-400"
                title={ttsStatus.message}
              >
                {ttsStatus.status === "ready" ? "Suara siap" : ttsStatus.message}
              </span>
            </h2>
          </div>

          {/* Jam & Tanggal Kanan */}
          <div className="flex items-center justify-end gap-4 w-1/4">
            <div className="flex items-center gap-3 text-cyan-700">
              <Clock className="w-8 h-8" />
              <span className="text-5xl font-bold tracking-tight">
                {formattedTime}
              </span>
            </div>
            <div className="h-12 w-px bg-slate-200 mx-2"></div>
            <div className="flex flex-col text-right">
              <span className="text-sm font-semibold text-slate-700">
                {dayName ? `${dayName},` : ""}
              </span>
              <span className="text-sm text-slate-500">{dateText}</span>
            </div>
          </div>
        </header>

        {/* ================= KONTEN UTAMA ================= */}
        <main className="flex-1 grid grid-cols-12 gap-6 p-6 min-h-0 bg-[#f4f7f9]">
          {/* Kolom Kiri: Antrean (Span 5) */}
          <div
            className={`${showPanel ? "col-span-5" : "col-span-8"} flex flex-col gap-6 h-full`}
          >
            {/* Card Sedang Dipanggil */}
            <div
              className={`flex-1 bg-gradient-to-br from-cyan-500 via-cyan-600 to-blue-700 rounded-[2rem] p-8 flex flex-col items-center justify-center relative overflow-hidden text-white border-2 transition-all duration-500 ${
                isAnimating
                  ? "border-cyan-300 shadow-[0_0_40px_rgba(6,182,212,0.6)] animate-alert-pulse"
                  : "border-cyan-400/30 shadow-xl shadow-cyan-900/10"
              }`}
            >
              {isAnimating && (
                <div
                  key={`shine-${callKey}`}
                  className="absolute top-0 left-0 w-[150%] h-full bg-gradient-to-r from-transparent via-white/40 to-transparent pointer-events-none animate-striking-shine z-20"
                ></div>
              )}

              <div className="absolute top-[-20%] right-[-10%] w-[400px] h-[400px] bg-white/5 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute bottom-[-10%] left-[-20%] w-[300px] h-[300px] bg-blue-900/20 rounded-full blur-2xl pointer-events-none"></div>

              <div className="flex items-center gap-4 relative z-10">
                <div
                  className={`bg-white text-cyan-600 p-2.5 rounded-full shadow-md ${
                    isAnimating ? "animate-bounce" : ""
                  }`}
                >
                  <Volume2 className="w-6 h-6" />
                </div>
                <div className="h-px w-8 bg-white/50"></div>
                <h3 className="text-lg font-semibold tracking-[0.2em] uppercase">
                  Sedang Dipanggil
                </h3>
                <div className="h-px w-8 bg-white/50"></div>
              </div>

              <div
                key={callKey ?? "idle"}
                className={`text-[11rem] leading-none font-bold my-4 relative z-10 tracking-tighter ${
                  isAnimating ? "animate-pop-number" : "drop-shadow-2xl"
                }`}
              >
                {currentQueue}
              </div>

              <p className="text-lg font-medium tracking-widest uppercase mb-4 relative z-10">
                Silakan Menuju
              </p>

              <div className="bg-white text-cyan-800 px-10 py-4 rounded-2xl flex items-center gap-4 shadow-lg relative z-10">
                <Monitor className="w-8 h-8 text-cyan-600" />
                <span className="text-4xl font-extrabold tracking-wide uppercase">
                  {currentRoom}
                </span>
              </div>
            </div>

            {/* Card Antrean Berikutnya */}
            <div className="bg-white rounded-[2rem] p-6 shadow-lg shadow-slate-200/50 border border-slate-100 flex flex-col items-center shrink-0">
              <div className="flex items-center gap-4 w-full justify-center mb-6">
                <div className="h-px flex-1 bg-slate-100"></div>
                <h4 className="text-sm font-bold text-cyan-700 tracking-[0.15em] uppercase">
                  Antrean Berikutnya
                </h4>
                <div className="h-px flex-1 bg-slate-100"></div>
              </div>

              <div className="flex w-full gap-4">
                {upcomingQueues.map((ticket, i) => (
                  <NextQueueCard key={i} number={ticket} />
                ))}
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Panel (jadwal dokter / YouTube) & Info */}
          <div
            className={`${showPanel ? "col-span-7" : "col-span-4"} flex flex-col gap-6 h-full`}
          >
            {/* Panel kanan: jadwal dokter hari ini atau playlist YouTube */}
            {contentPanel === "doctor_schedule" && <DoctorSchedulePanel unitId={unitId} />}
            {contentPanel === "youtube" && youtubeUrl && (
              <YouTubePanel
                url={youtubeUrl}
                muted={videoMuted}
                volume={videoVolume}
                duckVolume={videoDuckVolume}
              />
            )}

            {/* Kotak Informasi: baris di bawah panel, atau satu kolom penuh bila panel disembunyikan */}
            <div
              className={
                showPanel
                  ? "grid grid-cols-5 gap-4 shrink-0"
                  : "flex-1 grid grid-rows-5 gap-4 min-h-0"
              }
            >
              {infoItems.map((item) => (
                <InfoBox
                  key={item.title}
                  icon={item.icon}
                  title={item.title}
                  desc={item.desc}
                  titleColor={item.titleColor}
                />
              ))}
            </div>
          </div>
        </main>

        {/* ================= FOOTER INFORMASI ================= */}
        <footer className="shrink-0 flex flex-col">
          <div className="bg-white px-8 py-5 flex items-center gap-8 border-t border-slate-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.02)] relative z-10">
            <div className="flex items-center gap-2 bg-cyan-700 text-white px-5 py-2.5 rounded-full shrink-0 shadow-md">
              <div className="bg-white text-cyan-700 rounded-full w-5 h-5 flex items-center justify-center font-bold text-xs">
                i
              </div>
              <span className="font-bold tracking-widest text-sm">
                INFORMASI
              </span>
            </div>

            <div className="h-10 w-px bg-slate-200 shrink-0"></div>

            <div className="flex-1 flex justify-between items-center text-slate-600 text-[13px] font-medium px-4">
              <div className="flex items-center gap-3 w-1/3 pr-4">
                <Users className="w-5 h-5 text-cyan-600 shrink-0" />
                <p className="leading-snug">
                  Terima kasih telah mempercayakan kesehatan Anda kepada
                  Taramedic.
                </p>
              </div>
              <div className="w-px h-8 bg-slate-200 shrink-0"></div>
              <div className="flex items-center gap-3 w-1/3 px-4">
                <Calendar className="w-5 h-5 text-cyan-600 shrink-0" />
                <p className="leading-snug">
                  Utamakan antrean sesuai nomor yang dipanggil.
                </p>
              </div>
              <div className="w-px h-8 bg-slate-200 shrink-0"></div>
              <div className="flex items-center gap-3 w-1/3 pl-4">
                <Bell className="w-5 h-5 text-cyan-600 shrink-0" />
                <p className="leading-snug">
                  Jika nomor Anda terlewat, silakan konfirmasi ke petugas.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-cyan-800 text-white py-2.5 flex justify-center items-center gap-12 text-[13px] font-medium tracking-wide">
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-cyan-300" />
              <span>0815 1121 0060</span>
            </div>
            <div className="w-px h-4 bg-cyan-600/50"></div>
            <div className="flex items-center gap-2">
              <AtSign className="w-4 h-4 text-cyan-300" />
              <span>taramedic.id</span>
            </div>
            <div className="w-px h-4 bg-cyan-600/50"></div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-300" />
              <span>www.taramedic.id</span>
            </div>
          </div>
        </footer>

        {/* Mode Pratinjau: kontrol kecil untuk petugas (tidak tampil di Mode TV) */}
        {displayMode === "preview" && (
          <button
            type="button"
            onClick={() =>
              isFullScreen ? void document.exitFullscreen() : enterFullScreen()
            }
            className="fixed bottom-24 right-6 z-50 inline-flex items-center gap-2 rounded-full bg-slate-900/80 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-slate-900"
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {isFullScreen ? "Keluar Full Screen" : "Full Screen"}
          </button>
        )}
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <QueueBoardPage />
    </Suspense>
  );
}

function QueueBoardPage() {
  // Heartbeat perangkat + arahkan ke halaman pairing bila backend mewajibkan perangkat terhubung.
  usePerangkatPublik("display");
  const searchParams = useSearchParams();
  // ?autostart=1 memaksa suara langsung aktif (browser kiosk dengan autoplay diizinkan). Tanpa itu
  // papan tetap langsung tampil; izin suara dideteksi otomatis oleh QueueBoard.
  const autostart = searchParams.get("autostart") === "1";
  const requestedUnit = searchParams.get("unit") ?? "all";
  const displayConfig = useDisplayConfig(searchParams.get("unit"));
  const { board, refresh } = useDisplayBoard(requestedUnit);
  // Unit yang sudah divalidasi server; sebelum termuat pakai unit di URL.
  const unitId = board?.unitId ?? requestedUnit;

  // Layar unit hanya menyuarakan panggilan dari loket unit tersebut.
  const acceptAnnouncement = useCallback(
    (announcement: RawAnnouncementPayload) =>
      unitId === "all" || announcement.unit_id === unitId,
    [unitId],
  );

  return (
    <QueueBoard
      autostart={autostart}
      displayConfig={displayConfig}
      serverCall={board?.current ?? null}
      nextQueues={board?.next_queues}
      acceptAnnouncement={acceptAnnouncement}
      onRealtimeUpdate={refresh}
    />
  );
}

// Sub-komponen untuk Kotak Antrean Berikutnya
function NextQueueCard({ number }: { number: string }) {
  return (
    <div className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl py-5 flex flex-col items-center justify-center relative group overflow-hidden">
      <div className="absolute inset-0 bg-cyan-50/0 group-hover:bg-cyan-50/50 transition-colors"></div>
      <span className="text-4xl font-bold text-slate-800 mb-1 relative z-10">
        {number}
      </span>
      <div className="flex items-center gap-2 text-cyan-600/60 relative z-10">
        <div className="h-px w-4 bg-current"></div>
        <Users className="w-4 h-4" />
        <div className="h-px w-4 bg-current"></div>
      </div>
    </div>
  );
}

// Sub-komponen untuk Info Bawah (Jadwal, Reservasi, WA)
function InfoBox({
  icon: Icon,
  title,
  desc,
  titleColor = "text-slate-700",
}: {
  icon: LucideIcon;
  title: string;
  desc: string;
  titleColor?: string;
}) {
  return (
    <div className="bg-white p-3.5 rounded-[1rem] shadow-sm border border-slate-100 flex items-center gap-3">
      <div className="text-cyan-600 bg-cyan-50 p-2 rounded-lg shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex flex-col">
        <span className={`text-[11px] font-bold ${titleColor} mb-0.5`}>
          {title}
        </span>
        <span className="text-[10px] text-slate-500 leading-tight whitespace-pre-line">
          {desc}
        </span>
      </div>
    </div>
  );
}

function CustomAnimations() {
  return (
    <style>{`
      @keyframes striking-shine {
        0% { transform: translateX(-160%) skewX(-20deg); opacity: 0; }
        15% { opacity: 0.15; }
        35% { opacity: 0.65; }
        55% { opacity: 0.35; }
        75% { opacity: 0.1; }
        100% { transform: translateX(180%) skewX(-20deg); opacity: 0; }
      }
      .animate-striking-shine {
        animation: striking-shine 1.8s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        will-change: transform, opacity;
        pointer-events: none;
      }
      @keyframes alert-pulse {
        0% { box-shadow: 0 0 0 0 rgba(6, 182, 212, 0.45); }
        35% { box-shadow: 0 0 0 8px rgba(6, 182, 212, 0.18), 0 0 25px rgba(6, 182, 212, 0.15); }
        70% { box-shadow: 0 0 0 18px rgba(6, 182, 212, 0), 0 0 35px rgba(6, 182, 212, 0.08); }
        100% { box-shadow: 0 0 0 0 rgba(6, 182, 212, 0); }
      }
      .animate-alert-pulse {
        animation: alert-pulse 1.6s cubic-bezier(0.4, 0, 0.2, 1) 2;
        will-change: box-shadow;
      }
      @keyframes pop-number {
        0% { transform: translateY(8px) scale(0.82); opacity: 0; filter: blur(4px); text-shadow: 0 0 0 rgba(255, 255, 255, 0); }
        35% { transform: translateY(-3px) scale(1.08); opacity: 1; filter: blur(0); text-shadow: 0 0 25px rgba(255, 255, 255, 0.45), 0 0 50px rgba(6, 182, 212, 0.2); }
        60% { transform: translateY(1px) scale(0.99); }
        100% { transform: translateY(0) scale(1); opacity: 1; filter: blur(0); text-shadow: 0 4px 10px rgba(0, 0, 0, 0.15); }
      }
      .animate-pop-number {
        animation: pop-number 900ms cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        will-change: transform, opacity, filter;
      }
    `}</style>
  );
}