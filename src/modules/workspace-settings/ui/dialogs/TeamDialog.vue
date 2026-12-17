<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emits('update:modelValue', $event)"
    @show="onShow"
  >
    <q-card class="team-dialog">
      <q-card-section class="row items-center q-pb-none">
        <div class="text-h6">
          {{ current ? 'Настройки команды' : 'Новая команда' }}
        </div>
        <q-space />
        <q-btn icon="close" flat round dense v-close-popup />
      </q-card-section>

      <q-card-section>
        <q-form class="column q-gutter-y-sm" @submit="saveTeam">
          <q-input
            v-model="name"
            class="base-input"
            label="Название"
            dense
            autofocus
            :readonly="!canEdit"
            :maxlength="NAME_MAX_LENGTH"
            :rules="[(val) => !!val?.trim() || 'Введите название']"
            lazy-rules
          />
          <WorkspaceMemberSelect
            v-model="lead"
            :workspace-slug="workspaceSlug"
            label="Руководитель"
            :clearable="canEdit"
            :readonly="!canEdit"
          />
          <div v-if="canEdit" class="row justify-end">
            <q-btn
              flat
              dense
              no-caps
              class="primary-btn"
              style="width: 110px"
              type="submit"
              :label="current ? 'Сохранить' : 'Создать'"
              :disable="!name.trim() || !isDirty"
              :loading="savingTeam"
            />
          </div>
        </q-form>
      </q-card-section>

      <template v-if="current">
        <q-separator />
        <q-card-section class="q-pb-none">
          <div class="text-subtitle1 q-mb-sm">
            Участники ({{ current.members.length }})
          </div>

          <div v-if="canEdit" class="row items-start q-col-gutter-sm q-mb-md">
            <WorkspaceMemberSelect
              v-model="newMember"
              class="col-12 col-sm-6"
              :workspace-slug="workspaceSlug"
              :exclude-ids="memberIds"
              label="Добавить участника"
            />
            <TeamRoleSelect
              v-model="newMemberRole"
              class="col"
              :roles="roles"
            />
            <div class="col-auto">
              <q-btn
                flat
                dense
                no-caps
                class="secondary-btn"
                label="Добавить"
                style="height: 40px"
                :disable="!newMember"
                :loading="addingMember"
                @click="addMember"
              />
            </div>
          </div>
        </q-card-section>

        <q-card-section class="q-pt-none members-list">
          <div
            v-if="!current.members.length"
            class="text-grey q-py-md text-center"
          >
            В команде пока никого нет
          </div>
          <div
            v-for="m in current.members"
            :key="m.id"
            class="row items-center no-wrap q-py-xs member-row"
          >
            <AvatarImage
              class="q-mr-sm"
              :text="userInitials(m.member_detail)"
              :image="m.member_detail?.avatar_id"
              :member="m.member_detail"
            />
            <div class="col ellipsis">
              {{ userLabel(m.member_detail) }}
              <q-badge
                v-if="m.member_id === current.lead_id"
                class="user-badge lead-badge q-ml-xs"
              >
                Руководитель
              </q-badge>
            </div>
            <TeamRoleSelect
              class="role-select q-mx-sm"
              :model-value="m.role_id"
              :roles="roles"
              label=""
              :disable="!canEdit"
              @update:model-value="(roleId) => changeRole(m, roleId)"
            />
            <q-btn v-if="canEdit" dense flat @click="removeMember(m)">
              <BinIcon :width="18" :height="18" color="#DC3E3E" />
              <HintTooltip>Исключить из команды</HintTooltip>
            </q-btn>
          </div>
        </q-card-section>
      </template>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

import AvatarImage from 'src/components/AvatarImage.vue';
import BinIcon from 'src/components/icons/BinIcon.vue';
import HintTooltip from 'src/components/HintTooltip.vue';
import WorkspaceMemberSelect from '../components/WorkspaceMemberSelect.vue';
import TeamRoleSelect from '../components/TeamRoleSelect.vue';

