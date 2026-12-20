import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";
let accessToken: string | null = null;
let refreshInFlight: Promise<string> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function clearAccessToken(): void {
  accessToken = null;
  refreshInFlight = null;
}

type RetriableConfig = InternalAxiosRequestConfig & { _aurqythRetried?: boolean };

export const api = axios.create({
  baseURL,
  timeout: 20_000,
  withCredentials: true,
  headers: { "Content-Type": "application/json", "X-Client-Type": "web" },
});

api.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

async function refreshAccessToken(): Promise<string> {
  if (!refreshInFlight) {
    refreshInFlight = axios.post(`${baseURL}/identity/refresh`, {}, {
      withCredentials: true,
      timeout: 20_000,
      headers: { "Content-Type": "application/json", "X-Client-Type": "web" },
    }).then((response) => {
      const token = response.data?.accessToken;
      if (typeof token !== "string" || !token) throw new Error("Refresh response did not include an access token.");
      accessToken = token;
      return token;
    }).finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;
    const url = config?.url ?? "";
    const isAuthRoute = /\/identity\/(login|entra|refresh|bootstrap-owner|password-reset|invitations)|\/onboarding\/applications\/[^/]+\/verify-owner|\/platform\//.test(url);
    if (error.response?.status !== 401 || !config || config._aurqythRetried || isAuthRoute) {
      return Promise.reject(error);
    }
    config._aurqythRetried = true;
    try {
      const token = await refreshAccessToken();
      config.headers.Authorization = `Bearer ${token}`;
      return api.request(config);
    } catch (refreshError) {
      clearAccessToken();
      return Promise.reject(refreshError);
    }
  },
);
