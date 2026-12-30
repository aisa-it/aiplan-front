<template>
  <header class="issue-action-header flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
    <h2 v-if="!preview" class="wrap-anywhere text-lg/6 font-bold">{{ issueNumber }}</h2>
    <div class="ml-auto flex flex-wrap justify-end gap-2">
      <v-btn
        v-if="canChange" icon size="40" :variant="issue.draft ? 'flat' : 'outlined'"
        :color="issue.draft ? '#ff9800' : 'primary'" :class="{ 'text-white!': issue.draft }"
        :loading="savingDraft"
        :aria-label="draftLabel" @click="toggleDraft"
      >
        <span class="material-symbols-rounded" aria-hidden="true">edit_note</span>
        <v-tooltip activator="parent" location="bottom" :open-delay="0" :text="draftLabel" />
      </v-btn>
      <v-btn
        v-if="canChange" icon size="40" variant="outlined" color="primary"
        :aria-label="t('issues.actions.transfer')"
        @click="transferOpen = true"
      >
        <span class="material-symbols-rounded" aria-hidden="true">move_up</span>
        <v-tooltip activator="parent" location="bottom" :open-delay="0" :text="t('issues.actions.transfer')" />
      </v-btn>
      <v-btn
        icon size="40" variant="outlined" color="primary"
        :aria-label="t('issues.actions.copyLink')" @click="copyLink"
      >
        <LinkIcon color="currentColor" :width="18" :height="18" />
        <v-tooltip activator="parent" location="bottom" :open-delay="0" :text="t('issues.actions.copyLink')" />
      </v-btn>
      <v-btn
        v-if="showPdf" icon size="40" variant="outlined" color="primary" :loading="downloading"
        :aria-label="t('issues.actions.pdf')" @click="downloadPdf"
      >
        <ExportPdfIcon color="currentColor" :width="20" :height="20" />
        <v-tooltip activator="parent" location="bottom" :open-delay="0" :text="t('issues.actions.pdf')" />
      </v-btn>
      <v-btn
        v-if="canDelete" icon size="40" variant="flat" color="error"
        :aria-label="t('common.actions.delete')"
        @click="deleteOpen = true"
      >
        <BinIcon color="white" :width="20" :height="20" />
        <v-tooltip activator="parent" location="bottom" :open-delay="0" :text="t('common.actions.delete')" />
      </v-btn>
    </div>
  </header>

  <IssueTransferDialog
    v-if="transferOpen && canChange" v-model="transferOpen"
    :issue="issue" :project="project" :target="target"
    :project-role="projectRole" :can-edit-status="can('change-issue-status')"
    :can-edit-members="can('change-issue-basic')" :prepare-transfer="prepareTransfer"
    @transferred="emit('transferred', $event)"
  />

  <v-dialog
    v-model="deleteOpen" :persistent="deleting" max-width="550"
    aria-labelledby="delete-issue-title" aria-describedby="delete-issue-description"
  >
    <v-card class="rounded-xl!">
      <v-card-title id="delete-issue-title" class="text-lg! font-semibold!">
        {{ t('issues.actions.deleteTitle') }}
      </v-card-title>
      <v-card-text id="delete-issue-description">
        <i18n-t keypath="issues.actions.deleteQuestion" tag="p" scope="global">
          <template #name><strong>"{{ issue.name }}"</strong></template>
        </i18n-t>
        <p>{{ t('issues.actions.deleteWarning') }}</p>
        <p v-if="deleteFailed" class="mt-2 text-error" role="alert">{{ t('issues.actions.deleteError') }}</p>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn min-width="100" color="primary" variant="outlined" :disabled="deleting" @click="deleteOpen = false">
          {{ t('issues.actions.cancel') }}
        </v-btn>
        <v-btn min-width="100" color="error" variant="flat" class="text-white"
          :loading="deleting" :disabled="!canDelete" @click="removeIssue">
          {{ t('common.actions.delete') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onScopeDispose, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import type { DtoIssue, DtoProject } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import ExportPdfIcon from '@/components/icons/ExportPdfIcon.vue';
import LinkIcon from '@/components/icons/LinkIcon.vue';
import BinIcon from '@/components/sidebar/icons/BinIcon.vue';
import { toast } from '@/modules/toast';
import { checkPermissionByProject } from '@/utils/permissions';
import { issueService, type IssueTarget } from '../api/issue-service';
import { useIssuePermissions } from '../composables/useIssuePermissions';
import { issueRoute } from '../model/issue-route';
import IssueTransferDialog from './IssueTransferDialog.vue';

const props = defineProps<{
  issue: DtoIssue;
  project: DtoProject;
  target: IssueTarget;
  workspaceRole: string;
  projectRole: string;
  preview?: boolean;
  prepareTransfer: (moving: boolean) => Promise<boolean>;
}>();
const emit = defineEmits<{
  draftChanged: [draft: boolean];
  removed: [target: IssueTarget];
  transferred: [result: { source: IssueTarget; moved: boolean }];
}>();
const { t } = useI18n();
const router = useRouter();
const can = useIssuePermissions(props);
const canChange = computed(() => can('change-issue-primary'));
const canDelete = computed(() =>
  (props.issue.project_detail?.issue_deletion_allowed ?? props.project.issue_deletion_allowed) === false
    ? checkPermissionByProject(props.projectRole, 'delete-issue')
    : can('delete-issue'),
);
const issueNumber = computed(() => {
  const project = props.issue.project_detail?.identifier || props.project.identifier;
  return project && props.issue.sequence_id != null ? `${project}-${props.issue.sequence_id}` : props.target.issueId;
});
const draftLabel = computed(() => t(props.issue.draft ? 'issues.actions.publish' : 'issues.actions.makeDraft'));
const showPdf = ['test.aiplan.aisa.ru', 'localhost'].includes(window.location.hostname);
const transferOpen = ref(false);
const deleteOpen = ref(false);
const deleteFailed = ref(false);
const deleting = ref(false);
const savingDraft = ref(false);
const downloading = ref(false);
let disposed = false;

watch(deleteOpen, () => { deleteFailed.value = false; });
onScopeDispose(() => { disposed = true; });

async function toggleDraft() {
  if (savingDraft.value || !canChange.value) return;
  const { workspaceSlug, projectId, issueId } = props.target;
  const draft = !props.issue.draft;
  savingDraft.value = true;
  try {
    const updated = await issueService.update(workspaceSlug, projectId, issueId, { draft });
    const savedDraft = updated?.draft ?? draft;
    if (!disposed) emit('draftChanged', savedDraft);
    toast.success(t(savedDraft ? 'issues.actions.draftSaved' : 'issues.actions.published'));
  } catch {
    // The API interceptor displays the error.
  } finally {
    savingDraft.value = false;
  }
}

async function copyLink() {
  const { workspaceSlug, projectId, issueId } = props.target;
  const href = props.issue.short_url || router.resolve(issueRoute(workspaceSlug, projectId, issueId)).href;
  try {
    await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
    toast.success(t('issues.actions.linkCopied'));
  } catch {
    toast.error(t('issues.actions.copyLinkError'));
  }
}

async function downloadPdf() {
  if (downloading.value) return;
  const filename = `${issueNumber.value}.pdf`;
  downloading.value = true;
  try {
    const blob = await issueService.getPdf(props.target);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  } catch {
    // The API interceptor displays the error.
  } finally {
    downloading.value = false;
  }
}

async function removeIssue() {
  if (deleting.value || !canDelete.value) return;
  const { target } = props;
  const number = issueNumber.value;
  deleting.value = true;
  deleteFailed.value = false;
  try {
    await issueService.remove(target);
    deleteOpen.value = false;
    toast.success(t('issues.actions.deleted', { issue: number }));
    if (!disposed) emit('removed', target);
  } catch {
    deleteFailed.value = true;
  } finally {
    deleting.value = false;
  }
}
</script>

<style scoped>
.issue-action-header .v-btn {
  border-radius: 8px;
}
.issue-action-header .material-symbols-rounded {
  font-size: 18px;
}
</style>
