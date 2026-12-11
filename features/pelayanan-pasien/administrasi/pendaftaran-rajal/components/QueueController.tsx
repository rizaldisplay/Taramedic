"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Settings2,
  Volume2,
  RefreshCw,
  Check,
  CheckCheck,
  ChevronsRight,
  Info,
  Ticket,
  ChevronRight,
  Loader2,
  X,
  CheckCircle,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchQueueStatus,
  fetchLoketPendaftaran,
  callNextQueue,
  callNextSkipQueue,
  recallQueue,
  SkipQueue,
  startServingQueue,
  completeQueue,
  setActiveTab,
  selectNextInQueue,
  selectNextInSkipQueue,
  type LoketOption,
} from "../slices/queueSlice";
import type { ItemAntrean } from "@/types/domain/antrean";
import { showNotification } from "@/features/notification/notificationSlice";

import { getEcho } from "@/lib/realtime/echo";

const LOKET_STORAGE_KEY = "pendaftaran-rajal:loket";
const MAX_VISIBLE_ITEMS = 5;

type QueueAction = "call" | "recall" | "hadir" | "lewati" | "selesai";

// Loket terakhir yang dipakai di perangkat ini (bertahan setelah refresh).
function readStoredLoket(): number | null {
  if (typeof window === "undefined") return null;
  const value = Number(window.localStorage.getItem(LOKET_STORAGE_KEY));
  return Number.isInteger(value) && value > 0 ? value : null;
}

