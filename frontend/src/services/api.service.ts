import type { AxiosRequestConfig } from 'axios';

import { apiClient } from '../lib/axios';

export const apiService = {
  async get<T>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await apiClient.get<T>(
      url,
      config
    );

    return response.data;
  },

  async post<T, D = unknown>(
    url: string,
    data?: D,
    config?: AxiosRequestConfig<D>
  ): Promise<T> {
    const response = await apiClient.post<T>(
      url,
      data,
      config
    );

    return response.data;
  },

  async put<T, D = unknown>(
    url: string,
    data?: D,
    config?: AxiosRequestConfig<D>
  ): Promise<T> {
    const response = await apiClient.put<T>(
      url,
      data,
      config
    );

    return response.data;
  },

  async patch<T, D = unknown>(
    url: string,
    data?: D,
    config?: AxiosRequestConfig<D>
  ): Promise<T> {
    const response = await apiClient.patch<T>(
      url,
      data,
      config
    );

    return response.data;
  },

  async delete<T = void>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const response = await apiClient.delete<T>(
      url,
      config
    );

    return response.data;
  },
};