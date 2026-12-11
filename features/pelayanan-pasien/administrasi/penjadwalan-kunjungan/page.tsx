"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useAppDispatch } from "@/store/hooks";
import { Header } from "./components/Header";
import { PatientScheduleSection } from "./components/JadwalPasien";
import { CreateVisitScheduleSection } from "./components/BuatJadwal";
import { ScheduleListSection } from "./components/DaftarJadwal";
import { fetchJadwalOptions, fetchRingkasanJadwal, setListFilter } from "./slices/appointmentSlice";

/**
 * Penjadwalan kunjungan (janji temu). Data mengikuti FHIR R4 Appointment/Slot (SATUSEHAT);
 * slot berasal dari jadwal praktik dokter di master SDMK.
 */
export default function PenjadwalanKunjunganPage() {
  const dispatch = useAppDispatch();
  const listRef = useRef<HTMLElement>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    dispatch(fetchJadwalOptions());
    dispatch(fetchRingkasanJadwal());
  }, [dispatch]);

  // Setelah simpan/batal: segarkan ringkasan & daftar.
  const refresh = useCallback(() => {
    dispatch(fetchRingkasanJadwal());
    setReloadKey((n) => n + 1);
  }, [dispatch]);

  const scrollToList = () => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 flex flex-col items-center">
      <div className="w-full max-w-[1920px] px-4 md:px-6 lg:px-8 py-6 flex flex-col gap-6">
        <Header
          title="Penjadwalan Kunjungan"
          description="Atur janji kunjungan pasien berdasarkan jadwal praktik dokter."
          historyButtonText=""
          auditButtonText=""
        />

        <main className="flex-1 flex flex-col pb-24 md:pb-28 gap-6">
          <PatientScheduleSection
            onSeeAll={scrollToList}
            onPickDate={(tanggal) => {
              dispatch(setListFilter({ tanggal }));
              scrollToList();
            }}
          />
          <CreateVisitScheduleSection onSaved={refresh} />
          <ScheduleListSection ref={listRef} reloadKey={reloadKey} onChanged={refresh} />
        </main>
      </div>
    </div>
  );
}
