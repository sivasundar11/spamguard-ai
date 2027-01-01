import axios from 'axios';
import type {
  AnalyticsResponse,
  BulkPredictResponse,
  HealthResponse,
  HistoryResponse,
  ModelInfoResponse,
  PredictResponse,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

export function extractApiError(error: unknown, fallback = 'Request failed.'): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please try again.';
    }
    if (!error.response) {
      return 'Cannot reach SpamGuard AI backend server.';
    }
    return error.message || fallback;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}

export const spamGuardApi = {
  async predictEmail(payload: {
    subject: string;
    content: string;
    save_to_history?: boolean;
  }): Promise<PredictResponse> {
    const { data } = await apiClient.post<PredictResponse>('/predict', payload);
    return data;
  },

  async bulkPredictCsv(
    file: File,
    saveToHistory = true,
  ): Promise<BulkPredictResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('save_to_history', String(saveToHistory));
    const { data } = await apiClient.post<BulkPredictResponse>(
      '/bulk-predict',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      },
    );
    return data;
  },

  async getHistory(params?: {
    search?: string;
    filter?: string;
    limit?: number;
    skip?: number;
  }): Promise<HistoryResponse> {
    const { data } = await apiClient.get<HistoryResponse>('/history', { params });
    return data;
  },

  async deleteHistoryRecord(id: string): Promise<{ deleted: boolean; id: string }> {
    const { data } = await apiClient.delete<{ deleted: boolean; id: string }>(
      `/history/${id}`,
    );
    return data;
  },

  async purgeHistory(): Promise<{ deleted_count: number; message: string }> {
    const { data } = await apiClient.delete<{ deleted_count: number; message: string }>(
      '/history',
      { params: { confirm: true } },
    );
    return data;
  },

  async getAnalytics(): Promise<AnalyticsResponse> {
    const { data } = await apiClient.get<AnalyticsResponse>('/analytics');
    return data;
  },

  async getModelInfo(): Promise<ModelInfoResponse> {
    const { data } = await apiClient.get<ModelInfoResponse>('/model-info');
    return data;
  },

  async getHealth(): Promise<HealthResponse> {
    const { data } = await apiClient.get<HealthResponse>('/health');
    return data;
  },
};
