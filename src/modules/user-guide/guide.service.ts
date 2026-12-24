import { httpClient } from '@/services/clients';
import { GUIDE_PATH, normalizeGuidePages, type GuidePageDto } from './model/guide-pages';

export const GuideService = {
  async getPages(signal: AbortSignal) {
    const { data } = await httpClient.get<GuidePageDto[] | null>('/api/docsIndex/', { signal });
    return normalizeGuidePages(data ?? []);
  },

  async getArticle(path: string, signal: AbortSignal) {
    const { data } = await httpClient.get<string>(path, { signal, responseType: 'text' });
    return data;
  },

  async getSearchIndex(version: string, signal: AbortSignal) {
    const { data } = await httpClient.get<object>(`${GUIDE_PATH}tokens.json`, {
      params: { v: version },
      signal,
    });
    return data;
  },
};
