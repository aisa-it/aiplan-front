<template>
  <ActionMenu :items="items">
    <template #activator="{ props: menuProps }">
      <button
        v-bind="menuProps"
        type="button"
        class="aidoc-actions-trigger"
        :aria-label="t('aidoc.actions')"
        @pointerdown.stop
        @click.stop
      >
        <span class="material-symbols-rounded" aria-hidden="true">more_horiz</span>
      </button>
    </template>
  </ActionMenu>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BellIcon from '@/components/icons/BellIcon.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import ParentIcon from '@/components/icons/ParentIcon.vue';
import ActionMenu from '@/components/menus/ActionMenu.vue';

const props = defineProps<{ kind: 'favorites' | 'docs' | 'document' }>();
const emit = defineEmits<{
  'copy-link': [];
  'open-notifications': [];
  'open-hierarchy': [];
  'open-watchers': [];
  'open-access-rights': [];
}>();
const { t } = useI18n();

const items = computed(() => {
  const notifications = {
    label: t('sidebar.notificationSettings'),
    icon: BellIcon,
    onClick: () => emit('open-notifications'),
  };
  switch (props.kind) {
    case 'favorites':
      return [notifications];
    case 'docs':
      return [notifications, {
        label: t('aidoc.changeHierarchy'),
        icon: ParentIcon,
        onClick: () => emit('open-hierarchy'),
      }];
    case 'document':
      return [
        { label: t('aidoc.accessRights'), icon: 'manage_accounts', onClick: () => emit('open-access-rights') },
        { label: t('aidoc.watchers'), icon: 'visibility', onClick: () => emit('open-watchers') },
        { label: t('sidebar.copyLink'), icon: LinkIcon, onClick: () => emit('copy-link') },
      ];
  }
});
</script>

<style scoped>
.aidoc-actions-trigger {
  display: grid;
  place-items: center;
  flex: none;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  color: rgba(var(--v-theme-text), .7);
}
.aidoc-actions-trigger:hover,
.aidoc-actions-trigger[aria-expanded='true'] {
  background: rgba(var(--v-theme-on-background), .05);
}
.aidoc-actions-trigger .material-symbols-rounded { font-size: 16px; }
</style>
