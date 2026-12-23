<template>
  <div v-if="groups.length" class="mt-1 flex flex-wrap items-center gap-1">
    <v-chip v-for="group in groups" :key="group.emoji" size="small"
      :tag="canComment ? 'button' : 'span'" :type="canComment ? 'button' : undefined"
      :color="group.mine ? 'primary' : undefined" :disabled="busy" :link="canComment"
      :aria-pressed="canComment ? group.mine : undefined" :aria-label="t('comments.reaction', { emoji: group.emoji })"
      @click="toggle(group.emoji)" @contextmenu.prevent="openFromEvent($event, group.emoji)"
      @pointerdown="startPress($event, group.emoji)" @pointerup="stopPress" @pointercancel="stopPress"
      @pointerleave="stopPress">
      <span>{{ group.emoji }}</span>
      <span v-if="group.avatars.length" class="reaction-avatars" aria-hidden="true">
        <UserAvatar v-for="user in group.avatars" :key="user.id" :user="user" size="small" no-hat />
      </span>
      <span v-else class="ms-1">{{ group.count }}</span>
    </v-chip>
    <v-menu v-if="reactions.length" v-model="open" :target="target" location="top end" :close-on-content-click="false">
      <template #activator="{ props: menu }">
        <v-btn v-bind="menu" icon="mdi-account-group-outline" size="24" variant="text" color="icon"
          :aria-label="t('comments.reactionUsers')" :title="t('comments.reactionUsers')" @click="resetTarget" />
      </template>
      <v-card rounded="lg" class="max-h-60 overflow-y-auto">
        <DefaultLoader v-if="loading" :aria-label="t('common.states.loading')" />
        <ul v-else class="space-y-2 p-2 text-sm">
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
import { loadEditorMentionMembers } from '@/modules/editor';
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
    return { key: id ?? index, emoji: reaction, member, name: commentAuthor(member) || t('comments.unknownUser') };
  }));

watch(() => open.value || needsAvatars.value, async (showUsers, _, onCleanup) => {
  if (!showUsers || !props.context.workspaceSlug) return;
  let stale = false;
  onCleanup(() => { stale = true; });
  loading.value = true;
  try {
    const members = await loadEditorMentionMembers(props.context.workspaceSlug, props.context.projectIdentifier);
    if (!stale) users.value = new Map(members.map(member => [member.id, member]));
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

function resetTarget() {
  filter.value = undefined;
  target.value = undefined;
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
.reaction-avatars {
  display: inline-flex;
  margin-inline-start: 4px;
}

.reaction-avatars > * + * {
  margin-inline-start: -6px;
}
</style>
