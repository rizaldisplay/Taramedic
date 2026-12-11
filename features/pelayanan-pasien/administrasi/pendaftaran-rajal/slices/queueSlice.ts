/* eslint-disable @typescript-eslint/no-explicit-any */
import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { ItemAntrean, StatusAntreanHarian } from '@/types/domain/antrean';
import { api } from '@/services/api';

// ----------------------------------------------------------------------
// 1. Initial State Interface & Data
// ----------------------------------------------------------------------
export interface QueueState extends StatusAntreanHarian {
  loket: number | null;
  activeTab: 'Menunggu' | 'Terlewati';
  loading: boolean;
  error: string | null;
}

const initialState: QueueState = {
  menunggu: 0,
  terlewati: 0,
  antreanSaatIni: null,
  daftarAntrean: [],
  daftarTerlewati: [],
  loket: null,
  activeTab: 'Menunggu',
  loading: false,
  error: null,
};

// ----------------------------------------------------------------------
// 2. Async Thunks (Persiapan API Call ke Backend)
// ----------------------------------------------------------------------

// Fetch status antrean harian saat halaman di-load
export const fetchQueueStatus = createAsyncThunk<
  StatusAntreanHarian,
  number,
  { rejectValue: string }
>('queue/fetchStatus', async (counterId, { rejectWithValue }) => {
  try {
    // counterId = ID loket (tabel counters) yang dipilih petugas.
    const response = await api.get(`/counter/${counterId}/data`);

    return response.data;
  } catch (err: any) {
    return rejectWithValue(err.response?.data?.message || err.message || 'Gagal mengambil data antrean');
  }
});

export interface LoketOption {
  id: number;
  nama: string;
}

interface CallPayload {
  counterId: number;
  /** Tiket yang dipilih petugas dari daftar; null = nomor berikutnya sesuai urutan. */
  ticketId: string | null;
}

interface TicketActionPayload {
  counterId: number;
  ticketId: string;
}

interface QueueActionResult {
  message: string;
}

const errorMessage = (err: any, fallback: string): string =>
  err?.response?.data?.message || err?.message || fallback;

/** Daftar loket Ruang Pendaftaran yang aktif (master Loket/Counter). */
export const fetchLoketPendaftaran = async (): Promise<LoketOption[]> => {
  const { data } = await api.get<{ data: LoketOption[] }>('/loket-counter', {
    params: { tipe: 'Ruang Pendaftaran', status: 'Aktif', perPage: 50 },
  });
  return data.data.map(({ id, nama }) => ({ id, nama }));
};

// Panggil nomor berikutnya dari daftar Menunggu (atau nomor yang dipilih)
export const callNextQueue = createAsyncThunk<QueueActionResult, CallPayload, { rejectValue: string }>(
  'queue/callNext',
  async ({ counterId, ticketId }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(`/counter/${counterId}/call-next`, ticketId ? { ticket: Number(ticketId) } : {});
      return { message: data.message };
    } catch (err: any) {
      return rejectWithValue(errorMessage(err, 'Gagal memanggil antrean berikutnya'));
    }
  },
);

// Panggil dari daftar Terlewati (atau nomor yang dipilih)
export const callNextSkipQueue = createAsyncThunk<QueueActionResult, CallPayload, { rejectValue: string }>(
  'queue/callNextSkip',
  async ({ counterId, ticketId }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(`/counter/${counterId}/call-next-skip`, ticketId ? { ticket: Number(ticketId) } : {});
      return { message: data.message };
    } catch (err: any) {
      return rejectWithValue(errorMessage(err, 'Gagal memanggil antrean terlewati'));
    }
  },
);

// Panggil ulang nomor saat ini
export const recallQueue = createAsyncThunk<QueueActionResult, TicketActionPayload, { rejectValue: string }>(
  'queue/recallQueue',
  async ({ counterId, ticketId }, { rejectWithValue }) => {
    try {
      const { data } = await api.post(`/counter/${counterId}/tickets/${ticketId}/recall`);
      return { message: data.message };
    } catch (err: any) {
      return rejectWithValue(errorMessage(err, 'Gagal memanggil ulang antrean'));
    }
  },
);

