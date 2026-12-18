import { useEventListener } from '@vueuse/core';
import type { DtoReleaseNoteLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { onMounted, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { releaseNotesApi } from '@/services/clients';
import { useUtilsStore } from '@/stores/utils-store';
import { isNewerVersion } from '../model/compare-versions';

export type ReleaseNotesLoadState = 'loading' | 'ready' | 'error';

const SHOWN_VERSION_KEY = 'appVersion';

export function useReleaseNotes() {
  const utilsStore = useUtilsStore();
  const open = ref(false);
  const activator = shallowRef<HTMLElement>();
  const notes = shallowRef<DtoReleaseNoteLight[]>([]);
  const loadState = ref<ReleaseNotesLoadState>('loading');
  const controller = new AbortController();
  let notesRequest: Promise<DtoReleaseNoteLight[]> | undefined;
  let refreshingVersion = false;
  let shownVersion: string | null = null;

  onScopeDispose(() => controller.abort());

  function getShownVersion() {
    try {
      return localStorage.getItem(SHOWN_VERSION_KEY) ?? shownVersion;
    } catch {
      return shownVersion;
    }
  }

  function rememberVersion(version: string) {
    shownVersion = version;
    try {
      localStorage.setItem(SHOWN_VERSION_KEY, version);
    } catch {
      // Remember the version for this layout if browser storage is unavailable.
    }
  }

  function fetchNotes() {
    notesRequest ??= releaseNotesApi.getProductUpdateList({ signal: controller.signal })
      .then(({ data }) => data ?? [])
      .finally(() => { notesRequest = undefined; });
    return notesRequest;
  }

  async function loadNotes() {
    loadState.value = 'loading';
    try {
      const result = await fetchNotes();
      if (controller.signal.aborted || !open.value) return;
      notes.value = result;
      loadState.value = 'ready';
    } catch {
      if (!controller.signal.aborted && open.value) loadState.value = 'error';
    }
  }

  function openFromMenu(button?: HTMLElement) {
    if (open.value) return;
    activator.value = button;
    notes.value = [];
    open.value = true;
    void loadNotes();
  }

  async function checkNewVersion(version: string) {
    if (open.value || controller.signal.aborted || !isNewerVersion(version, getShownVersion())) return;

    try {
      const result = await fetchNotes();
      if (controller.signal.aborted || open.value || utilsStore.version !== version) return;
      if (result[0]?.tag_name !== version || !isNewerVersion(version, getShownVersion())) return;

      activator.value = undefined;
      notes.value = result;
      loadState.value = 'ready';
      open.value = true;
    } catch {
      // The response interceptor reports API errors.
    }
  }

  async function refreshVersion() {
    if (refreshingVersion) return;
    refreshingVersion = true;
    try {
      const appVersion = await utilsStore.getVersion();
      if (appVersion) await checkNewVersion(appVersion.version);
    } finally {
      refreshingVersion = false;
    }
  }

  onMounted(() => { void refreshVersion(); });
  useEventListener(document, 'visibilitychange', () => {
    if (document.visibilityState === 'visible') void refreshVersion();
  });
  watch(() => utilsStore.version, (version) => { void checkNewVersion(version); });
  watch([open, loadState, notes, () => utilsStore.version], ([isOpen, state, list, version]) => {
    if (isOpen && state === 'ready' && list[0]?.tag_name === version && isNewerVersion(version, getShownVersion())) {
      rememberVersion(version);
    }
  });

  return { open, activator, notes, loadState, openFromMenu, loadNotes };
}
