import { httpClient } from './clients';

export interface UserReward {
  id: string;
  title: string;
  icon: string;
  created_at: string;
}

const CACHE_TTL = 10_000;
const cache = new Map<string, { rewards: UserReward[]; fetchedAt: number }>();
const requests = new Map<string, Promise<UserReward[]>>();

function rewardsUrl(userId: string, admin = false) {
  return `/api/auth/${admin ? 'admin/' : ''}users/${encodeURIComponent(userId)}/rewards/`;
}

export function getCachedUserRewards(userId: string) {
  return cache.get(userId)?.rewards ?? [];
}

export function getUserRewards(userId: string): Promise<UserReward[]> {
  const cached = cache.get(userId);
  const now = Date.now();
  if (cached && now - cached.fetchedAt < CACHE_TTL) return Promise.resolve(cached.rewards);

  const running = requests.get(userId);
  if (running) return running;

  const request = httpClient.get<UserReward[]>(rewardsUrl(userId), {
    validateStatus: (status) => (status >= 200 && status < 300) || status === 404,
  }).then(({ data }) => {
    const rewards = Array.isArray(data) ? data : [];
    if (requests.get(userId) === request) {
      const fetchedAt = Date.now();
      for (const [id, entry] of cache) {
        if (fetchedAt - entry.fetchedAt >= CACHE_TTL) cache.delete(id);
      }
      cache.set(userId, { rewards, fetchedAt });
      return rewards;
    }
    return getCachedUserRewards(userId);
  }).catch(() => getCachedUserRewards(userId)).finally(() => {
    if (requests.get(userId) === request) requests.delete(userId);
  });

  requests.set(userId, request);
  return request;
}

function invalidateUserRewards(userId: string) {
  cache.delete(userId);
  requests.delete(userId);
}

// The installed SDK has no generated reward methods yet.
export const adminUserRewards = {
  async list(userId: string, signal?: AbortSignal) {
    const { data } = await httpClient.get<UserReward[]>(rewardsUrl(userId, true), { signal });
    return data ?? [];
  },
  async create(userId: string, input: Pick<UserReward, 'title' | 'icon'>) {
    const { data } = await httpClient.post<UserReward>(rewardsUrl(userId, true), input);
    invalidateUserRewards(userId);
    return data;
  },
  async remove(userId: string, rewardId: string) {
    await httpClient.delete(`${rewardsUrl(userId, true)}${encodeURIComponent(rewardId)}/`);
    invalidateUserRewards(userId);
  },
};
