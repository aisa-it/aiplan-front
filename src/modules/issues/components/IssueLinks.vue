<template>
  <section class="space-y-2" :aria-label="single ? undefined : t('issues.columns.link_count')">
    <div v-if="!single" class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="flex items-center gap-2 text-sm" :class="{ 'font-medium': !compact }">
        <LinkIcon class="shrink-0 text-icon" aria-hidden="true" />
        {{ t('issues.columns.link_count') }}
      </h3>
      <v-btn
        v-if="canAdd"
        type="button"
        color="icon"
        density="comfortable"
        size="small"
        variant="text"
        icon
        :aria-label="addLabel"
        :title="compact ? undefined : addLabel"
        :disabled="disabled"
        @click="openLinkDialog()"
      >
        <AddIcon aria-hidden="true" />
        <v-tooltip v-if="compact" activator="parent">{{ addLabel }}</v-tooltip>
      </v-btn>
    </div>

    <ul v-if="links.length" class="grid gap-2.5">
      <li
        v-for="(link, index) in links"
        :key="link.id ?? index"
        class="flex min-w-0 items-start gap-1 rounded-lg border border-border px-4 py-2"
      >
        <LinkIcon class="mt-1 shrink-0 text-icon" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <a
            v-if="getLinkHref(link.url)"
            :href="getLinkHref(link.url)"
            target="_blank"
            rel="noopener noreferrer"
            class="block truncate rounded px-1 py-1 text-sm leading-6 font-medium hover:bg-[rgba(var(--v-theme-text),0.08)]"
            :class="compact ? 'text-icon' : 'text-default'"
            :title="[link.title, link.url].filter(Boolean).join('\n')"
          >
            {{ link.title || link.url }}
          </a>
          <span
            v-else
            class="block truncate px-1 py-1 text-sm leading-6"
            :title="link.title || link.url"
          >
            {{ link.title || link.url || '—' }}
          </span>
          <time
            v-if="link.created_at"
            :datetime="link.created_at"
            class="mt-1 block text-sm"
            :class="compact ? 'text-icon opacity-70' : 'text-secondary'"
          >
            {{
              t('issues.create.links.addedAt', {
                date: formatDateTime(link.created_at),
              })
            }}
          </time>
        </div>
        <div v-if="canEditLink(link)" class="flex shrink-0 flex-col">
          <v-btn
            type="button"
            icon
            color="icon"
            size="32"
            variant="text"
            :aria-label="t('issues.create.links.edit')"
            :disabled="disabled"
            @click="openLinkDialog(index)"
          >
            <EditIcon aria-hidden="true" />
          </v-btn>
          <v-btn
            v-if="!single"
            type="button"
            icon
            size="32"
            variant="text"
            :aria-label="t('issues.create.links.remove')"
            :disabled="disabled"
            @click="openRemoveDialog(index)"
          >
            <BinIcon color="#DC3E3E" aria-hidden="true" />
          </v-btn>
        </div>
      </li>
    </ul>
  </section>

  <v-dialog
    v-model="isLinkDialogOpen"
    width="760"
    :aria-labelledby="linkDialogTitleId"
    :persistent="pending"
  >
    <v-card color="surface" class="link-dialog-card">
      <form novalidate @submit.stop.prevent="saveLink">
        <h2 :id="linkDialogTitleId" class="link-dialog-title">
          {{
            !editing
              ? t('issues.create.links.addTitle')
              : t('issues.create.links.editTitle')
          }}
        </h2>
        <div class="link-dialog-fields">
          <v-text-field
            v-model="url"
            type="url"
            :label="t('issues.create.links.url')"
            :error-messages="urlError"
            :disabled="disabled || pending"
            class="link-dialog-field"
            color="issue-dialog-action"
            density="comfortable"
            variant="underlined"
            hide-details="auto"
            @update:focused="onUrlFocusChange"
          />
          <v-text-field
            v-model="title"
            :label="t('common.fields.name')"
            :error-messages="titleError"
            :disabled="disabled || pending"
            class="link-dialog-field"
            color="issue-dialog-action"
            density="comfortable"
            variant="underlined"
            hide-details="auto"
          />
        </div>
        <p v-if="failed" class="px-4 pb-2 text-error" role="alert">{{ t('issues.details.links.saveError') }}</p>
        <v-card-actions class="link-dialog-actions">
          <v-btn
            type="button"
            class="link-dialog-action"
            color="issue-dialog-action"
            variant="outlined"
            width="110"
            height="40"
            :disabled="pending"
            @click="isLinkDialogOpen = false"
          >
            {{ t('common.actions.cancel') }}
          </v-btn>
          <v-btn
            type="submit"
            class="link-dialog-action"
            color="issue-dialog-action"
            variant="flat"
            width="110"
            height="40"
            :disabled="disabled || (editing ? !canEditLink(editing.link) : !canAdd)"
            :loading="pending"
          >
            {{
              !editing
                ? t('common.actions.add')
                : t('common.actions.save')
            }}
          </v-btn>
        </v-card-actions>
      </form>
    </v-card>
  </v-dialog>

  <v-dialog
    v-model="isRemoveDialogOpen"
    :max-width="compact ? 560 : 460"
    :aria-labelledby="removeDialogTitleId"
    :persistent="pending"
  >
    <v-card class="rounded-xl">
      <v-card-title :id="removeDialogTitleId">
        {{ t(compact ? 'issues.details.links.removeTitle' : 'issues.create.links.remove') }}
      </v-card-title>
      <v-card-text class="wrap-break-word">
        {{ removalQuestion }}
        <p v-if="compact">{{ t('issues.details.links.removeWarning') }}</p>
        <p v-if="failed" class="mt-2 text-error" role="alert">{{ t('issues.details.links.removeError') }}</p>
      </v-card-text>
      <v-card-actions class="justify-end gap-2">
        <v-btn
          type="button"
          variant="outlined"
          :disabled="pending"
          @click="isRemoveDialogOpen = false"
        >
          {{ t('common.actions.cancel') }}
        </v-btn>
        <v-btn
          type="button"
          variant="flat"
          color="error"
          class="text-white"
          :disabled="disabled || !canEdit"
          :loading="pending"
          @click="removeLink"
        >
          {{ t('common.actions.delete') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import type { DtoIssueLinkLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, ref, shallowRef, useId } from 'vue';
import { useI18n } from 'vue-i18n';

import AddIcon from '@/components/icons/AddIcon.vue';
import EditIcon from '@/components/icons/EditIcon.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { formatDateTime } from '@/utils/time';
import type { IssueLinkValues } from '../api/issue-service';

const props = withDefaults(defineProps<{
  disabled?: boolean;
  compact?: boolean;
  single?: boolean;
  canAdd?: boolean;
  canEdit?: boolean;
  operations?: {
    save: (values: IssueLinkValues, id?: string) => Promise<boolean>;
    remove?: (id: string) => Promise<boolean>;
  };
}>(), { canAdd: true, canEdit: true });
const links = defineModel<DtoIssueLinkLight[]>({ required: true });
const { t } = useI18n();

type LinkSelection = { index: number; link: DtoIssueLinkLight };
const isLinkDialogOpen = ref(false);
const isRemoveDialogOpen = ref(false);
const linkDialogTitleId = useId();
const removeDialogTitleId = useId();
const editing = shallowRef<LinkSelection>();
const removing = shallowRef<LinkSelection>();
const title = ref('');
const url = ref('');
const urlTouched = ref(false);
const submitted = ref(false);
const pending = ref(false);
const failed = ref(false);
const addLabel = computed(() => t(props.compact ? 'common.actions.create' : 'issues.create.links.add'));

const removalQuestion = computed(() => {
  const link = removing.value?.link;
  const title = link?.title || link?.url || '';
  if (props.compact && link?.created_at && Number.isFinite(Date.parse(link.created_at))) {
    return t('issues.details.links.removeDatedQuestion', { title, date: formatDateTime(link.created_at) });
  }
  return t('issues.create.links.removeQuestion', { title });
});
const titleError = computed(() =>
  submitted.value && !title.value.trim()
    ? t(props.compact ? 'issues.details.links.requiredTitle' : 'issues.create.links.requiredTitle')
    : '',
);
const urlError = computed(() =>
  (urlTouched.value || submitted.value) && !getLinkHref(url.value.trim())
    ? t(props.compact ? 'issues.details.links.invalidUrl' : 'issues.create.links.invalidUrl')
    : '',
);

function getLinkHref(value?: string) {
  if (!value || !/^[a-z][a-z\d+.-]*:\/\//i.test(value)) return undefined;

  try {
    const parsed = new URL(value);
    if (['data:', 'javascript:', 'vbscript:'].includes(parsed.protocol))
      return undefined;
    return parsed.hostname ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

function canEditLink(link: DtoIssueLinkLight) {
  return props.canEdit && (!props.operations || !!link.id);
}

function onUrlFocusChange(focused: boolean) {
  if (!focused) urlTouched.value = true;
}

function openLinkDialog(index?: number) {
  if (props.disabled || pending.value) return;
  editing.value = undefined;
  if (index === undefined) {
    if (!props.canAdd) return;
  } else {
    const link = links.value[index];
    if (!link || !canEditLink(link)) return;
    editing.value = { index, link };
  }
  const link = editing.value?.link;
  title.value = link?.title ?? '';
  url.value = link?.url ?? '';
  urlTouched.value = false;
  submitted.value = false;
  failed.value = false;
  isLinkDialogOpen.value = true;
}

async function saveLink() {
  if (props.disabled || pending.value || (editing.value ? !canEditLink(editing.value.link) : !props.canAdd)) return;
  submitted.value = true;
  if (titleError.value || urlError.value) return;

  const link = { title: title.value.trim(), url: url.value.trim() };
  const { operations } = props;
  if (operations) {
    await submitOperation(isLinkDialogOpen, () => operations.save(link, editing.value?.link.id));
    return;
  }
  const index = editing.value?.index;
  links.value =
    index === undefined
      ? [...links.value, { ...link, created_at: new Date().toISOString() }]
      : links.value.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...link } : item,
        );
  isLinkDialogOpen.value = false;
}

function openRemoveDialog(index: number) {
  const link = links.value[index];
  if (props.disabled || pending.value || !link || !canEditLink(link)) return;
  removing.value = { index, link };
  failed.value = false;
  isRemoveDialogOpen.value = true;
}

async function removeLink() {
  const selection = removing.value;
  if (props.disabled || pending.value || !selection || !canEditLink(selection.link)) return;
  const { operations } = props;
  if (operations) {
    const id = selection.link.id;
    const remove = operations.remove;
    if (id && remove) await submitOperation(isRemoveDialogOpen, () => remove(id));
    return;
  }
  links.value = links.value.filter((_, index) => index !== selection.index);
  isRemoveDialogOpen.value = false;
}

async function submitOperation(dialog: typeof isLinkDialogOpen, operation: () => Promise<boolean>) {
  pending.value = true;
  failed.value = false;
  try {
    if (await operation()) dialog.value = false;
    else failed.value = true;
  } catch {
    failed.value = true;
  } finally {
    pending.value = false;
  }
}
</script>

<style scoped>
.link-dialog-card {
  border-radius: 16px;
  box-shadow: var(--v-issue-dialog-shadow);
}

.link-dialog-title {
  padding: 16px 16px 14px;
  font-size: 18px;
  font-weight: 600;
  line-height: 24px;
  letter-spacing: 0.15px;
}

.link-dialog-fields {
  display: grid;
  gap: 20px;
  padding: 0 16px 22px;
}

.link-dialog-field :deep(.v-field:not(.v-field--error) .v-field-label) {
  color: var(--color-secondary);
  opacity: 1;
}

.link-dialog-field
  :deep(
    .v-field:not(.v-field--focused, .v-field--error) .v-field__outline::before
  ) {
  border-color: rgb(var(--v-theme-border));
  opacity: 1;
}

.link-dialog-field
  :deep(
    .v-field:hover:not(.v-field--focused, .v-field--error, .v-field--disabled)
      .v-field__outline::before
  ) {
  border-color: rgb(var(--v-theme-issue-dialog-action));
}

.link-dialog-actions {
  justify-content: flex-end;
  gap: 8px;
  padding: 8px;
}

.link-dialog-action {
  min-width: 0;
  border-radius: 8px;
  font-weight: 500;
  line-height: 18px;
  letter-spacing: 0.75px;
  text-transform: none;
}
</style>
