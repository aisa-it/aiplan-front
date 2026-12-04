<template>
  <form
    class="jira-import-form jira-import-settings"
    @submit.prevent="emit('submit')"
  >
    <template v-if="linkTypes.length">
      <h3 class="jira-import-heading">
        {{ t('importJira.settings.blocking') }}
      </h3>
      <v-select
        v-model="blockLinkId"
        class="jira-import-select"
        :items="linkTypes"
        :label="t('importJira.settings.blockingField')"
        :error-messages="
          showSelectionErrors && !blockLinkId
            ? t('importJira.settings.blockingError')
            : undefined
        "
        :disabled="pending"
        :menu-props="selectMenuProps"
        item-title="name"
        item-value="id"
        density="compact"
        clearable
      />
      <h3 class="jira-import-heading">
        {{ t('importJira.settings.related') }}
      </h3>
      <v-select
        v-model="relatesLinkIds"
        class="jira-import-select"
        :items="linkTypes"
        :label="t('importJira.settings.relatedField')"
        :disabled="pending"
        :menu-props="selectMenuProps"
        item-title="name"
        item-value="id"
        density="compact"
        multiple
        clearable
      >
        <template #item="{ props: itemProps }">
          <v-list-item v-bind="itemProps" role="option" />
        </template>
      </v-select>
    </template>
    <template v-if="priorities.length">
      <h3 class="jira-import-heading">
        {{ t('importJira.settings.priorities') }}
      </h3>
      <div
        v-for="key in jiraPriorityKeys"
        :key="key"
        class="jira-import-priority"
      >
        <span class="jira-import-priority-caption">{{
          t(`importJira.settings.priority.${key}`)
        }}</span>
        <v-select
          v-model="priorityMapping[key]"
          class="jira-import-select"
          :items="priorities"
          :label="
            t(
              width <= 480
                ? `importJira.settings.priority.${key}`
                : 'importJira.settings.selectPriority',
            )
          "
          :aria-label="t(`importJira.settings.priority.${key}`)"
          :error-messages="
            showSelectionErrors && !priorityMapping[key]
              ? t('importJira.settings.priorityError')
              : undefined
          "
          :disabled="pending"
          :menu-props="selectMenuProps"
          item-title="name"
          item-value="id"
          density="compact"
          clearable
        >
          <template #item="{ props: itemProps, item }">
            <v-list-item v-bind="itemProps">
              <template #title>
                <span class="flex min-w-0 items-center gap-2">
                  <v-avatar
                    v-if="item.iconUrl"
                    :image="item.iconUrl"
                    size="24"
                  />
                  <span class="truncate">{{ item.name }}</span>
                </span>
              </template>
            </v-list-item>
          </template>
          <template #selection="{ item }">
            <span class="flex min-w-0 items-center gap-2">
              <v-avatar
                v-if="item.iconUrl"
                :image="item.iconUrl"
                size="16"
              />
              <span class="truncate">{{ item.name }}</span>
            </span>
          </template>
        </v-select>
      </div>
    </template>
    <v-alert
      v-if="submitError"
      class="mb-3"
      type="error"
      variant="tonal"
      density="compact"
    >
      {{ t('importJira.settings.error') }}
    </v-alert>
    <div
      v-if="alreadyRunning"
      class="mb-3 flex flex-wrap items-center gap-2"
      role="status"
    >
      {{ t('importJira.settings.alreadyRunning') }}
      <v-btn variant="text" color="primary" @click="goTo('auth')">{{
        t('importJira.history.back')
      }}</v-btn>
    </div>
    <div class="flex justify-between gap-2">
      <v-btn
        variant="outlined"
        class="jira-import-back"
        height="40"
        :disabled="pending"
        @click="goTo('workspace')"
      >
        {{ t('common.actions.back') }}
      </v-btn>
      <v-btn
        type="submit"
        class="jira-import-primary"
        height="40"
        :loading="pending"
      >
        {{
          t(
            width <= 480
              ? 'importJira.settings.startShort'
              : 'importJira.settings.start',
          )
        }}
      </v-btn>
    </div>
  </form>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useDisplay } from 'vuetify';
import type { useJiraImport } from '../composables/useJiraImport';
import { jiraPriorityKeys } from '../model/jira-import';

const props = defineProps<{ state: ReturnType<typeof useJiraImport>; showSelectionErrors: boolean }>();
const emit = defineEmits<{ submit: [] }>();
const { t } = useI18n();
const { width } = useDisplay();
const { linkTypes, blockLinkId, relatesLinkIds, priorities, priorityMapping, pending, submitError, alreadyRunning, goTo } = props.state;
const selectMenuProps = { contentClass: 'jira-import-select-menu' };
</script>
