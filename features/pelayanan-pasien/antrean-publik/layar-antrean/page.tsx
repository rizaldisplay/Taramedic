'use client';

import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Header } from './components/Header';
import TabLayar, {
  DEFAULT_CONFIG,
  DEFAULT_UNITS,
  type QueueDisplayConfig,
  type UnitOption,
} from './components/SettingLayar';
import {
  fetchDisplayConfig,
  fetchDisplayUnits,
  saveDisplayConfig,
} from './services/queueDisplayApi';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; units: UnitOption[]; config: QueueDisplayConfig }
  | { status: 'error' };

export default function LayarAntreanPage() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchDisplayUnits(), fetchDisplayConfig(DEFAULT_CONFIG.unitId)])
      .then(([units, config]) => {
        if (!cancelled) setState({ status: 'ready', units, config });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 font-sans text-slate-800 flex flex-col items-center">
      {/* Wrapper Utama: Menjamin Header dan Grid Body persis berada dalam 1 garis acuan */}
      <div className="w-full max-w-[1920px] px-4 md:px-6 lg:px-8 py-6 flex flex-col gap-6">
        <Header />

        {state.status === 'loading' && (
          <div className="flex items-center gap-2 text-sm text-slate-500 py-10 justify-center">
            <Loader2 className="w-4 h-4 animate-spin" /> Memuat konfigurasi layar…
          </div>
        )}

        {state.status === 'error' && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 flex flex-wrap items-center gap-3">
            <span>Gagal memuat konfigurasi layar dari server.</span>
            <button
              type="button"
              onClick={retry}
              className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
            >
              Coba lagi
            </button>
          </div>
        )}

        {state.status === 'ready' && (
          <TabLayar
            units={state.units.length ? state.units : DEFAULT_UNITS}
            initialConfig={state.config}
            onLoadConfig={fetchDisplayConfig}
            onSaveConfig={saveDisplayConfig}
          />
        )}
      </div>
    </div>
  );
}
