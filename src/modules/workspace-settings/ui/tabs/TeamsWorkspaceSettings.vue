<template>
  <div class="q-py-md">
    <div class="row items-center justify-between q-mb-md">
      <div class="q-table__title">Команды</div>
      <q-btn
        v-if="canEdit"
        class="secondary-btn"
        no-caps
        label="Создать"
        @click="openTeam(null)"
      />
    </div>

    <div style="position: relative; min-height: 200px">
      <q-inner-loading :showing="loading" style="z-index: 999">
        <DefaultLoader />
      </q-inner-loading>

      <div v-if="!teams.length && !loading" class="text-grey q-mt-md">
        Команд пока нет. Команда объединяет участников пространства: у неё есть
        руководитель, а у каждого участника — роль.
      </div>

      <div
        v-for="team in teams"
        :key="team.id"
        class="q-pa-md q-mb-sm rounded-borders row items-center no-wrap bordered-table"
      >
        <div class="col cursor-pointer" @click="openTeam(team)">
          <h6
            class="font-medium q-ma-none word-wrap"
            style="margin: 0 !important"
          >
            {{ team.name }}
          </h6>
          <div class="text-caption text-grey">
            Руководитель: {{ userLabel(team.lead_detail) || 'не назначен' }} ·
            Участников: {{ team.members?.length ?? 0 }}
          </div>
        </div>

        <div class="row no-wrap q-ml-auto">
          <q-btn dense flat @click="openTeam(team)">
            <EditIcon :width="18" :height="18" />
            <HintTooltip>
              {{ canEdit ? 'Настройки команды' : 'Состав команды' }}
            </HintTooltip>
          </q-btn>
          <q-btn v-if="canEdit" dense flat @click="confirmDelete(team)">
            <BinIcon :width="18" :height="18" color="#DC3E3E" />
            <HintTooltip>Удалить</HintTooltip>
          </q-btn>
        </div>
      </div>
    </div>

    <TeamDialog
      v-model="isTeamOpen"
      :workspace-slug="currentWsSlug"
      :team="selectedTeam"
      :roles="roles"
      :can-edit="canEdit"
      @changed="loadTeams(currentWsSlug)"
    />

    <ConfirmDeleteDialog
      v-model="isDeleteOpen"
      title="Удаление команды"
      @confirm="handleDelete"
    >
      Удалить команду <b>{{ selectedTeam?.name }}</b
      >? Участники останутся в пространстве, удалится только состав команды.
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
import TeamDialog from '../dialogs/TeamDialog.vue';
import ConfirmDeleteDialog from '../dialogs/ConfirmDeleteDialog.vue';

import { deleteTeam, ITeamWithMembers } from '../../services/teams-api';
import { useWorkspaceTeams } from '../../composables/useWorkspaceTeams';
import { useTeamNotify } from '../../composables/useTeamNotify';
import { userLabel } from '../../utils/user-label';

const props = defineProps<{
  currentWsInfo: DtoWorkspace;
  currentWsSlug: string;
  isInAdminPanel?: boolean;
}>();

const rolesStore = useRolesStore();
const { success, fail } = useTeamNotify();
const { teams, roles, loading, load, loadTeams } = useWorkspaceTeams();

const canEdit = computed(() =>
  rolesStore.hasPermissionByWorkspace(props.currentWsInfo, 'ws-settings'),
);

const selectedTeam = ref<ITeamWithMembers | null>(null);
const isTeamOpen = ref(false);
const isDeleteOpen = ref(false);

const openTeam = (team: ITeamWithMembers | null) => {
  selectedTeam.value = team;
  isTeamOpen.value = true;
};

const confirmDelete = (team: ITeamWithMembers) => {
  selectedTeam.value = team;
  isDeleteOpen.value = true;
};

const handleDelete = async () => {
  if (!selectedTeam.value) return;
  try {
    await deleteTeam(props.currentWsSlug, selectedTeam.value.id);
    success('Команда удалена');
  } catch (e) {
    fail(e);
  }
  await loadTeams(props.currentWsSlug);
};

onMounted(() => load(props.currentWsSlug));
</script>
