<template>
  <div class="q-py-md">
    <div class="row items-center justify-between q-mb-md">
      <div class="q-table__title">Роли</div>
      <q-btn
        v-if="canEdit"
        class="secondary-btn"
        no-caps
        label="Создать"
        @click="openRole(null)"
      />
    </div>

    <div style="position: relative; min-height: 200px">
      <q-inner-loading :showing="loading" style="z-index: 999">
        <DefaultLoader />
      </q-inner-loading>

      <div v-if="!roles.length && !loading" class="text-grey q-mt-md">
        Ролей пока нет. Роль — подпись участника в команде (например,
        «Разработчик» или «Аналитик»), назначается во вкладке «Пользователи» или
        в настройках команды.
      </div>

      <div
        v-for="role in roles"
        :key="role.id"
        class="q-pa-md q-mb-sm rounded-borders row items-center no-wrap bordered-table"
      >
        <div class="col">
          <h6
            class="font-medium q-ma-none word-wrap"
            style="margin: 0 !important"
          >
            {{ role.name }}
          </h6>
          <div class="text-caption text-grey">
            Назначена: {{ usage.get(role.id) ?? 0 }}
          </div>
        </div>

        <div v-if="canEdit" class="row no-wrap q-ml-auto">
          <q-btn dense flat @click="openRole(role)">
            <EditIcon :width="18" :height="18" />
            <HintTooltip>Переименовать</HintTooltip>
          </q-btn>
          <q-btn dense flat @click="confirmDelete(role)">
            <BinIcon :width="18" :height="18" color="#DC3E3E" />
            <HintTooltip>Удалить</HintTooltip>
          </q-btn>
        </div>
      </div>
    </div>

    <NameDialog
      v-model="isRoleOpen"
      :title="selectedRole ? 'Переименование роли' : 'Новая роль'"
      label="Название роли"
      :initial-name="selectedRole?.name ?? ''"
      :submit-label="selectedRole ? 'Сохранить' : 'Создать'"
      :saving="saving"
      @submit="saveRole"
    />

    <ConfirmDeleteDialog
      v-model="isDeleteOpen"
      title="Удаление роли"
      @confirm="handleDelete"
    >
      Удалить роль <b>{{ selectedRole?.name }}</b
      >?
      <template v-if="usage.get(selectedRole?.id ?? '')">
        Её носят участники команд ({{ usage.get(selectedRole?.id ?? '') }}) —
        они останутся в командах без роли.
      </template>
    </ConfirmDeleteDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { DtoWorkspace } from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { useRolesStore } from 'src/stores/roles-store';

import DefaultLoader from 'src/components/loaders/DefaultLoader.vue';
import EditIcon from 'src/components/icons/EditIcon.vue';
import BinIcon from 'src/components/icons/BinIcon.vue';
import HintTooltip from 'src/components/HintTooltip.vue';
import NameDialog from '../dialogs/NameDialog.vue';
import ConfirmDeleteDialog from '../dialogs/ConfirmDeleteDialog.vue';

import {
  createTeamRole,
  deleteTeamRole,
  ITeamRole,
  updateTeamRole,
} from '../../services/teams-api';
import { useWorkspaceTeams } from '../../composables/useWorkspaceTeams';
import { useTeamNotify } from '../../composables/useTeamNotify';

const props = defineProps<{
  currentWsInfo: DtoWorkspace;
  currentWsSlug: string;
  isInAdminPanel?: boolean;
}>();

const rolesStore = useRolesStore();
const { success, fail } = useTeamNotify();
// Составы команд нужны, чтобы показать, сколько раз назначена роль.
const { teams, roles, loading, load, loadRoles } = useWorkspaceTeams();

const canEdit = computed(() =>
  rolesStore.hasPermissionByWorkspace(props.currentWsInfo, 'ws-settings'),
);

const usage = computed(() => {
  const map = new Map<string, number>();
  for (const team of teams.value) {
    for (const m of team.members ?? []) {
      if (m.role_id) map.set(m.role_id, (map.get(m.role_id) ?? 0) + 1);
    }
  }
  return map;
});

const selectedRole = ref<ITeamRole | null>(null);
const isRoleOpen = ref(false);
const isDeleteOpen = ref(false);
const saving = ref(false);

const openRole = (role: ITeamRole | null) => {
  selectedRole.value = role;
  isRoleOpen.value = true;
};

const confirmDelete = (role: ITeamRole) => {
  selectedRole.value = role;
  isDeleteOpen.value = true;
};

const saveRole = async (name: string) => {
  saving.value = true;
  try {
    if (selectedRole.value) {
      await updateTeamRole(props.currentWsSlug, selectedRole.value.id, name);
      success('Роль переименована');
    } else {
      await createTeamRole(props.currentWsSlug, name);
      success('Роль создана');
    }
    isRoleOpen.value = false;
    await loadRoles(props.currentWsSlug);
  } catch (e) {
    fail(e);
  } finally {
    saving.value = false;
  }
};

const handleDelete = async () => {
  if (!selectedRole.value) return;
  try {
    await deleteTeamRole(props.currentWsSlug, selectedRole.value.id);
    success('Роль удалена');
  } catch (e) {
    fail(e);
  }
  // удаление роли снимает её с участников — перечитываем и составы
  await load(props.currentWsSlug);
};

onMounted(() => load(props.currentWsSlug));
</script>
