import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { api } from '@/services/api';
import type { PaginationMeta } from '@/types/domain/pasien';
import type {
  RingkasanRujukan,
  Rujukan,
  RujukanFilter,
  RujukanForm,
  RujukanFormErrors,
  RujukanListResponse,
  RujukanOptions,
  StatusRujukan,
  TabRujukan,
} from '@/types/domain/rujukan';

interface RejectValue {
  message: string;
  fieldErrors?: RujukanFormErrors & { status?: string };
}

function toReject(err: unknown, fallback: string): RejectValue {
  const body = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
    ?.response?.data;
  const fieldErrors: Record<string, string> = {};
  Object.entries(body?.errors ?? {}).forEach(([k, v]) => {
    if (Array.isArray(v) && typeof v[0] === 'string') fieldErrors[k] = v[0];
  });
  return { message: body?.message || fallback, fieldErrors };
}

const kosongJadiNull = (v: string) => (v.trim() === '' ? null : v.trim());

// ----------------------------------------------------------------------
// Thunks
// ----------------------------------------------------------------------
export const fetchRujukanOptions = createAsyncThunk<RujukanOptions, void, { rejectValue: string }>(
  'referral/options',
  async (_, { rejectWithValue }) => {
    try {
      return (await api.get('/referrals/options')).data;
    } catch (err) {
      return rejectWithValue(toReject(err, 'Gagal memuat opsi rujukan').message);
    }
  },
);

export const fetchRujukanList = createAsyncThunk<
  RujukanListResponse,
  { tab: TabRujukan; filter: RujukanFilter; page: number; perPage: number },
  { rejectValue: string }
>('referral/list', async ({ tab, filter, page, perPage }, { rejectWithValue }) => {
  try {
    const res = await api.get('/referrals', {
      params: {
        tab,
        status: filter.status || undefined,
        q: filter.q.trim() || undefined,
        dari: filter.dari || undefined,
        sampai: filter.sampai || undefined,
        page,
        perPage,
      },
    });
    return res.data;
  } catch (err) {
    return rejectWithValue(toReject(err, 'Gagal memuat data rujukan').message);
  }
});

export const createRujukan = createAsyncThunk<Rujukan, RujukanForm, { rejectValue: RejectValue }>(
  'referral/create',
  async (f, { rejectWithValue }) => {
    try {
      const masuk = f.arah === 'masuk';
      const res = await api.post('/referrals', {
        arah: f.arah,
        patientId: f.patientId,
        poliId: f.poliId || null,
        dokterId: f.dokterId || null,
        faskesNama: f.faskesNama.trim(),
        faskesKode: kosongJadiNull(f.faskesKode),
        faskesIhs: kosongJadiNull(f.faskesIhs),
        dokterEksternal: kosongJadiNull(f.dokterEksternal),
        layananTujuan: kosongJadiNull(f.layananTujuan),
        nomorSuratAsal: masuk ? kosongJadiNull(f.nomorSuratAsal) : null,
        tanggalRujukan: f.tanggalRujukan,
        // Backend menolak tanggalDiterima untuk rujukan keluar
        ...(masuk ? { tanggalDiterima: f.tanggalDiterima } : {}),
        tanggalRencana: f.tanggalRencana || null,
        prioritas: f.prioritas,
        diagnosisKode: kosongJadiNull(f.diagnosisKode),
        diagnosisNama: kosongJadiNull(f.diagnosisNama),
        alasan: f.alasan.trim(),
        catatan: kosongJadiNull(f.catatan),
        rujukanAsalId: f.rujukanAsalId,
      });
      return res.data;
    } catch (err) {
      return rejectWithValue(toReject(err, 'Gagal menyimpan rujukan'));
    }
  },
);

export const fetchRujukanDetail = createAsyncThunk<Rujukan, number, { rejectValue: string }>(
  'referral/detail',
  async (id, { rejectWithValue }) => {
    try {
      return (await api.get(`/referrals/${id}`)).data;
    } catch (err) {
      return rejectWithValue(toReject(err, 'Gagal memuat detail rujukan').message);
    }
  },
);

export const updateRujukanStatus = createAsyncThunk<
  Rujukan,
  { id: number; status: StatusRujukan; alasan?: string },
  { rejectValue: RejectValue }
>('referral/status', async ({ id, status, alasan }, { rejectWithValue }) => {
  try {
    return (await api.patch(`/referrals/${id}/status`, { status, alasan: alasan?.trim() || null })).data;
  } catch (err) {
    return rejectWithValue(toReject(err, 'Gagal mengubah status rujukan'));
  }
});

// ----------------------------------------------------------------------
// State
// ----------------------------------------------------------------------
interface ReferralState {
  options: RujukanOptions | null;
  tab: TabRujukan;
  filter: RujukanFilter;
  page: number;
  perPage: number;
  list: Rujukan[];
  meta: PaginationMeta;
  ringkasan: RingkasanRujukan | null;
  loading: boolean;
  error: string | null;
  requestId: string | null;
}

const initialFilter: RujukanFilter = { status: '', q: '', dari: '', sampai: '' };

const initialState: ReferralState = {
  options: null,
  tab: 'masuk',
  filter: initialFilter,
  page: 1,
  perPage: 10,
  list: [],
  meta: { currentPage: 1, perPage: 10, totalData: 0, lastPage: 1 },
  ringkasan: null,
  loading: false,
  error: null,
  requestId: null,
};

const referralSlice = createSlice({
  name: 'referral',
  initialState,
  reducers: {
    setRujukanTab: (s, a: PayloadAction<TabRujukan>) => {
      s.tab = a.payload;
      s.filter = initialFilter;
      s.page = 1;
    },
    setRujukanFilter: (s, a: PayloadAction<Partial<RujukanFilter>>) => {
      s.filter = { ...s.filter, ...a.payload };
      s.page = 1;
    },
    setRujukanPage: (s, a: PayloadAction<number>) => {
      s.page = a.payload;
    },
    setRujukanPerPage: (s, a: PayloadAction<number>) => {
      s.perPage = a.payload;
      s.page = 1;
    },
  },
  extraReducers: (b) => {
    b.addCase(fetchRujukanOptions.fulfilled, (s, a) => {
      s.options = a.payload;
    })
      .addCase(fetchRujukanList.pending, (s, a) => {
        s.loading = true;
        s.error = null;
        s.requestId = a.meta.requestId;
      })
      .addCase(fetchRujukanList.fulfilled, (s, a) => {
        if (s.requestId !== a.meta.requestId) return;
        s.loading = false;
        s.list = a.payload.data;
        s.meta = a.payload.meta;
        s.ringkasan = a.payload.ringkasan;
      })
      .addCase(fetchRujukanList.rejected, (s, a) => {
        if (s.requestId !== a.meta.requestId) return;
        s.loading = false;
        s.error = a.payload ?? 'Gagal memuat data rujukan';
      });
  },
});

export const { setRujukanTab, setRujukanFilter, setRujukanPage, setRujukanPerPage } = referralSlice.actions;

export default referralSlice.reducer;
