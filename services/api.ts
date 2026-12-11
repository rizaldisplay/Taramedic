import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import Cookies from 'js-cookie';

// Atur lewat NEXT_PUBLIC_API_URL di .env.local (mis. https://test.lemix.id/api).
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api';

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: JSON_HEADERS,
});

// Auto inject Bearer token dari cookie jika ada
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = Cookies.get('access_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// ---------------------------------------------------------------------------
// Refresh token otomatis. Access token (JWT) berlaku singkat (JWT_TTL, default
// 60 menit); saat API menjawab 401, tukar refresh_token lalu ulangi request.
// ---------------------------------------------------------------------------

let refreshPromise: Promise<string | null> | null = null;

const refreshAccessToken = (): Promise<string | null> => {
  // Banyak request bisa gagal bersamaan: cukup satu kali refresh.
  refreshPromise ??= (async () => {
    const refreshToken = Cookies.get('refresh_token');
    if (!refreshToken) return null;

    try {
      // Pakai axios polos agar tidak melewati interceptor ini lagi.
      const { data } = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        { refresh_token: refreshToken },
        { headers: JSON_HEADERS },
      );
      const { access_token, refresh_token } = data.data.authorization;

      Cookies.set('access_token', access_token, { expires: 1, path: '/' });
      Cookies.set('refresh_token', refresh_token, { expires: 30, path: '/' });

      return access_token as string;
    } catch {
      return null;
    }
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
};

const redirectToLogin = () => {
  Cookies.remove('access_token', { path: '/' });
  Cookies.remove('refresh_token', { path: '/' });

  if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
    const callbackUrl = encodeURIComponent(window.location.pathname);
    window.location.href = `/login?callbackUrl=${callbackUrl}`;
  }
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const isAuthEndpoint = original?.url?.startsWith('/auth/');

    if (error.response?.status !== 401 || !original || original._retry || isAuthEndpoint) {
      return Promise.reject(error);
    }

    original._retry = true;
    const newToken = await refreshAccessToken();

    if (!newToken) {
      redirectToLogin();
      return Promise.reject(error);
    }

    original.headers.Authorization = `Bearer ${newToken}`;
    return api(original);
  },
);
