import { useUserStore } from '@/stores/user-store';
import { useWorkspacesStore } from '@/stores/workspaces-store';
import { getUserName } from '@/utils/helpers';
import { getFilterLabels, getFilterMembers, getFilterProjects, getFilterStates } from '../../api/search-filters.service';
import type { AqlSuggestSource, AqlSuggestValue } from '../utils/suggest';

const CACHE_TTL = 5 * 60 * 1000;
const cache = new Map<AqlSuggestSource, { at: number; values: Promise<AqlSuggestValue[]> }>();
let cachedUser: string | undefined;

const names = (items: { name?: string }[]) => {
  const values = new Map<string, AqlSuggestValue>();
  for (const { name } of items) {
    if (!name?.trim()) continue;
    const key = name.trim().toLowerCase();
    if (!values.has(key)) values.set(key, { label: name, value: name });
  }
  return [...values.values()].sort((a, b) => a.label.localeCompare(b.label));
};

export const useAqlSuggestValues = () => {
  const userStore = useUserStore();
  const workspacesStore = useWorkspacesStore();

  const loaders: Record<AqlSuggestSource, () => Promise<AqlSuggestValue[]>> = {
    project: async () => (await getFilterProjects([])).flatMap(({ identifier, name }) =>
      identifier ? [{ label: identifier, value: identifier, hint: name, search: [name ?? ''] }] : [],
    ),
    workspace: async () => workspacesStore.workspaces.flatMap(({ slug, name }) =>
      slug ? [{ label: slug, value: slug, hint: name, search: [name ?? ''] }] : [],
    ),
    status: async () => names(await getFilterStates({})),
    labels: async () => names(await getFilterLabels({})),
    users: async () => (await getFilterMembers({}))
      .filter((user) => user.is_active !== false && (user.username || user.email))
      .sort((a, b) => Number(b.id === userStore.user?.id) - Number(a.id === userStore.user?.id))
      .map((user) => {
        const label = getUserName(user, false) || user.username || user.email || '';
        return {
          label,
          value: user.username || user.email || '',
          hint: user.username || user.email,
          search: [user.username ?? '', user.email ?? ''],
          user: {
            avatarId: user.avatar_id,
            initials: label.split(/\s+/).slice(0, 2).map((part) => part[0]).join(' '),
          },
        };
      }),
  };

  return (source: AqlSuggestSource): Promise<AqlSuggestValue[]> => {
    if (cachedUser !== userStore.user?.id) {
      cache.clear();
      cachedUser = userStore.user?.id;
    }
    const now = Date.now();
    const previous = cache.get(source);
    if (previous && now - previous.at < CACHE_TTL) return previous.values;
    const values = loaders[source]().catch(() => {
      if (cache.get(source)?.values === values) cache.delete(source);
      return [];
    });
    cache.set(source, { at: now, values });
    return values;
  };
};
