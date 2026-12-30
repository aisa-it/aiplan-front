<template>
  <UserMultiSelect
    v-model="selected" :label="label" :disabled="disabled" :saving="saving" class="issue-project-member-select"
    :load-options="loadOptions" :current-user="currentMember" :name-for-user="userName"
    :menu-props="{ maxWidth: 250 }" wrap-option-labels
  />
</template>

<script setup lang="ts">
import { shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DtoProjectMemberLight, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import UserMultiSelect from '@/components/selects/UserMultiSelect.vue';
import {
  MEMBER_PAGE_SIZE,
  nextMemberOffset,
  projectMemberName,
  projectMemberOption,
} from '@/modules/project-settings/model/project-control-members';
import { ProjectService } from '@/services/project.service';
import { useUserStore } from '@/stores/user-store';

const props = defineProps<{
  workspaceSlug: string;
  projectId: string;
  label: string;
  assignees?: boolean;
  disabled?: boolean;
  saving?: boolean;
}>();
const selected = defineModel<DtoUserLight[]>({ required: true });
const userStore = useUserStore();
const { t } = useI18n();
const currentMember = shallowRef<DtoUserLight>();
const userName = (user: DtoUserLight) => projectMemberName(user, t('common.states.blocked'));

function eligibleUsers(member: DtoProjectMemberLight) {
  if (props.assignees && (member.role ?? 0) <= 5) return [];
  return projectMemberOption(member).flatMap(({ id, user }) =>
    user && user.is_active !== false ? [{ ...user, id }] : [],
  );
}

async function loadOptions(query: string, offset: number, signal: AbortSignal) {
  const { result, count, currentMembership } = await ProjectService.getProjectMembers(
    props.workspaceSlug, props.projectId,
    { offset, limit: MEMBER_PAGE_SIZE, search_query: query || undefined, order_by: 'id', desc: false },
    signal,
  );
  const items = result.flatMap(eligibleUsers);
  if (!signal.aborted && offset === 0 && !query) {
    const currentId = userStore.user?.id;
    const ownOption = currentMembership ? eligibleUsers(currentMembership)[0] : undefined;
    currentMember.value = ownOption?.id === currentId ? ownOption : items.find(({ id }) => id === currentId);
  }
  return { items, nextOffset: nextMemberOffset(offset, result.length, count) };
}
</script>

<style scoped>
.issue-project-member-select :deep(.v-field__clearable .v-icon),
.issue-project-member-select :deep(.v-autocomplete__menu-icon) {
  font-size: 18px;
}
</style>
