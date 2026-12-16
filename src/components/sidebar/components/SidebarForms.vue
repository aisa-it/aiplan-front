<template>
  <div v-if="compact" class="sidebar-list-title">{{ t('forms.title') }}</div>
  <div class="sidebar-list-scroll">
    <div
      v-for="form in forms"
      :key="form.slug"
      class="sidebar-form-row"
      :class="{ 'sidebar-row-active': form.slug === activeFormSlug }"
    >
      <RouterLink
        class="sidebar-form-link"
        :to="{ name: 'form-answers', params: { workspace: workspaceSlug, formSlug: form.slug } }"
        :aria-current="form.slug === activeFormSlug ? 'page' : undefined"
        @click="emit('navigate')"
      >
        <DocumentIcon color="currentColor" aria-hidden="true" />
        <span class="sidebar-project-name" :title="form.title">{{ form.title || form.slug }}</span>
      </RouterLink>
      <ActionMenu v-if="!compact" :items="formMenuItems(form)">
        <template #activator="{ props: menuProps }">
          <v-btn
            v-bind="menuProps"
            class="sidebar-row-action sidebar-more-action"
            icon
            size="x-small"
            variant="text"
            :aria-label="t('sidebar.formActions')"
            @click.stop
          >
            <span class="material-symbols-rounded sidebar-more-icon" aria-hidden="true">more_horiz</span>
          </v-btn>
        </template>
      </ActionMenu>
    </div>
  </div>
  <RouterLink
    v-if="workspaceSlug"
    class="sidebar-list-footer"
    :to="{ name: 'forms', params: { workspace: workspaceSlug } }"
    @click="emit('navigate')"
  >
    {{ t('sidebar.allForms') }}
  </RouterLink>
</template>

<script setup lang="ts">
import type { DtoFormLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { storeToRefs } from 'pinia';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

import DocumentIcon from '@/components/icons/DocumentIcon.vue';
import EditIcon from '@/components/icons/EditIcon.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import ActionMenu from '@/components/menus/ActionMenu.vue';
import { useFormManagement } from '@/modules/forms/composables/useFormManagement';
import { useWorkspaceStore } from '@/stores/workspace-store';
import BinIcon from '../icons/BinIcon.vue';

defineProps<{ compact?: boolean }>();
const emit = defineEmits<{ navigate: [] }>();
const { t } = useI18n();
const route = useRoute();
const { currentWorkspaceSlug: workspaceSlug, workspaceSummary } = storeToRefs(useWorkspaceStore());
const { openFormEditor, requestDeleteForm, copyFormLink } = useFormManagement();

const forms = computed(() => workspaceSlug.value
  ? (workspaceSummary.value?.forms ?? []).filter(
      (form): form is DtoFormLight & { slug: string } => Boolean(form.slug),
    )
  : [],
);
const activeFormSlug = computed(() =>
  route.name === 'form-answers' && route.params.workspace === workspaceSlug.value
    ? route.params.formSlug
    : undefined,
);

function formMenuItems(form: DtoFormLight & { slug: string }) {
  return [
    {
      label: t('sidebar.editForm'),
      icon: EditIcon,
      onClick: () => {
        openFormEditor(form.slug);
        emit('navigate');
      },
    },
    {
      label: t('forms.copyLink'),
      icon: LinkIcon,
      onClick: () => void copyFormLink(form.slug),
    },
    {
      label: t('sidebar.deleteForm'),
      icon: BinIcon,
      onClick: () => {
        requestDeleteForm(form);
        emit('navigate');
      },
    },
  ];
}
</script>