import {
  addTeamMember,
  createTeam,
  deleteTeamMember,
  ITeamMember,
  ITeamRole,
  ITeamWithMembers,
  updateTeam,
  updateTeamMember,
} from '../../services/teams-api';
import { useTeamNotify } from '../../composables/useTeamNotify';
import { NAME_MAX_LENGTH } from '../../constants/teams';
import { userInitials, userLabel } from '../../utils/user-label';

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    workspaceSlug: string;
    // null — создание новой команды
    team: ITeamWithMembers | null;
    roles: ITeamRole[];
    canEdit?: boolean;
  }>(),
  { canEdit: true },
);

const emits = defineEmits<{
  'update:modelValue': [value: boolean];
  // состав или свойства команды изменились — родитель перечитывает список
  changed: [];
}>();

const { success, fail } = useTeamNotify();

// Команда, с которой работает диалог. После создания сюда кладётся новая,
// чтобы сразу набрать состав, не открывая диалог заново.
const current = ref<ITeamWithMembers | null>(null);
const name = ref('');
const lead = ref<DtoUserLight | null>(null);
const savingTeam = ref(false);

const newMember = ref<DtoUserLight | null>(null);
const newMemberRole = ref<string | null>(null);
const addingMember = ref(false);

const memberIds = computed(
  () => current.value?.members.map((m) => m.member_id) ?? [],
);

const isDirty = computed(() => {
  if (!current.value) return true;
  return (
    name.value.trim() !== current.value.name ||
    (lead.value?.id ?? null) !== current.value.lead_id
  );
});

const onShow = () => {
  current.value = props.team
    ? { ...props.team, members: [...(props.team.members ?? [])] }
    : null;
  name.value = current.value?.name ?? '';
  lead.value = current.value?.lead_detail ?? null;
  newMember.value = null;
  newMemberRole.value = null;
};

const saveTeam = async () => {
  const data = { name: name.value.trim(), lead_id: lead.value?.id ?? null };
  savingTeam.value = true;
  try {
    if (current.value) {
      const team = await updateTeam(
        props.workspaceSlug,
        current.value.id,
        data,
      );
      current.value = { ...team, members: current.value.members };
      success('Команда сохранена');
    } else {
      const team = await createTeam(props.workspaceSlug, data);
      current.value = { ...team, members: [] };
      success('Команда создана');
    }
    emits('changed');
  } catch (e) {
    fail(e);
  } finally {
    savingTeam.value = false;
  }
};

const addMember = async () => {
  if (!current.value || !newMember.value?.id) return;
  addingMember.value = true;
  try {
    const member = await addTeamMember(
      props.workspaceSlug,
      current.value.id,
      newMember.value.id,
      newMemberRole.value,
    );
    current.value.members.push(member);
    newMember.value = null;
    emits('changed');
  } catch (e) {
    fail(e);
  } finally {
    addingMember.value = false;
  }
};

const changeRole = async (m: ITeamMember, roleId: string | null) => {
  if (!current.value) return;
  try {
    const updated = await updateTeamMember(
      props.workspaceSlug,
      current.value.id,
      m.member_id,
      roleId,
    );
    const list = current.value.members;
    list.splice(list.indexOf(m), 1, updated);
    emits('changed');
  } catch (e) {
    fail(e);
  }
};

const removeMember = async (m: ITeamMember) => {
  if (!current.value) return;
  try {
    await deleteTeamMember(props.workspaceSlug, current.value.id, m.member_id);
    current.value.members = current.value.members.filter((x) => x !== m);
    emits('changed');
  } catch (e) {
    fail(e);
  }
};
</script>

<style scoped lang="scss">
.team-dialog {
  width: min(640px, 95vw);
  max-width: 95vw;
  border-radius: 12px;
}

.members-list {
  max-height: 50vh;
  overflow-y: auto;
}

.role-select {
  width: 200px;
  flex-shrink: 0;
}

.lead-badge {
  background: $color_accent_light;
  color: $color_accent;
}
</style>
