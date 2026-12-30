import { onScopeDispose, ref, shallowRef } from 'vue';
import type { DtoIssue, DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import type { Editor } from '@tiptap/core';
import { useEventListener } from '@vueuse/core';
import { prepareEditorContentForSave } from '@/modules/editor';
import { issueService, type IssueTarget } from '../api/issue-service';

const AUTOSAVE_MS = 300_000;
const LOCK_MARGIN_MS = 2_000;

export function useIssueContentEditing(
  target: IssueTarget,
  issue: () => DtoIssue,
  autoSave: () => boolean,
  onUpdated: (updated: DtoIssue, saved: boolean) => void,
) {
  const editor = shallowRef<Editor | null>(null);
  const editing = ref(false);
  const opening = ref(false);
  const saving = ref(false);
  const lockedBy = shallowRef<DtoUserLight>();
  const lockFailed = ref(false);
  const saveFailed = ref(false);
  const name = ref(issue().name ?? '');
  const description = ref(issue().description_html ?? '');
  const remaining = ref(300);
  let baseline = { name: name.value, description: description.value };
  let expiresAt = 0;
  let openingVersion = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let countdown: ReturnType<typeof setInterval> | undefined;
  let releaseRequest: Promise<void> | undefined;
  let saveRequest: Promise<boolean> | undefined;
  let lockRequest: Promise<void> | undefined;
  let disposed = false;
  let issueRemoved = false;

  function resetDraft(value: DtoIssue) {
    name.value = value.name ?? '';
    description.value = value.description_html ?? '';
    baseline = { name: name.value, description: description.value };
  }

  function isDirty() {
    return name.value !== baseline.name || description.value !== baseline.description;
  }

  function releaseLock() {
    if (issueRemoved) return;
    if (releaseRequest) return releaseRequest;
    const shouldUnlock = expiresAt > Date.now();
    expiresAt = 0;
    if (!shouldUnlock) return;
    releaseRequest = issueService.unlockDescription(target).catch(() => {}).finally(() => {
      releaseRequest = undefined;
    });
    return releaseRequest;
  }

  function stopOpening() {
    openingVersion++;
    clearTimeout(retry);
    opening.value = false;
    lockedBy.value = undefined;
  }

  async function beginEdit() {
    if (opening.value || editing.value || saving.value || disposed || issueRemoved) return;
    const version = ++openingVersion;
    opening.value = true;
    lockFailed.value = false;
    await lockRequest;
    await releaseRequest;
    if (version === openingVersion) await requestLock(version, 800);
  }

  function requestLock(version: number, delay: number) {
    lockRequest = acquire(version, delay).finally(() => { lockRequest = undefined; });
    return lockRequest;
  }

  async function acquire(version: number, delay: number) {
    try {
      const lock = await issueService.lockDescription(target);
      if (issueRemoved) return;
      if (lock.ok) {
        expiresAt = Date.parse(lock.locked_until ?? '') || Date.now() + AUTOSAVE_MS;
        if (version !== openingVersion) {
          await releaseLock();
          return;
        }
        const fresh = await issueService.get(target);
        if (version !== openingVersion) return;
        onUpdated(fresh, false);
        resetDraft(fresh);
        stopOpening();
        editing.value = true;
        startCountdown();
      } else if (version === openingVersion) {
        if (!lock.locked_by) {
          lockFailed.value = true;
          stopOpening();
          return;
        }
        lockedBy.value = lock.locked_by;
        retry = setTimeout(() => void requestLock(version, Math.min(5_000, delay * 1.5)), delay);
      }
    } catch {
      if (version !== openingVersion) return;
      lockFailed.value = true;
      stopOpening();
      await releaseLock();
    }
  }

  function startCountdown() {
    clearInterval(countdown);
    const saveAt = Math.min(Date.now() + AUTOSAVE_MS, expiresAt - LOCK_MARGIN_MS);
    const tick = () => {
      remaining.value = Math.max(0, Math.ceil((saveAt - Date.now()) / 1000));
      if (remaining.value > 0) return;
      clearInterval(countdown);
      void save();
    };
    countdown = setInterval(tick, 1000);
    tick();
  }

  async function cancel() {
    if (saving.value) return;
    stopOpening();
    clearInterval(countdown);
    editing.value = false;
    lockFailed.value = false;
    saveFailed.value = false;
    resetDraft(issue());
    await releaseLock();
  }

  function discardRemovedIssue() {
    issueRemoved = true;
    stopOpening();
    clearInterval(countdown);
    editing.value = false;
  }

  async function persist(): Promise<boolean> {
    if (!editing.value) return true;
    if (!isDirty()) {
      await cancel();
      return true;
    }
    saving.value = true;
    saveFailed.value = false;
    try {
      if (expiresAt <= Date.now()) {
        const lock = await issueService.lockDescription(target);
        if (issueRemoved) return false;
        if (!lock.ok) {
          lockedBy.value = lock.locked_by;
          saveFailed.value = true;
          return false;
        }
        expiresAt = Date.parse(lock.locked_until ?? '') || Date.now() + AUTOSAVE_MS;
      }
      const { html, files } = await prepareEditorContentForSave(description.value);
      if (issueRemoved) return false;
      const value = await issueService.update(target.workspaceSlug, target.projectId, target.issueId, {
        name: name.value.trim() || baseline.name,
        description_html: html,
        description_json: editor.value?.getJSON(),
        description_stripped: editor.value?.getText(),
        description_type: 1,
      }, files);
      if (!disposed && !issueRemoved) onUpdated(value, true);
      resetDraft(value);
      editing.value = false;
      lockedBy.value = undefined;
      clearInterval(countdown);
      await releaseLock();
      return true;
    } catch {
      saveFailed.value = true;
      return false;
    } finally {
      saving.value = false;
      if (disposed) void releaseLock();
    }
  }

  function save() {
    if (!saveRequest) {
      saveRequest = persist().finally(() => { saveRequest = undefined; });
    }
    return saveRequest;
  }

  async function beforeLeave(waitForLock = false) {
    if (saveRequest) return saveRequest;
    if (editing.value && autoSave() && isDirty()) return save();
    await cancel();
    if (waitForLock) await lockRequest;
    return true;
  }

  useEventListener('beforeunload', (event) => {
    if (editing.value && isDirty()) event.preventDefault();
  });

  onScopeDispose(() => {
    disposed = true;
    stopOpening();
    clearInterval(countdown);
    if (!saveRequest) void releaseLock();
  });

  return {
    editor, editing, opening, saving, lockedBy, lockFailed, saveFailed, name, description, remaining,
    resetDraft, beginEdit, cancel, save, beforeLeave, discardRemovedIssue, isDirty,
  };
}
