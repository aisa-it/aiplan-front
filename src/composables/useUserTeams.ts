import { computed, onMounted, ref, toValue, type MaybeRefOrGetter } from 'vue';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import {
  getTeams,
  ITeamWithMembers,
} from 'src/modules/workspace-settings/services/teams-api';

export interface IUserTeamBadge {
  teamId: string;
  team: string;
  role?: string;
}

// Команды пространства для карточки пользователя. Карточку открывают
// наведением, поэтому список общий на пространство: свежий отдаётся сразу,
// старше FRESH_MS перечитывается (сервер ответит 304, если не менялся).
const FRESH_MS = 10 * 1000;
const cache = new Map<string, { at: number; data: ITeamWithMembers[] }>();
const inflight = new Map<string, Promise<ITeamWithMembers[]>>();

// Настройки команд кладут сюда свежий список после правок.
export const setWorkspaceTeamsCache = (
  slug: string,
  data: ITeamWithMembers[],
): void => {
  cache.set(slug, { at: Date.now(), data });
};

const fetchWorkspaceTeams = (slug: string): Promise<ITeamWithMembers[]> => {
  const running = inflight.get(slug);
  if (running) return running;

  const request = getTeams(slug)
    .then((data) => {
      setWorkspaceTeamsCache(slug, data ?? []);
      return data ?? [];
    })
    .catch(() => cache.get(slug)?.data ?? [])
    .finally(() => inflight.delete(slug));

  inflight.set(slug, request);
  return request;
};

export const useUserTeams = (userId: MaybeRefOrGetter<string | undefined>) => {
  const workspaceStore = useWorkspaceStore();
  const teams = ref<ITeamWithMembers[]>([]);

  const badges = computed<IUserTeamBadge[]>(() => {
    const id = toValue(userId);
    if (!id) return [];
    const result: IUserTeamBadge[] = [];
    for (const team of teams.value) {
      const member = team.members?.find((m) => m.member_id === id);
      if (member) {
        result.push({
          teamId: team.id,
          team: team.name,
          role: member.role_detail?.name,
        });
      }
    }
    return result;
  });

  onMounted(async () => {
    // вне пространства (админка, профиль) команд нет
    const slug = workspaceStore.currentWorkspaceSlug;
    if (!slug || !toValue(userId)) return;

    const cached = cache.get(slug);
    if (cached) teams.value = cached.data;
    if (cached && Date.now() - cached.at < FRESH_MS) return;

    teams.value = await fetchWorkspaceTeams(slug);
  });

  return { badges };
};
