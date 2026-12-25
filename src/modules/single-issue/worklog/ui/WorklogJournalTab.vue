<template>
  <div v-if="issueWorklogJournalData" class="column flex full-height">
    <q-list
      v-if="issueWorklogJournalData.activities.length"
      class="journal-list bg-activities flex-grow"
    >
      <div
        v-for="m in events"
        :key="m.id"
        class="row centered-horisontally no-wrap"
      >
        <AvatarImage
          border
          :style="'margin-right: 10px; margin-left: 10px;'"
          rounded
          :tooltip="aiplan.UserName(m.actor_detail).join(' ')"
          :text="
            [
              aiplan.UserName(m.actor_detail)[0]?.at(0),
              aiplan.UserName(m.actor_detail)[1]?.at(0),
            ].join(' ')
          "
          :image="m.actor_detail.avatar_id"
          :icon="getIcon(m.verb)"
          :member="m.actor_detail"
          @click.stop="navigateToActivityPage(m.actor_detail.id)"
        />
        <q-item dense class="base-card q-mt-sm q-mb-sm q-pa-sm bg-base">
          <q-item-section style="min-width: 0">
            <!-- всё в строке — подстановкой, без v-html: комментарий и имена
                 вводят пользователи -->
            <q-item-label class="journal-list__text">
              <strong>
                {{ aiplan.UserName(m.actor_detail).join(' ') + ' ' }}
              </strong>
              <span>{{ eventText(m) }}</span>
            </q-item-label>

            <template v-if="m.field === 'worklog_comment'">
              <div
                v-for="part in commentParts(m)"
                :key="part.key"
                class="journal-list__comment"
              >
                <div v-if="part.label" class="sub-text journal-list__label">
                  {{ part.label }}
                </div>
                <WorklogJournalComment
                  :text="part.text"
                  :expanded="expanded.has(part.key)"
                  @update:expanded="(val) => setExpanded(part.key, val)"
                />
              </div>
            </template>

            <q-item-label caption class="sub-text">{{
              formatDateTime(m.created_at)
            }}</q-item-label>
          </q-item-section>
        </q-item>
      </div>
      <q-btn
        v-if="issueWorklogJournalData.count > issueWorklogJournalData.limit"
        outline
        color="primary"
        class="secondary-btn self-center"
        no-caps
        @click="loadMore"
      >
        Загрузить ещё
      </q-btn>
    </q-list>
    <div v-else class="q-mt-lg q-mb-md q-px-sm">
      <span class="body-1 header-title-text"
        >Время на задачу ещё не списывали</span
      >
    </div>
  </div>
  <!-- Данных ещё нет (грузятся) — скелетон под габариты элемента активности.
       Пустой список — отдельная ветка выше, со своим текстом. -->
  <div v-else class="q-mt-sm q-px-sm">
    <div
      v-for="n in 3"
      :key="n"
      class="row centered-horisontally no-wrap q-mb-sm"
    >
      <q-skeleton type="circle" size="32px" class="q-mx-sm" />
      <q-skeleton type="rect" height="56px" class="col" />
    </div>
  </div>
</template>

<script setup lang="ts">
// Вкладка «Журнал работ» карточки задачи: события о записях работ — списание,
// правка, удаление, правка комментария.
// core
import { useQuasar } from 'quasar';
import { storeToRefs } from 'pinia';
import { computed, ref, watch, onMounted, onUnmounted } from 'vue';

// store
import { useSingleIssueStore } from 'stores/single-issue-store';

// utils
import aiplan from 'src/utils/aiplan';
import { formatDateTime } from 'src/utils/time';
import { setIntervalFunction } from 'src/utils/helpers';
import { getIcon } from 'src/components/activity/entityActivity';
import { HistoryEntry } from 'src/components/activity/entityActivity/types';
import {
  renderWorklog,
  workerNote,
} from 'src/components/activity/entityActivity/renders/time';

// composables
import { useUserActivityNavigation } from 'src/composables/useUserActivityNavigation';

// components
import AvatarImage from 'src/components/AvatarImage.vue';
import WorklogJournalComment from './WorklogJournalComment.vue';

interface JournalEvent extends HistoryEntry {
  id: string;
  created_at: string;
}

