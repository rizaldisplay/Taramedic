import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '@/services/api';
import type { PaginationMeta } from '@/types/domain/pasien';
import type {
  JadwalForm,
  JadwalFormErrors,
  JadwalKunjungan,
  JadwalListFilter,
  JadwalOptions,
  RingkasanJadwal,
  SlotResponse,
} from '@/types/domain/jadwalKunjungan';

interface RejectValue {
  message: string;
  fieldErrors?: JadwalFormErrors;
}

/** Ambil pesan server + error per kolom (422) tanpa membocorkan detail teknis. */
function toReject(err: unknown, fallback: string): RejectValue {
  const body = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
    ?.response?.data;
  const fieldErrors: Record<string, string> = {};
  Object.entries(body?.errors ?? {}).forEach(([k, v]) => {
    if (Array.isArray(v) && typeof v[0] === 'string') fieldErrors[k] = v[0];
  });
  return { message: body?.message || fallback, fieldErrors: fieldErrors as JadwalFormErrors };
}

const todayIso = () => new Date().toLocaleDateString('en-CA');

export const initialJadwalForm: JadwalForm = {
  patientId: null,
  poliId: '',
  dokterId: '',
  lokasiId: '',
  jenis: 'FOLLOWUP',
  tanggal: '',
  jamMulai: '',
  catatan: '',
};

// ----------------------------------------------------------------------
// Thunks
// ----------------------------------------------------------------------
export const fetchJadwalOptions = createAsyncThunk<JadwalOptions, void, { rejectValue: string }>(
  'appointment/options',
  async (_, { rejectWithValue }) => {
    try {
      return (await api.get('/appointments/options')).data;
    } catch (err) {
      return rejectWithValue(toReject(err, 'Gagal memuat opsi penjadwalan').message);
    }
  },
);

export const fetchRingkasanJadwal = createAsyncThunk<RingkasanJadwal, void, { rejectValue: string }>(
  'appointment/ringkasan',
  async (_, { rejectWithValue }) => {
    try {
      return (await api.get('/appointments/ringkasan')).data;
    } catch (err) {
      return rejectWithValue(toReject(err, 'Gagal memuat ringkasan jadwal').message);
    }
  },
);

export const fetchJadwalList = createAsyncThunk<
  { data: JadwalKunjungan[]; meta: PaginationMeta },
  { filter: JadwalListFilter; page: number; perPage: number },
  { rejectValue: string }
>('appointment/list', async ({ filter, page, perPage }, { rejectWithValue }) => {
  try {
    const res = await api.get('/appointments', {
      params: {
        tanggal: filter.tanggal,
        status: filter.status || undefined,
        q: filter.q.trim() || undefined,
        page,
        perPage,
      },
    });
    return res.data;
  } catch (err) {
    return rejectWithValue(toReject(err, 'Gagal memuat daftar jadwal').message);
  }
});

export const fetchSlots = createAsyncThunk<
  SlotResponse,
  { dokterId: string; tanggal: string },
  { rejectValue: string }
>('appointment/slots', async ({ dokterId, tanggal }, { rejectWithValue }) => {
  try {
    return (await api.get('/appointments/slots', { params: { dokterId, tanggal } })).data;
  } catch (err) {
    return rejectWithValue(toReject(err, 'Gagal memuat slot dokter').message);
  }
});

export const createJadwal = createAsyncThunk<JadwalKunjungan, JadwalForm, { rejectValue: RejectValue }>(
  'appointment/create',
  async (form, { rejectWithValue }) => {
    try {
      const res = await api.post('/appointments', {
        patientId: form.patientId,
        poliId: form.poliId,
        dokterId: form.dokterId,
        lokasiId: form.lokasiId || null,
        jenis: form.jenis,
        tanggal: form.tanggal,
        jamMulai: form.jamMulai,
        catatan: form.catatan.trim() || null,
      });
      return res.data;
    } catch (err) {
      return rejectWithValue(toReject(err, 'Gagal menyimpan jadwal'));
    }
  },
);

export const cancelJadwal = createAsyncThunk<
  JadwalKunjungan,
  { id: number; alasan: string },
  { rejectValue: RejectValue }
>('appointment/cancel', async ({ id, alasan }, { rejectWithValue }) => {
  try {
    return (await api.patch(`/appointments/${id}/cancel`, { alasan })).data;
  } catch (err) {
    return rejectWithValue(toReject(err, 'Gagal membatalkan jadwal'));
  }
});

// ----------------------------------------------------------------------
// State
// ----------------------------------------------------------------------
interface AppointmentState {
  options: JadwalOptions | null;
  optionsError: string | null;

  ringkasan: RingkasanJadwal | null;

