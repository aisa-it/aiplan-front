import { onMounted, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { Users } from '@aisa-it/aiplan-api-ts/src/Users';
import { ContentType } from '@aisa-it/aiplan-api-ts/src/http-client';
import { withInterceptors } from 'src/utils/interceptorsWithInstanceClass';

export interface IUserReward {
  id: string;
  title: string;
  icon: string;
  created_at: string;
}

const usersApi = new (withInterceptors(Users))();

// Карточку пользователя открывают наведением. Запомненные награды показываются
// сразу, но старше FRESH_MS перечитываются: выдать или снять награду могли в
// другой вкладке, и карточка не должна врать до перезагрузки страницы.
const FRESH_MS = 10 * 1000;
const cache = new Map<string, { at: number; data: IUserReward[] }>();
const inflight = new Map<string, Promise<IUserReward[]>>();

export const fetchUserRewards = (userId: string): Promise<IUserReward[]> => {
  const running = inflight.get(userId);
  if (running) return running;

  const request = usersApi
    .request<IUserReward[]>({
      path: `/api/auth/users/${userId}/rewards/`,
      method: 'GET',
      secure: true,
      type: ContentType.Json,
      format: 'json',
    })
    .then((res) => {
      const data = res.data ?? [];
      cache.set(userId, { at: Date.now(), data });
      return data;
    })
    .catch(() => cache.get(userId)?.data ?? [])
    .finally(() => inflight.delete(userId));

  inflight.set(userId, request);
  return request;
};

export const invalidateUserRewards = (userId: string): void => {
  cache.delete(userId);
};

export const useUserRewards = (
  userId: MaybeRefOrGetter<string | undefined>,
) => {
  const rewards = ref<IUserReward[]>([]);

  onMounted(async () => {
    const id = toValue(userId);
    if (!id) return;

    const cached = cache.get(id);
    if (cached) rewards.value = cached.data;
    if (!cached || Date.now() - cached.at > FRESH_MS) {
      rewards.value = await fetchUserRewards(id);
    }
  });

  return { rewards };
};
