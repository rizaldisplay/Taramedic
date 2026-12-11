import { configureStore } from '@reduxjs/toolkit';
import authReducer from '@/features/auth/authSlice';
import queueaReducer from '@/features/pelayanan-pasien/administrasi/pendaftaran-rajal/slices/queueSlice';
import patientReducer from '@/features/pelayanan-pasien/administrasi/pendaftaran-rajal/slices/patientSlice';
import kioskReducer from '@/features/pelayanan-pasien/antrean-publik/mesin-antrean/slices/kioskSlice';
import notificationReducer from '@/features/notification/notificationSlice';
import registrasiPasienReducer from '@/features/pelayanan-pasien/administrasi/pendaftaran-rajal/slices/registrationSlice';
import visitReducer from '@/features/pelayanan-pasien/administrasi/pendaftaran-rajal/slices/visitSlice';
import appointmentReducer from '@/features/pelayanan-pasien/administrasi/penjadwalan-kunjungan/slices/appointmentSlice';
import referralReducer from '@/features/pelayanan-pasien/administrasi/rujukan-pasien/slices/referralSlice';
import sdmkReducer from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import unitPoliReducer from '@/features/data-master/umum/master-organisasi/unit-poli/slices/unitPoliSlice';
import LokasiPelayananReducer from '@/features/data-master/umum/master-organisasi/lokasi-pelayanan/slices/lokasiPelayananSlice';
import LoketCounterReducer from '@/features/data-master/umum/master-organisasi/loket-counter/slices/loketCounterSlice';
import ProdukObatReducer from '@/features/data-master/umum/master-farmasi/produk-obat/slices/produkObatSlice';
import TarifObatReducer from '@/features/data-master/umum/master-farmasi/tarif-obat/slices/tarifObatSlice';
// Import slice fitur lain di sini jika ada:
// import rekamMedisReducer from '@/features/rekam-medis/rekamMedisSlice';

export const makeStore = () => {
  return configureStore({
    reducer: {
      auth: authReducer,
      queue: queueaReducer,
      patient: patientReducer,
      kiosk: kioskReducer,
      notification: notificationReducer,
      registration: registrasiPasienReducer,
      visit: visitReducer,
      appointment: appointmentReducer,
      referral: referralReducer,
      sdmk: sdmkReducer,
      unitPoli: unitPoliReducer,
      lokasiPelayanan: LokasiPelayananReducer,
      loketCounter: LoketCounterReducer,
      produkObat: ProdukObatReducer,
      tarifObat: TarifObatReducer,
      // rekamMedis: rekamMedisReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        serializableCheck: false,
      }),
    devTools: process.env.NODE_ENV !== 'production',
  });
};

// Type Definitions
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];