  filter: JadwalListFilter;
  page: number;
  perPage: number;
  list: JadwalKunjungan[];
  meta: PaginationMeta;
  listLoading: boolean;
  listError: string | null;
  listRequestId: string | null;

  form: JadwalForm;
  errors: JadwalFormErrors;
  slots: SlotResponse | null;
  slotsLoading: boolean;
  slotsError: string | null;
  slotsRequestId: string | null;
  saving: boolean;
}

const initialState: AppointmentState = {
  options: null,
  optionsError: null,
  ringkasan: null,
  filter: { tanggal: todayIso(), status: '', q: '' },
  page: 1,
  perPage: 10,
  list: [],
  meta: { currentPage: 1, perPage: 10, totalData: 0, lastPage: 1 },
  listLoading: false,
  listError: null,
  listRequestId: null,
  form: initialJadwalForm,
  errors: {},
  slots: null,
  slotsLoading: false,
  slotsError: null,
  slotsRequestId: null,
  saving: false,
};

const appointmentSlice = createSlice({
  name: 'appointment',
  initialState,
  reducers: {
    setJadwalField: (
      state,
      action: PayloadAction<{ field: keyof JadwalForm; value: JadwalForm[keyof JadwalForm] }>,
    ) => {
      const { field, value } = action.payload;
      (state.form as unknown as Record<string, unknown>)[field] = value;
      delete state.errors[field];

      // Rantai pilihan: poli -> dokter -> tanggal -> slot
      if (field === 'poliId') {
        state.form.dokterId = '';
        state.form.lokasiId = '';
      }
      if (field === 'poliId' || field === 'dokterId' || field === 'tanggal') {
        state.form.jamMulai = '';
        state.slots = null;
        state.slotsError = null;
      }
    },
    setJadwalErrors: (state, action: PayloadAction<JadwalFormErrors>) => {
      state.errors = action.payload;
    },
    resetJadwalForm: (state) => {
      state.form = initialJadwalForm;
      state.errors = {};
      state.slots = null;
      state.slotsError = null;
    },
    setListFilter: (state, action: PayloadAction<Partial<JadwalListFilter>>) => {
      state.filter = { ...state.filter, ...action.payload };
      state.page = 1;
    },
    setListPage: (state, action: PayloadAction<number>) => {
      state.page = action.payload;
    },
    setListPerPage: (state, action: PayloadAction<number>) => {
      state.perPage = action.payload;
      state.page = 1;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchJadwalOptions.fulfilled, (s, a) => {
      s.options = a.payload;
      s.optionsError = null;
    })
      .addCase(fetchJadwalOptions.rejected, (s, a) => {
        s.optionsError = a.payload ?? 'Gagal memuat opsi penjadwalan';
      })
      .addCase(fetchRingkasanJadwal.fulfilled, (s, a) => {
        s.ringkasan = a.payload;
      })

      .addCase(fetchJadwalList.pending, (s, a) => {
        s.listLoading = true;
        s.listError = null;
        s.listRequestId = a.meta.requestId;
      })
      .addCase(fetchJadwalList.fulfilled, (s, a) => {
        if (s.listRequestId !== a.meta.requestId) return;
        s.listLoading = false;
        s.list = a.payload.data;
        s.meta = a.payload.meta;
      })
      .addCase(fetchJadwalList.rejected, (s, a) => {
        if (s.listRequestId !== a.meta.requestId) return;
        s.listLoading = false;
        s.listError = a.payload ?? 'Gagal memuat daftar jadwal';
      })

      .addCase(fetchSlots.pending, (s, a) => {
        s.slotsLoading = true;
        s.slotsError = null;
        s.slotsRequestId = a.meta.requestId;
      })
      .addCase(fetchSlots.fulfilled, (s, a) => {
        if (s.slotsRequestId !== a.meta.requestId) return;
        s.slotsLoading = false;
        s.slots = a.payload;
      })
      .addCase(fetchSlots.rejected, (s, a) => {
        if (s.slotsRequestId !== a.meta.requestId) return;
        s.slotsLoading = false;
        s.slots = null;
        s.slotsError = a.payload ?? 'Gagal memuat slot dokter';
      })

      .addCase(createJadwal.pending, (s) => {
        s.saving = true;
      })
      .addCase(createJadwal.fulfilled, (s) => {
        s.saving = false;
      })
      .addCase(createJadwal.rejected, (s, a) => {
        s.saving = false;
        if (a.payload?.fieldErrors) s.errors = { ...s.errors, ...a.payload.fieldErrors };
      });
  },
});

export const {
  setJadwalField,
  setJadwalErrors,
  resetJadwalForm,
  setListFilter,
  setListPage,
  setListPerPage,
} = appointmentSlice.actions;

export default appointmentSlice.reducer;