interface CommentPart {
  // ключ раскрытости: событие и сторона правки
  key: string;
  label: string;
  text: string;
}

const props = defineProps<{ projectid?: string }>();

const emits = defineEmits<{
  updateComponent: [];
}>();

// stores
const singleIssueStore = useSingleIssueStore();

// store to refs
const { issueData, issueWorklogJournalData, currentIssueID } =
  storeToRefs(singleIssueStore);

const { navigateToActivityPage } = useUserActivityNavigation();

// vars
const q = useQuasar();
const defaultPageSize = 25;
const morePageSize = 100;
const pageSize = ref(defaultPageSize);
const journalCycle = ref();

const events = computed<JournalEvent[]>(
  () => issueWorklogJournalData.value?.activities ?? [],
);

// Раскрытые комментарии. Журнал перечитывается по таймеру, поэтому признак
// хранится здесь по ключу события, а не в строке списка.
const expanded = ref(new Set<string>());
const setExpanded = (key: string, val: boolean) => {
  const next = new Set(expanded.value);
  if (val) next.add(key);
  else next.delete(key);
  expanded.value = next;
};

// functions
const commentText = (value: string | null) => value ?? '';

const eventText = (m: JournalEvent): string => {
  if (m.field !== 'worklog_comment')
    return renderWorklog(m) ?? 'изменил(-а) запись работ';

  const hadComment = !!commentText(m.old_value);
  const hasComment = !!commentText(m.new_value);
  let action = 'изменил(-а)';
  if (!hadComment && hasComment) action = 'добавил(-а)';
  else if (hadComment && !hasComment) action = 'убрал(-а)';
  const colon = hadComment || hasComment ? ':' : '';
  return `${action} комментарий записи работ${workerNote(m)}${colon}`;
};

// Тексты под строкой о комментарии: при правке — прежний и новый с подписями,
// при добавлении и очистке — один, без подписи.
const commentParts = (m: JournalEvent): CommentPart[] => {
  const oldText = commentText(m.old_value);
  const newText = commentText(m.new_value);
  const both = !!oldText && !!newText;
  const parts: CommentPart[] = [];
  if (oldText)
    parts.push({
      key: `${m.id}:old`,
      label: both ? 'Было' : '',
      text: oldText,
    });
  if (newText)
    parts.push({
      key: `${m.id}:new`,
      label: both ? 'Стало' : '',
      text: newText,
    });
  return parts;
};

const refresh = async () => {
  if (!singleIssueStore.isIssueDataCurrent) return;
  await singleIssueStore.getIssueActivitiesList(
    1,
    pageSize.value,
    'worklog',
    props.projectid,
  );
  emits('updateComponent');
};

const setIntervalRefresh = () => {
  journalCycle.value = setIntervalFunction(refresh);
};

const resetAndRefresh = async () => {
  clearInterval(journalCycle.value);
  await refresh();
  setIntervalRefresh();
};

const loadMore = () => {
  pageSize.value += morePageSize;
  resetAndRefresh();
};

// hooks
onMounted(async () => {
  await refresh();
  setIntervalRefresh();
});

// Другая задача в той же карточке: журнал — с начала. Перечитывается по
// приходу задачи, а не по смене выбранной: до загрузки проект ещё прежний.
watch(currentIssueID, () => {
  pageSize.value = defaultPageSize;
  expanded.value = new Set();
});

watch(
  () => issueData.value?.id,
  (id) => {
    if (id) resetAndRefresh();
  },
);

watch(
  () => q.appVisible,
  (isVisible) => {
    if (!isVisible) {
      clearInterval(journalCycle.value);
    } else {
      resetAndRefresh();
    }
  },
);

onUnmounted(() => {
  clearInterval(journalCycle.value);
});
</script>

<style scoped lang="scss">
.journal-list {
  display: flex;
  flex-direction: column;
  padding-right: 5px;
  padding-bottom: 8px;
}

.journal-list__text {
  white-space: normal;
  word-break: break-word;
}

.journal-list__comment {
  margin: 4px 0;
  padding-left: 8px;
  border-left: 2px solid $border-color;
  min-width: 0;
}

.journal-list__label {
  font-size: 12px;
  line-height: 16px;
}
</style>
