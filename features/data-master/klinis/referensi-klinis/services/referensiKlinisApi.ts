import { api } from '@/services/api';
import type { MetaHalaman } from '@/types/domain/diagnosis';
import type {
  FilterReferensiKlinis,
  OpsiKelompokReferensi,
  ReferensiKlinisItem,
} from '@/types/domain/referensiKlinis';

export { pesanError } from '@/features/data-master/radiologi/services/radiologiApi';

const BASE = '/master-referensi-klinis';

export async function fetchReferensiKlinis(f: FilterReferensiKlinis) {
  const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ''));
  const res = await api.get<{ data: ReferensiKlinisItem[]; meta: MetaHalaman }>(BASE, { params });
  return res.data;
}

export async function fetchKelompokReferensi() {
  return (await api.get<{ data: OpsiKelompokReferensi[] }>(`${BASE}/kelompok`)).data.data;
}
