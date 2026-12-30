<template>
  <CursorActionMenu v-model="open" :target="position" :items="items" />
</template>

<script setup lang="ts">
import type { DtoIssueWithCount } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import CursorActionMenu from '@/components/menus/CursorActionMenu.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import OpenNewTabIcon from '@/components/icons/OpenNewTabIcon.vue';
import OpenNewWindowIcon from '@/components/icons/OpenNewWindowIcon.vue';
import { toast } from '@/modules/toast';
import { useIssueNavigation } from '../composables/useIssueNavigation';

const { t } = useI18n();
const router = useRouter();
const { routeFor } = useIssueNavigation();
const open = ref(false);
const position = ref<[number, number]>();
const href = ref('');
const shareHref = ref('');
const items = computed(() => [
  { label: t('issues.actions.copyLink'), icon: LinkIcon, onClick: copyLink },
  { label: t('common.actions.openNewTab'), icon: OpenNewTabIcon,
    onClick: () => window.open(href.value, '_blank', 'noopener') },
  { label: t('common.actions.openNewWindow'), icon: OpenNewWindowIcon,
    onClick: () => window.open(href.value, '_blank', 'popup,noopener') },
]);

async function show(event: MouseEvent, issue: DtoIssueWithCount) {
  if (event.defaultPrevented || (event.target instanceof Element &&
    event.target.closest('input, textarea, [contenteditable="true"]'))) return;
  const route = routeFor(issue);
  if (!route) return;

  event.preventDefault();
  open.value = false;
  href.value = router.resolve(route).href;
  shareHref.value = issue.short_url || href.value;
  position.value = [event.clientX, event.clientY];
  await nextTick();
  open.value = true;
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(new URL(shareHref.value, window.location.origin).href);
    toast.success(t('issues.actions.linkCopied'));
  } catch {
    toast.error(t('issues.actions.copyLinkError'));
  }
}

defineExpose({ show });
</script>
