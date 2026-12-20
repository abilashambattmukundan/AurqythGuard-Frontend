import type { AxiosRequestConfig, AxiosResponse } from "axios";
import { api } from "./api";
import { getEntraApiAccessToken } from "./entra";

async function withPlatformToken<T>(request: (token: string) => Promise<AxiosResponse<T>>): Promise<AxiosResponse<T>> {
  const token = await getEntraApiAccessToken();
  return request(token);
}

function configWithToken(config: AxiosRequestConfig | undefined, token: string): AxiosRequestConfig {
  return {
    ...config,
    headers: {
      ...config?.headers,
      Authorization: `Bearer ${token}`,
    },
  };
}

export const platformApi = {
  get<T = unknown>(url: string, config?: AxiosRequestConfig) {
    return withPlatformToken((token) => api.get<T>(url, configWithToken(config, token)));
  },
  post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return withPlatformToken((token) => api.post<T>(url, data, configWithToken(config, token)));
  },
  patch<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return withPlatformToken((token) => api.patch<T>(url, data, configWithToken(config, token)));
  },
};
