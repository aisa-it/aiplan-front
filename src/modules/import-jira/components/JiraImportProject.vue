<template>
  <form
    class="jira-import-form"
    @submit.prevent="emit('submit')"
  >
    <h3 class="jira-import-heading">
      {{ t('importJira.selectProject') }}
    </h3>
    <v-select
      v-model="projectKey"
      v-model:menu="projectMenuOpen"
      class="jira-import-select"
      :items="projects"
      :label="t('importJira.steps.project')"
      :active="projectMenuOpen"
      :error-messages="
        showSelectionErrors && !sourceProject
          ? t('importJira.projectError')
          : undefined
      "
      :no-data-text="t('importJira.noProjects')"
      :menu-props="selectMenuProps"
      :item-title="(project) => project.name ?? project.key"
      item-value="key"
      density="compact"
      clearable
    >
      <template #item="{ props: itemProps, item }">
        <v-list-item v-bind="itemProps">
          <template #title>
            <span class="flex min-w-0 items-center gap-2">
              <JiraProjectAvatar
                :src="item.avatarUrls?.['24x24']"
                :size="24"
              />
              <span class="truncate">{{ item.name ?? item.key }}</span>
            </span>
          </template>
        </v-list-item>
      </template>
      <template #selection="{ item }">
        <span class="flex min-w-0 items-center gap-2">
          <JiraProjectAvatar
            :src="item.avatarUrls?.['24x24']"
            :size="16"
          />
          <span class="truncate">{{ item.name ?? item.key }}</span>
        </span>
      </template>
    </v-select>
    <div class="flex justify-between gap-2">
      <v-btn
        variant="outlined"
        class="jira-import-back"
        height="40"
        @click="goTo('auth')"
        >{{ t('common.actions.back') }}</v-btn
      >
      <v-btn type="submit" class="jira-import-primary" height="40">{{
        t('importJira.next')
      }}</v-btn>
    </div>
  </form>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { useJiraImport } from '../composables/useJiraImport';
import JiraProjectAvatar from './JiraProjectAvatar.vue';

const props = defineProps<{ state: ReturnType<typeof useJiraImport>; showSelectionErrors: boolean }>();
const projectMenuOpen = defineModel<boolean>('projectMenuOpen', { required: true });
const emit = defineEmits<{ submit: [] }>();
const { t } = useI18n();
const { projectKey, projects, sourceProject, goTo } = props.state;
const selectMenuProps = { contentClass: 'jira-import-select-menu' };
</script>
