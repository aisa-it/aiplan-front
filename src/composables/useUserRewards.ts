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

// Карточку пользователя открывают наведением, поэтому ответ живёт в кеше:
// повторное наведение на ту же аватарку не должно ходить в сеть.
const CACHE_TTL = 5 * 60 * 1000;
const cache = new Map<
  string,
  { at: number; request: Promise<IUserReward[]> }
>();

export const fetchUserRewards = (userId: string): Promise<IUserReward[]> => {
  const cached = cache.get(userId);
  if (cached && Date.now() - cached.at < CACHE_TTL) return cached.request;

  const request = usersApi
    .request<IUserReward[]>({
      path: `/api/auth/users/${userId}/rewards/`,
      method: 'GET',
      secure: true,
      type: ContentType.Json,
      format: 'json',
    })
    .then((res) => res.data ?? [])
    .catch(() => {
      cache.delete(userId);
      return [];
    });

  cache.set(userId, { at: Date.now(), request });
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
    if (id) rewards.value = await fetchUserRewards(id);
  });

  return { rewards };
};
