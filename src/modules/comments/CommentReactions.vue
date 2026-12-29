<template>
  <div v-if="groups.length" class="mt-1 flex flex-wrap items-center gap-1.5">
    <component :is="canComment ? 'button' : 'span'" v-for="group in groups" :key="group.emoji" class="reaction-chip"
      :type="canComment ? 'button' : undefined" :disabled="canComment && busy ? true : undefined"
      :aria-pressed="canComment ? group.mine : undefined" :aria-label="t('comments.reaction', { emoji: group.emoji })"
      @click="toggle(group.emoji)" @contextmenu.prevent="openFromEvent($event, group.emoji)"
      @pointerdown="startPress($event, group.emoji)" @pointerup="stopPress" @pointercancel="stopPress"
      @pointerleave="stopPress">
      <span>{{ group.emoji }}</span>
      <span v-if="group.avatars.length" class="reaction-avatars" aria-hidden="true">
        <UserAvatar v-for="user in group.avatars" :key="user.id" :user="user" size="small" no-hat />
      </span>
      <span v-else class="reaction-count">{{ group.count }}</span>
    </component>
    <v-menu v-if="reactions.length" v-model="open" :target="target" location="top end" :close-on-content-click="false">
      <v-card rounded="lg" class="max-h-60 overflow-y-auto">
        <DefaultLoader v-if="loading" :aria-label="t('common.states.loading')" />
        <ul v-else class="space-y-2 p-2 text-sm" :aria-label="t('comments.reactionUsers')">
          <li v-for="{ key, emoji, member, name } in participants" :key="key" class="flex items-center gap-2">
            <span>{{ emoji }}</span>
            <UserAvatarMenu v-if="member" :user="member" size="small" hide-full-name no-hat />
            <span>{{ name }}</span>
          </li>
        </ul>
      </v-card>
    </v-menu>
  </div>
</template>