// LEWATI: nomor saat ini dipindah ke daftar Terlewati
export const SkipQueue = createAsyncThunk<QueueActionResult, TicketActionPayload, { rejectValue: string }>(
  'queue/skipQueue',
  async ({ counterId, ticketId }, { rejectWithValue }) => {
    try {
      const { data } = await api.patch(`/counter/${counterId}/tickets/${ticketId}/defer`);
      return { message: data.message };
    } catch (err: any) {
      return rejectWithValue(errorMessage(err, 'Gagal melewati antrean'));
    }
  },
);

// HADIR: pasien datang, mulai dilayani
export const startServingQueue = createAsyncThunk<QueueActionResult, TicketActionPayload, { rejectValue: string }>(
  'queue/startServingQueue',
  async ({ counterId, ticketId }, { rejectWithValue }) => {
    try {
      const { data } = await api.patch(`/counter/${counterId}/tickets/${ticketId}/start-serving`);
      return { message: data.message };
    } catch (err: any) {
      return rejectWithValue(errorMessage(err, 'Gagal menandai pasien hadir'));
    }
  },
);

// SELESAI: pelayanan nomor yang sedang dilayani selesai
export const completeQueue = createAsyncThunk<QueueActionResult, TicketActionPayload, { rejectValue: string }>(
  'queue/completeQueue',
  async ({ counterId, ticketId }, { rejectWithValue }) => {
    try {
      const { data } = await api.patch(`/counter/${counterId}/tickets/${ticketId}/complete`);
      return { message: data.message };
    } catch (err: any) {
      return rejectWithValue(errorMessage(err, 'Gagal menyelesaikan antrean'));
    }
  },
);

// ----------------------------------------------------------------------
// 3. Queue Slice Definition
// ----------------------------------------------------------------------
export const queueSlice = createSlice({
  name: 'queue',
  initialState,
  reducers: {
    // Switch tab tampilan UI antara 'MENUNGGU' dan 'TERLEWATI'
    setActiveTab: (state, action: PayloadAction<'Menunggu' | 'Terlewati'>) => {
      state.activeTab = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch Queue Status
      .addCase(fetchQueueStatus.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.loket = action.meta.arg;
      })
      .addCase(fetchQueueStatus.fulfilled, (state, action) => {
        // Abaikan respons loket lama bila petugas sudah pindah loket.
        if (action.meta.arg !== state.loket) return;
        state.loading = false;
        state.menunggu = action.payload.menunggu;
        state.terlewati = action.payload.terlewati;
        state.antreanSaatIni = action.payload.antreanSaatIni;
        state.daftarAntrean = action.payload.daftarAntrean;
        state.daftarTerlewati = action.payload.daftarTerlewati;
      })
      .addCase(fetchQueueStatus.rejected, (state, action) => {
        if (action.meta.arg !== state.loket) return;
        state.loading = false;
        state.error = action.payload || 'Terjadi kesalahan saat mengambil antrean';
      });
  },
});



export const { setActiveTab } = queueSlice.actions;

export default queueSlice.reducer;

// ----------------------------------------------------------------------
// 4. Selectors
// ----------------------------------------------------------------------

// Import RootState dari file store utama kamu (sesuaikan path)
import type { RootState } from '@/store';

// Selector untuk mengambil 1 item antrean berikutnya yang berstatus 'Menunggu'
export const selectNextInQueue = (state: RootState): ItemAntrean | null => {
  return (
    state.queue.daftarAntrean.find((item) => item.statusAntrean === 'Menunggu') || null
  );
};

export const selectNextInSkipQueue = (state: RootState): ItemAntrean | null => {
  return (
    state.queue.daftarTerlewati.find((item) => item.statusAntrean === 'Menunggu') || null
  );
};