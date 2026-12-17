<template>
  <div class="row items-center q-gutter-xs member-teams">
    <q-chip
      v-for="item in memberships"
      :key="item.member.id"
      dense
      square
      class="team-chip"
      :clickable="canEdit"
    >
      <span class="ellipsis">{{ item.team.name }}</span>
      <span class="team-chip__role q-ml-xs">
        / {{ item.member.role_detail?.name ?? 'без роли' }}
      </span>

      <q-menu v-if="canEdit" auto-close>
        <q-list dense style="min-width: 200px">
          <q-item-label header class="q-py-sm">Роль в команде</q-item-label>
          <q-item
            v-for="opt in roleOptions"
            :key="opt.value ?? ''"
            clickable
            :active="(item.member.role_id ?? null) === opt.value"
            @click="changeRole(item, opt.value)"
          >
            <q-item-section>{{ opt.label }}</q-item-section>
          </q-item>
          <q-separator />
          <q-item clickable class="text-negative" @click="removeFromTeam(item)">
            <q-item-section>Исключить из команды</q-item-section>
          </q-item>
        </q-list>
      </q-menu>
    </q-chip>

    <q-btn
      v-if="canEdit && availableTeams.length"
      dense
      flat
      round
      size="sm"
      icon="add"
      @click="onAddOpen"
    >
      <HintTooltip>Добавить в команду</HintTooltip>
      <q-menu v-model="isAddOpen" anchor="bottom left" self="top left">
        <q-card class="q-pa-md column q-gutter-y-sm" style="width: 280px">
          <q-select
            v-model="newTeamId"
            dense
            emit-value
            map-options
            class="base-selector"
            label="Команда"
            :options="
              availableTeams.map((t) => ({ label: t.name, value: t.id }))
            "
          />
          <TeamRoleSelect v-model="newRoleId" :roles="roles" />
          <div class="row justify-end">
            <q-btn
              flat
              dense
              no-caps
              class="primary-btn"
              style="width: 110px"
              label="Добавить"
              :disable="!newTeamId"
              :loading="adding"
              @click="addToTeam"
            />
          </div>
        </q-card>
      </q-menu>
    </q-btn>

    <span
      v-if="!memberships.length && !(canEdit && availableTeams.length)"
      class="text-grey"
    >
      —
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

import HintTooltip from 'src/components/HintTooltip.vue';
import TeamRoleSelect from './TeamRoleSelect.vue';

import {
  addTeamMember,
  deleteTeamMember,
  ITeamRole,
  ITeamWithMembers,
  updateTeamMember,
} from '../../services/teams-api';
import { IUserTeamMembership } from '../../composables/useWorkspaceTeams';
import { useTeamNotify } from '../../composables/useTeamNotify';

const props = withDefaults(
  defineProps<{
    userId: string;
    workspaceSlug: string;
    memberships?: IUserTeamMembership[];
    teams: ITeamWithMembers[];
    roles: ITeamRole[];
    canEdit?: boolean;
  }>(),
  { memberships: () => [], canEdit: false },
);

const emits = defineEmits<{ changed: [] }>();

const { success, fail } = useTeamNotify();

const isAddOpen = ref(false);
const newTeamId = ref<string | null>(null);
const newRoleId = ref<string | null>(null);
const adding = ref(false);

const roleOptions = computed(() => [
  { label: 'Без роли', value: null as string | null },
  ...props.roles.map((r) => ({ label: r.name, value: r.id as string | null })),
]);

// Команды, в которых пользователя ещё нет.
const availableTeams = computed(() => {
  const joined = new Set(props.memberships.map((m) => m.team.id));
  return props.teams.filter((t) => !joined.has(t.id));
});

const onAddOpen = () => {
  newTeamId.value = availableTeams.value[0]?.id ?? null;
  newRoleId.value = null;
};

const addToTeam = async () => {
  if (!newTeamId.value) return;
  adding.value = true;
  try {
    await addTeamMember(
      props.workspaceSlug,
      newTeamId.value,
      props.userId,
      newRoleId.value,
    );
    isAddOpen.value = false;
    success('Пользователь добавлен в команду');
    emits('changed');
  } catch (e) {
    fail(e);
  } finally {
    adding.value = false;
  }
};

const changeRole = async (item: IUserTeamMembership, roleId: string | null) => {
  if ((item.member.role_id ?? null) === roleId) return;
  try {
    await updateTeamMember(
      props.workspaceSlug,
      item.team.id,
      props.userId,
      roleId,
    );
    emits('changed');
  } catch (e) {
    fail(e);
  }
};

const removeFromTeam = async (item: IUserTeamMembership) => {
  try {
    await deleteTeamMember(props.workspaceSlug, item.team.id, props.userId);
    success('Пользователь исключён из команды');
    emits('changed');
  } catch (e) {
    fail(e);
  }
};
</script>

<style scoped lang="scss">
.member-teams {
  max-width: 420px;
}

.team-chip {
  max-width: 260px;
  background: $color_accent_light;
  color: $color_accent;
}

.team-chip__role {
  opacity: 0.75;
  white-space: nowrap;
}
</style>
