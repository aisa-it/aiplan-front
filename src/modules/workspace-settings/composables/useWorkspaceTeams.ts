import { computed, ref } from 'vue';
import {
  getTeamRoles,
  getTeams,
  ITeamMember,
  ITeamRole,
  ITeamWithMembers,
} from '../services/teams-api';
import { setWorkspaceTeamsCache } from 'src/composables/useUserTeams';

export interface IUserTeamMembership {
  team: ITeamWithMembers;
  member: ITeamMember;
}

// Команды пространства вместе с составом и справочник ролей.
export const useWorkspaceTeams = () => {
  const teams = ref<ITeamWithMembers[]>([]);
  const roles = ref<ITeamRole[]>([]);
  const loading = ref(false);

  const loadRoles = async (slug: string) => {
    roles.value = (await getTeamRoles(slug)) ?? [];
  };

  const loadTeams = async (slug: string) => {
    teams.value = (await getTeams(slug)) ?? [];
    // карточка пользователя по наведению сразу увидит изменения
    setWorkspaceTeamsCache(slug, teams.value);
  };

  const load = async (slug: string) => {
    loading.value = true;
    try {
      await Promise.all([loadTeams(slug), loadRoles(slug)]);
    } finally {
      loading.value = false;
    }
  };

  // Участие в командах по ID пользователя.
  const membershipsByUser = computed(() => {
    const map = new Map<string, IUserTeamMembership[]>();
    for (const team of teams.value) {
      for (const member of team.members ?? []) {
        const list = map.get(member.member_id) ?? [];
        list.push({ team, member });
        map.set(member.member_id, list);
      }
    }
    return map;
  });

  return {
    teams,
    roles,
    loading,
    load,
    loadTeams,
    loadRoles,
    membershipsByUser,
  };
};
