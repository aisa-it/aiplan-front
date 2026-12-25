<template>
  <div class="issue-list">
    <GroupedTables
      v-if="!isKanbanEnabled && issuesStore.groupedIssueList?.length"
      :issues="issuesStore.groupedIssueList"
      :group-by="issuesStore.groupByIssues"
      :context-type="contextType"
      @refresh-table="
        (index, pagination, isFullUpdate, entity) =>
          refreshTable(index, pagination, isFullUpdate, entity)
      "
      @open-preview="
        (issue, index, pagination, entity) =>
          openPreview(issue, index, pagination, entity)
      "
      @open-issue="
        (id, issue) =>
          openIssue(
            id,
            issue.project_detail?.identifier ??
              (route.params.project as string),
          )
      "
    />
    <GroupedBoard
      v-if="isKanbanEnabled && issuesStore.groupedIssueList?.length"
      :issues="issuesStore.groupedIssueList"
      :group-by="issuesStore.groupByIssues"
      :context-type="contextType"
      @refresh-card="
        (index, pagination, entity) =>
          refreshTable(index, pagination, false, entity)
      "
      @open-preview="
        (issue, index, pagination, entity) =>
          openPreview(issue, index, pagination, entity)
      "
      @open-issue="
        (id, issue) =>
          openIssue(
            id,
            issue.project_detail?.identifier ??
              (route.params.project as string),
          )
      "
    />
    <div
      v-if="!issuesStore.groupedIssueList?.length"
      class="column flex-center"
      style="width: 100%; height: calc(100vh - 200px)"
    >
      <DocumentIcon :width="56" :height="56" />
      <h6>Нет задач</h6>
    </div>
    <IssuePreview
      v-model="isPreview"
      @refresh="refreshByPreview"
      @open="openIssue"
      @close="closePreview"
    />
  </div>
</template>

<script setup lang="ts">
// core
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { Screen } from 'quasar';
import { storeToRefs } from 'pinia';
import { useRoute } from 'vue-router';

// stores
import { useIssuesStore } from 'src/stores/issues-store';

// components
import { useGroupedIssues } from '../composables/useGroupedIssues';

// utils
import GroupedTables from './table-view/GroupedTables.vue';
import GroupedBoard from './board-view/GroupedBoard.vue';
import DocumentIcon from 'src/components/icons/DocumentIcon.vue';
import IssuePreview from 'src/modules/single-issue/preview-issue/ui/IssuePreview.vue';
import { useSingleIssueStore } from 'src/stores/single-issue-store';
import { useUserStore } from 'src/stores/user-store';

import { useIssueContext } from '../composables/useIssueContext';
import { DtoIssue } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { DEF_ROWS_PER_PAGE } from 'src/constants/constants';

const props = defineProps<{
  contextType: 'project' | 'sprint';
}>();

const emits = defineEmits<{
  refreshIssues: [issues: DtoIssue[]];
  openPreview: [];
  closePreview: [];
}>();

const { contextProps, issuesLoader, isKanbanEnabled, updateProps } =
  useIssueContext(props.contextType);

const { getGroupedIssues, getCurrentTable, parsePagination } = useGroupedIssues(
  props.contextType,
);

const issuesStore = useIssuesStore();

const singleIssueStore = useSingleIssueStore();

const {
  currentIssueID,
  isPreview,
  issueCommentsData,
  issueActivitiesData,
  issueWorklogJournalData,
  issueData,
} = storeToRefs(singleIssueStore);
const { user } = storeToRefs(useUserStore());

const route = useRoute();

const isMobile = computed(() => Screen.width <= 1200);

// TODO типизировать
const refreshReviewInfo = ref<{
  index: number | null;
  pagination?: any;
  entity?: any;
}>({
  index: null,
  pagination: undefined,
  entity: undefined,
});
// TODO типизировать
async function refreshTable(
  index: number,
  pagination: any,
  isFullUpdate: boolean,
  entity: any,
) {
  if (isFullUpdate === false) {
    return await getCurrentTable(index, pagination, entity);
  }

  if (isKanbanEnabled.value === false) {
    let props = JSON.parse(JSON.stringify(contextProps.value));
    props.page_size = pagination.limit;
    props.filters.order_by = pagination.order_by;
    props.filters.orderDesc = pagination.desc;

    await updateProps(props);
  }

  return await load();
}

async function load() {
  issuesLoader.value = true;

  await getGroupedIssues();

  issuesLoader.value = false;

  emits('refreshIssues', issuesStore.groupedIssueList);
}