<script setup lang="ts">
import type { DtoCommentReaction, DtoUser } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { useTimeoutFn } from '@vueuse/core';
import { computed, ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import UserAvatarMenu from '@/components/user-avatar-menu/UserAvatarMenu.vue';
import UserAvatar from '@/components/user-avatar/UserAvatar.vue';
import { loadMemberDirectory } from '@/services/member-directory';
import { useUserStore } from '@/stores/user-store';
import { commentAuthor, type CommentEditorContext } from './comment.types';

const props = withDefaults(defineProps<{
  reactions?: DtoCommentReaction[];
  summary?: Record<string, number>;
  context: CommentEditorContext;
  userId?: string;
  canComment: boolean;
  busy: boolean;
}>(), { reactions: () => [] });
const emit = defineEmits<{ react: [emoji: string] }>();
const { t } = useI18n();
const userStore = useUserStore();
const open = ref(false);
const loading = ref(false);
const filter = ref<string>();
const target = shallowRef<HTMLElement>();
const users = shallowRef(new Map<string, DtoUser>());
let pressed: { element: HTMLElement; emoji: string } | undefined;
let longPressedEmoji: string | undefined;

const reactionsByEmoji = computed(() => {
  const grouped = new Map<string, DtoCommentReaction[]>();
  for (const entry of props.reactions) {
    if (!entry.reaction) continue;
    const group = grouped.get(entry.reaction);
    if (group) group.push(entry);
    else grouped.set(entry.reaction, [entry]);
  }
  return grouped;
});
const counts = computed(() => props.summary ?? Object.fromEntries(
  [...reactionsByEmoji.value].map(([emoji, entries]) => [emoji, entries.length]),
));
const needsAvatars = computed(() => Object.values(counts.value).some((count) => count === 1 || count === 2));
const groups = computed(() => Object.entries(counts.value).flatMap(([emoji, count]) => {
  if (count < 1) return [];
  const entries = reactionsByEmoji.value.get(emoji) ?? [];
  const resolvedUsers = count <= 2 ? entries.map(({ user_id }) => findMember(user_id)).filter((user) => !!user) : [];
  return [{
    emoji,
    count,
    mine: !!props.userId && entries.some(({ user_id }) => user_id === props.userId),
    avatars: resolvedUsers.length === count ? resolvedUsers : [],
  }];
}));
const participants = computed(() => (filter.value ? reactionsByEmoji.value.get(filter.value) ?? [] : props.reactions)
  .map(({ id, reaction, user_id }, index) => {
    const member = findMember(user_id);
    return { key: id ?? index, emoji: reaction, member, name: commentAuthor(member, props.context) || t('comments.unknownUser') };
  }));

watch([
  () => open.value || needsAvatars.value,
  () => props.context.workspaceSlug,
  () => props.context.projectIdentifier,
], async ([showUsers, workspace, project], [, previousWorkspace, previousProject], onCleanup) => {
  if (workspace !== previousWorkspace || project !== previousProject) users.value = new Map();
  loading.value = false;
  if (!showUsers || !workspace) return;
  let stale = false;
  onCleanup(() => { stale = true; });
  loading.value = true;
  try {
    const members = await loadMemberDirectory(workspace, project);
    if (stale) return;
    const resolved = new Map<string, DtoUser>();
    for (const { member, member_id } of members) {
      const id = member_id || member?.id;
      if (id && member) resolved.set(id, { ...member, id });
    }
    users.value = resolved;
  } catch {
    // Keep the totals visible if the member list cannot be loaded.
  } finally {
    if (!stale) loading.value = false;
  }
}, { immediate: true });

const { start, stop: stopPress } = useTimeoutFn(() => {
  if (!pressed) return;
  longPressedEmoji = pressed.emoji;
  openFor(pressed.element, pressed.emoji);
}, 300, { immediate: false });

function findMember(userId?: string) {
  if (!userId) return undefined;
  return users.value.get(userId) ?? (userStore.user?.id === userId ? userStore.user : undefined);
}

function openFor(element: HTMLElement, emoji: string) {
  if (!reactionsByEmoji.value.get(emoji)?.length) return;
  filter.value = emoji;
  target.value = element;
  open.value = true;
}

function openFromEvent(event: MouseEvent, emoji: string) {
  if (event.currentTarget instanceof HTMLElement) openFor(event.currentTarget, emoji);
}

function startPress(event: PointerEvent, emoji: string) {
  stopPress();
  longPressedEmoji = undefined;
  if (event.pointerType !== 'touch' || !(event.currentTarget instanceof HTMLElement)) return;
  pressed = { element: event.currentTarget, emoji };
  start();
}

function toggle(emoji: string) {
  if (longPressedEmoji === emoji) {
    longPressedEmoji = undefined;
    return;
  }
  if (props.canComment && !props.busy) emit('react', emoji);
}
</script>

<style scoped>
.reaction-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  padding-inline: 2px;
  border-radius: 999px;
  background-color: var(--color-primary-light);
  font-size: 14px;
  line-height: 1;
}

.v-theme--dark .reaction-chip {
  background-color: #474a52;
}

button.reaction-chip {
  cursor: pointer;
}

button.reaction-chip:hover:enabled {
  background-image: linear-gradient(rgb(var(--v-theme-on-surface) / 8%), rgb(var(--v-theme-on-surface) / 8%));
}

button.reaction-chip:focus-visible {
  outline: 1px solid rgb(var(--v-theme-primary));
}

button.reaction-chip:disabled {
  cursor: default;
  opacity: 0.6;
}

.reaction-avatars {
  display: inline-flex;
}

.reaction-avatars > * + * {
  margin-inline-start: -7px;
}

.reaction-count {
  display: grid;
  min-width: 24px;
  min-height: 24px;
  padding-inline: 4px;
  place-items: center;
  border-radius: 999px;
  background-color: #f0f4ff;
  color: #474a52;
  font-size: 12px;
}

.v-theme--dark .reaction-count {
  background-color: var(--color-primary-light);
}
</style>