export default function QueueController() {
  const dispatch = useAppDispatch();
  const {
    antreanSaatIni,
    daftarAntrean,
    daftarTerlewati,
    menunggu,
    terlewati,
    activeTab,
    error: loadError,
  } = useAppSelector((state) => state.queue);
  const nextTicket = useAppSelector(selectNextInQueue);
  const nextTicketSkip = useAppSelector(selectNextInSkipQueue);

  const [lokets, setLokets] = useState<LoketOption[]>([]);
  const [loketError, setLoketError] = useState<string | null>(null);
  const [selectedLoket, setSelectedLoket] = useState<number | null>(null);
  // Dipakai listener realtime agar selalu memuat ulang loket yang sedang dipilih.
  const selectedLoketRef = useRef<number | null>(selectedLoket);
  const [showBadge, setShowBadge] = useState(false);
  const badgeTimerRef = useRef<number | null>(null);
  const [selectedTicket, setSelectedTicket] = useState<ItemAntrean | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<QueueAction | null>(null);

  const selectedLoketName =
    lokets.find((l) => l.id === selectedLoket)?.nama ??
    (selectedLoket ? `Loket ${selectedLoket}` : "-");

  // Status nomor saat ini menentukan tombol yang aktif:
  // Dipanggil -> Panggil Ulang / Hadir / Lewati; Sedang Dilayani -> Selesai.
  const isCalled = antreanSaatIni?.statusAntrean === "Dipanggil";
  const isServing = antreanSaatIni?.statusAntrean === "Sedang Dilayani";

  // Muat daftar loket pendaftaran dari master Loket.
  useEffect(() => {
    let cancelled = false;
    fetchLoketPendaftaran()
      .then((list) => {
        if (cancelled) return;
        setLokets(list);
        const stored = readStoredLoket();
        setSelectedLoket(
          list.some((l) => l.id === stored) ? stored : (list[0]?.id ?? null),
        );
        if (list.length === 0) {
          setLoketError("Belum ada loket Ruang Pendaftaran yang aktif.");
        }
      })
      .catch(() => {
        if (!cancelled) setLoketError("Gagal memuat daftar loket.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Muat data antrean setiap kali loket dipilih/diganti.
  useEffect(() => {
    selectedLoketRef.current = selectedLoket;
    if (selectedLoket === null) return;
    window.localStorage.setItem(LOKET_STORAGE_KEY, String(selectedLoket));
    dispatch(fetchQueueStatus(selectedLoket));
  }, [dispatch, selectedLoket]);

  useEffect(() => {
    const echo = getEcho();

    if (!echo) {
      return;
    }

    const channel = echo.channel("queue-board").listen(".queue.updated", () => {
      if (selectedLoketRef.current !== null) {
        dispatch(fetchQueueStatus(selectedLoketRef.current));
      }
    });

    return () => {
      channel.unsubscribe();
      echo.leave("queue-board");
    };
  }, [dispatch]);

  useEffect(
    () => () => {
      if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    },
    [],
  );

  const triggerBadge = () => {
    setShowBadge(true);
    if (badgeTimerRef.current) window.clearTimeout(badgeTimerRef.current);
    badgeTimerRef.current = window.setTimeout(() => setShowBadge(false), 5000);
  };

  const filteredAntrean =
    activeTab == "Menunggu" ? daftarAntrean : daftarTerlewati;

  /**
   * Jalankan satu aksi antrean: cegah klik ganda, tampilkan notifikasi,
   * lalu muat ulang data loket (tidak bergantung pada Reverb).
   */
  const runAction = useCallback(
    async (
      action: QueueAction,
      errorTitle: string,
      request: () => Promise<{ message: string }>,
    ) => {
      if (busyAction || selectedLoket === null) return;
      setBusyAction(action);
      try {
        const { message } = await request();
        dispatch(showNotification({ title: "Berhasil", message, type: "success" }));
        if (action === "call" || action === "recall") triggerBadge();
        if (action === "call") setSelectedTicket(null);
      } catch (error: unknown) {
        dispatch(
          showNotification({
            title: errorTitle,
            message: typeof error === "string" ? error : "Terjadi kesalahan sistem.",
            type: "error",
          }),
        );
      } finally {
        setBusyAction(null);
        dispatch(fetchQueueStatus(selectedLoket));
      }
    },
    [busyAction, dispatch, selectedLoket],
  );

  const handleCall = () => {
    if (selectedLoket === null) return;
    const payload = { counterId: selectedLoket, ticketId: selectedTicket?.id ?? null };
    runAction("call", "Gagal Memanggil", () =>
      activeTab === "Menunggu"
        ? dispatch(callNextQueue(payload)).unwrap()
        : dispatch(callNextSkipQueue(payload)).unwrap(),
    );
  };

  const currentTicketAction = (
    action: Exclude<QueueAction, "call">,
    errorTitle: string,
    thunk:
      | typeof recallQueue
      | typeof startServingQueue
      | typeof SkipQueue
      | typeof completeQueue,
  ) => {
    if (selectedLoket === null || !antreanSaatIni) return;
    const payload = { counterId: selectedLoket, ticketId: antreanSaatIni.id };
    runAction(action, errorTitle, () => dispatch(thunk(payload)).unwrap());
  };

  const changeTab = (tab: "Menunggu" | "Terlewati") => {
    setSelectedTicket(null);
    dispatch(setActiveTab(tab));
  };

  const busyIcon = (action: QueueAction, icon: React.ReactNode) =>
    busyAction === action ? <Loader2 size={16} className="animate-spin" /> : icon;

  const callLabel = selectedTicket
    ? `PANGGIL ${selectedTicket.nomorAntrean}`
    : activeTab === "Menunggu"
      ? "PANGGIL BERIKUTNYA"
      : "PANGGIL TERLEWATI";

  return (
    <div className="w-full h-full flex flex-col p-5 font-sans">
      {/* Header */}
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700 tracking-wide">
          <Settings2 size={16} />
          KONTROLER PEMANGGIL
        </div>
      </div>

      {/* Active Queue Card */}
      <div className="bg-[#0b2756] rounded-xl p-4 text-white mb-3 shadow-md relative overflow-hidden flex-shrink-0">
        <p className="text-xs font-medium text-gray-200 mb-2">
          NOMOR SAAT INI ({selectedLoketName.toUpperCase()})
        </p>
        <div className="flex justify-between items-start">
          <h1 className="text-5xl font-bold tracking-tight">
            {antreanSaatIni?.nomorAntrean ?? "-"}
          </h1>
          {showBadge && isCalled && (
            <span className="bg-[#ffdb58] text-yellow-900 text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1">
              <Volume2 size={12} /> Dipanggil
            </span>
          )}
          {isServing && (
            <span className="bg-[#4ade80] text-green-900 text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1">
              <CheckCircle size={12} /> Sedang Dilayani
            </span>
          )}
        </div>
        <div className="mt-4 text-[11px] text-gray-300 flex flex-col gap-0.5">
          <p>Dipanggil : {antreanSaatIni?.waktuPanggil ?? "-"}</p>
          <p>Pemanggilan ke-{antreanSaatIni?.pemanggilanKe ?? 0}</p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col gap-2 mb-4 flex-shrink-0">
        {/* Pilihan Loket */}
        <div className="flex justify-between items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg p-2 mb-1">
          <label
            htmlFor="loket-select"
            className="text-xs font-semibold text-gray-600 shrink-0"
          >
            PILIH LOKET:
          </label>
          <select
            id="loket-select"
            value={selectedLoket ?? ""}
            disabled={lokets.length === 0 || busyAction !== null}
            onChange={(e) => {
              setSelectedTicket(null);
              setSelectedLoket(Number(e.target.value));
            }}
            className="min-w-0 text-sm font-medium border border-gray-300 rounded-md focus:border-cyan-500 focus:ring-cyan-500 py-1 px-3 bg-white text-gray-800 outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
          >
            {lokets.length === 0 && <option value="">Memuat loket…</option>}
            {lokets.map((loket) => (
              <option key={loket.id} value={loket.id}>
                {loket.nama}
              </option>
            ))}
          </select>
        </div>
        {(loketError || loadError) && (
          <p role="alert" className="text-[11px] text-rose-600 -mt-1">
            {loketError ?? loadError}
          </p>
        )}

        {isServing ? (
          <button
            onClick={() => currentTicketAction("selesai", "Gagal Menyelesaikan", completeQueue)}
            disabled={busyAction !== null}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded-lg py-2.5 flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
          >
            {busyIcon("selesai", <CheckCheck size={18} />)} SELESAI DILAYANI
          </button>
        ) : isCalled ? (
          <button
            onClick={() => currentTicketAction("recall", "Gagal Memanggil Ulang", recallQueue)}
            disabled={busyAction !== null}
            className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded-lg py-2.5 flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
          >
            {busyIcon("recall", <RefreshCw size={16} />)} PANGGIL ULANG
          </button>
        ) : (
          <button
            onClick={handleCall}
            disabled={busyAction !== null || selectedLoket === null}
            className="w-full bg-cyan-600 hover:bg-cyan-700 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded-lg py-2.5 flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
          >
            {busyIcon("call", <Volume2 size={18} />)} {callLabel}
          </button>
        )}

        <div className="grid grid-cols-2 gap-2 mt-1">
          <button
            onClick={() => currentTicketAction("hadir", "Gagal Menandai Hadir", startServingQueue)}
            disabled={!isCalled || busyAction !== null}
            className="bg-green-50 hover:bg-green-100 disabled:opacity-50 disabled:cursor-not-allowed border border-green-200 text-green-600 rounded-lg py-2 flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
          >
            {busyIcon("hadir", <Check size={16} />)} HADIR
          </button>
          <button
            onClick={() => currentTicketAction("lewati", "Gagal Melewati", SkipQueue)}
            disabled={!isCalled || busyAction !== null}
            className="bg-orange-50 hover:bg-orange-100 disabled:opacity-50 disabled:cursor-not-allowed border border-orange-200 text-orange-500 rounded-lg py-2 flex items-center justify-center gap-2 text-sm font-semibold transition-colors cursor-pointer"
          >
            {busyIcon("lewati", <ChevronsRight size={16} />)} LEWATI
          </button>
        </div>
      </div>

      {/* Info Alert */}
      <div className="bg-cyan-50 border border-cyan-100 rounded-lg p-3 flex gap-2 items-start mb-6 flex-shrink-0">
        <Info size={16} className="text-cyan-600 mt-0.5 shrink-0" />
        <p className="text-xs text-cyan-800 leading-relaxed">
          Tandai status pasien untuk membuka proses pendaftaran.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 mb-3 flex-shrink-0">
        <button
          onClick={() => changeTab("Menunggu")}
          className={`flex-1 pb-2 text-xs font-semibold text-center transition-colors cursor-pointer ${
            activeTab === "Menunggu"
              ? "text-cyan-600 border-b-2 border-cyan-600"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          MENUNGGU ({menunggu})
        </button>
        <button
          onClick={() => changeTab("Terlewati")}
          className={`flex-1 pb-2 text-xs font-semibold text-center transition-colors cursor-pointer ${
            activeTab === "Terlewati"
              ? "text-cyan-600 border-b-2 border-cyan-600"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          TERLEWATI ({terlewati})
        </button>
      </div>

      {/* Queue List */}
      <div className="flex-1 overflow-y-auto pr-1 space-y-1 mb-4 scrollbar-thin scrollbar-thumb-gray-200 custom-scrollbar">
        {filteredAntrean?.length === 0 ? (
          <p className="text-xs text-center text-gray-400 py-4">
            Tidak ada antrean {activeTab?.toLowerCase()}
          </p>
        ) : (
          // Gunakan .slice(0, MAX_VISIBLE_ITEMS) untuk membatasi array
          filteredAntrean.slice(0, MAX_VISIBLE_ITEMS).map((item) => (
            <div
              key={item.id}
              onClick={() =>
                setSelectedTicket((prev) => (prev?.id === item.id ? null : item))
              }
              className={`flex justify-between items-center px-4 py-3 rounded-xl border transition-all duration-200 cursor-pointer ${
                selectedTicket?.id === item.id
                  ? "bg-cyan-50 border-cyan-400 shadow-sm"
                  : "border-transparent border-b-gray-50 hover:bg-gray-50 hover:border-b-transparent"
              }`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`${selectedTicket?.id === item.id ? "text-cyan-500" : "text-gray-400"}`}
                >
                  <Ticket size={20} />
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-sm font-bold text-gray-800 leading-none">
                    {item.nomorAntrean}
                  </p>
                  <p className="text-[11px] text-gray-500 flex items-center gap-1.5 leading-none">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        selectedTicket?.id === item.id
                          ? "bg-cyan-500"
                          : "bg-gray-300"
                      }`}
                    ></span>
                    {item.statusAntrean}
                  </p>
                </div>
              </div>

              <div className="text-right flex flex-col gap-1">
                <p className="text-[11px] text-gray-500 leading-none">
                  Diambil {item.waktuAmbil}
                </p>
                <p
                  className={`text-[12px] font-semibold leading-none ${
                    item.waitTimeColor || "text-green-500"
                  }`}
                >
                  {item.estimasiTunggu ?? "-"}
                </p>
              </div>
            </div>
          ))
        )}

        {/* Tampilkan tombol "Lihat Semua" HANYA jika total item lebih dari batas maksimal */}
        {filteredAntrean?.length > MAX_VISIBLE_ITEMS && (
          <button
            onClick={() => setIsModalOpen(true)}
            className="w-full mt-2 text-xs text-cyan-600 font-semibold flex items-center justify-center gap-1 py-2 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <ChevronRight size={14} /> LIHAT SEMUA ({filteredAntrean.length})
          </button>
        )}
      </div>

      {/* Modal Lihat Semua */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md flex flex-col max-h-[80vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-800 text-lg">
                Semua Antrean {activeTab}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 hover:bg-gray-100 rounded-full text-gray-500 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body (List Antrean Lengkap) */}
            <div className="p-4 overflow-y-auto space-y-2">
              {filteredAntrean.map((item) => (
                <div
                  key={`modal-${item.id}`}
                  onClick={() => {
                    setSelectedTicket(item);
                    setIsModalOpen(false); // Opsional: Tutup modal setelah memilih
                  }}
                  className={`flex justify-between items-center p-3 rounded-lg border cursor-pointer transition-colors ${
                    selectedTicket?.id === item.id
                      ? "bg-cyan-50 border-cyan-300"
                      : "border-gray-100 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-lg ${selectedTicket?.id === item.id ? "bg-cyan-100 text-cyan-600" : "bg-gray-100 text-gray-500"}`}
                    >
                      <Ticket size={20} />
                    </div>
                    <div>
                      <p className="text-base font-bold text-gray-800">
                        {item.nomorAntrean}
                      </p>
                      <p className="text-xs text-gray-500">
                        {item.statusAntrean} • Diambil {item.waktuAmbil}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p
                      className={`text-xs font-semibold ${item.waitTimeColor || "text-green-500"}`}
                    >
                      {item.estimasiTunggu ?? "-"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Next Up Section */}
      {activeTab == "Menunggu" ? (
        <div className="mt-auto flex-shrink-0 pt-2 border-t border-slate-100">
          <p className="text-xs font-semibold text-cyan-800 mb-2">
            BERIKUTNYA{" "}
            {antreanSaatIni ? `(SETELAH ${antreanSaatIni.nomorAntrean})` : ""}
          </p>
          <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg border border-gray-100">
            <div>
              <p className="text-base font-bold text-gray-800">
                {selectedTicket
                  ? selectedTicket.nomorAntrean
                  : (nextTicket?.nomorAntrean ?? "-")}
              </p>
              <p className="text-[10px] text-gray-500 flex items-center gap-1">
                <span className="w-1 h-1 rounded-full bg-cyan-500"></span>{" "}
                {selectedTicket
                  ? selectedTicket.statusAntrean
                  : (nextTicket?.statusAntrean ?? "Tidak ada antrean")}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-gray-500">
                Diambil{" "}
                {selectedTicket
                  ? selectedTicket.waktuAmbil
                  : (nextTicket?.waktuAmbil ?? "-")}
              </p>
              <p
                className={`text-[11px] font-medium ${selectedTicket ? selectedTicket.waitTimeColor : nextTicket?.waitTimeColor || "text-green-500"}`}
              >
                {selectedTicket
                  ? selectedTicket.estimasiTunggu
                  : (nextTicket?.estimasiTunggu ?? "-")}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-auto flex-shrink-0 pt-2 border-t border-slate-100">
          <p className="text-xs font-semibold text-cyan-800 mb-2">
            BERIKUTNYA{" "}
            {antreanSaatIni ? `(SETELAH ${antreanSaatIni.nomorAntrean})` : ""}
          </p>
          <div className="flex justify-between items-center p-3 bg-gray-50 rounded-lg border border-gray-100">
            <div>
              <p className="text-base font-bold text-gray-800">
                {(selectedTicket ?? nextTicketSkip)?.nomorAntrean ?? "-"}
              </p>
              <p className="text-[10px] text-gray-500 flex items-center gap-1">
                <span className="w-1 h-1 rounded-full bg-cyan-500"></span>{" "}
                {(selectedTicket ?? nextTicketSkip)?.statusAntrean ?? "Tidak ada antrean"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-gray-500">
                Diambil {(selectedTicket ?? nextTicketSkip)?.waktuAmbil ?? "-"}
              </p>
              <p
                className={`text-[11px] font-medium ${nextTicketSkip?.waitTimeColor || "text-green-500"}`}
              >
                {(selectedTicket ?? nextTicketSkip)?.estimasiTunggu ?? "-"}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