async function openIssue(id: string, project: string) {
  isPreview.value = false;

  singleIssueStore.openIssue(
    id,
    user.value.theme?.open_in_new ? '_blank' : '_self',
    project,
  );
}

async function openPreview(
  issue: DtoIssue,
  index?: number,
  pagination?: any,
  entity?: any,
) {
  if (!route.params.workspace || !(issue.project ?? route.params.project))
    return;

  const id = String(issue.sequence_id);
  if (isMobile.value) {
    openIssue(
      id,
      issue.project_detail?.identifier ?? (route.params.project as string),
    );
    return;
  }
  // Та же задача уже в превью. Сверка по UUID: номер совпадает у задач
  // разных проектов, в поиске по нескольким проектам они рядом.
  if (isPreview.value && issueData.value?.id === issue.id) return;
  isPreview.value = false;
  issueCommentsData.value = undefined;
  issueActivitiesData.value = undefined;
  issueWorklogJournalData.value = undefined;
  currentIssueID.value = id;

  await singleIssueStore.getIssueData(
    route.params.workspace as string,
    issue.project_detail?.identifier ?? (route.params.project as string),
  );

  Object.assign(refreshReviewInfo.value, { index, pagination, entity });

  emits('openPreview');
  isPreview.value = true;
}

async function closePreview() {
  emits('closePreview');
  if (!isPreview.value) return;
  isPreview.value = false;
  currentIssueID.value = '';
}

function getRefreshReviewInfo(sequenceIdStr: string): void {
  const groups = issuesStore.groupedIssueList;
  if (!groups) return;

  const targetSequenceId = Number(sequenceIdStr);
  if (isNaN(targetSequenceId)) return;

  for (let groupIndex = 0; groupIndex < groups.length; groupIndex++) {
    const group = groups[groupIndex];
    if (!group.issues || group.issues.length === 0) continue;

    const issueExists = group.issues.some(
      (issue) => issue.sequence_id === targetSequenceId,
    );
    if (issueExists) {
      refreshReviewInfo.value = {
        index: groupIndex,
        pagination: parsePagination({
          page: 1,
          rowsNumber: 0,
          sortBy: isKanbanEnabled.value
            ? 'sequence_id'
            : ((contextProps.value?.filters?.order_by as string) ??
              'sequence_id'),
          descending: isKanbanEnabled.value
            ? true
            : ((contextProps.value?.filters?.orderDesc as boolean) ?? false),
          rowsPerPage: contextProps.value?.page_size ?? DEF_ROWS_PER_PAGE,
        }),
        entity: group.entity,
      };
      break;
    }
  }
}

async function refreshByPreview(isFullUpdate = false) {
  if (currentIssueID.value) {
    getRefreshReviewInfo(currentIssueID.value);

    if (isKanbanEnabled.value) {
      delete refreshReviewInfo.value.pagination.group_by;
    }

    await refreshTable(
      refreshReviewInfo.value.index,
      refreshReviewInfo.value.pagination,
      isFullUpdate,
      refreshReviewInfo.value.entity,
    );

    // Обновление новой группы статуса (иначе задача не появится в таблице до перезагрузки).
    if (issuesStore.groupByIssues === 'state' && !isFullUpdate) {
      const nextStateDetail = issueData.value?.state_detail;
      const currentEntity = refreshReviewInfo.value.entity;
      const isSame = (entity: any) => {
        if (!entity || !nextStateDetail) return false;
        if (entity?.id != null && nextStateDetail?.id != null) {
          return entity.id === nextStateDetail.id;
        }
        if (entity?.name && nextStateDetail?.name) {
          if (entity.name !== nextStateDetail.name) return false;
          if (entity?.color && nextStateDetail?.color) {
            return entity.color === nextStateDetail.color;
          }
          return true;
        }
        return entity === nextStateDetail;
      };

      if (nextStateDetail && !isSame(currentEntity)) {
        const groups = issuesStore.groupedIssueList as any[];
        const targetGroup = groups.find((g) => isSame(g?.entity));
        const targetIndex = targetGroup ? groups.indexOf(targetGroup) : -1;

        await refreshTable(
          targetIndex,
          refreshReviewInfo.value.pagination,
          false,
          targetGroup?.entity ?? nextStateDetail,
        );
      }
    }
  }
}

watch(isMobile, () => {
  if (isMobile.value) closePreview();
});

onBeforeUnmount(() => {
  closePreview();
});
</script>
