import { onScopeDispose, reactive, ref } from 'vue';
import { docsApi, httpClient } from '@/services/clients';
import { toAidocEntries, type AidocEntry } from './useAidocDocuments';

type Move = {
  id: string;
  parent_id?: string;
  previous_id?: string;
  next_id?: string;
};

export function useAidocHierarchy(workspace: string, onSaved: () => void) {
  const roots = ref<AidocEntry[]>([]);
  const children = reactive(new Map<string, AidocEntry[]>());
  const expanded = reactive(new Set<string>());
  const loadingChildren = reactive(new Set<string>());
  const failedChildren = reactive(new Set<string>());
  const moves = ref<Move[]>([]);
  const loading = ref(false);
  const loadFailed = ref(false);
  const saving = ref(false);
  const saveFailed = ref(false);
  let reads = new AbortController();
  let disposed = false;

  onScopeDispose(() => {
    disposed = true;
    reads.abort();
  });

  async function reset() {
    reads.abort();
    reads = new AbortController();
    const { signal } = reads;
    moves.value = [];
    roots.value = [];
    children.clear();
    expanded.clear();
    loadingChildren.clear();
    failedChildren.clear();
    loadFailed.value = false;
    saveFailed.value = false;
    loading.value = true;

    try {
      const { data } = await docsApi.getRootDocList(workspace, { signal });
      if (!signal.aborted) roots.value = toAidocEntries(data);
    } catch {
      if (!signal.aborted) loadFailed.value = true;
    } finally {
      if (!signal.aborted) loading.value = false;
    }
  }

  function hasChildren(entry: AidocEntry) {
    return (children.get(entry.id)?.length ?? Number(entry.hasChildren)) > 0;
  }

  async function loadChildren(id: string) {
    if (children.has(id) || loadingChildren.has(id)) return;
    const { signal } = reads;
    loadingChildren.add(id);
    failedChildren.delete(id);

    try {
      const { data } = await docsApi.getChildDocList(workspace, id, { signal });
      if (!signal.aborted) children.set(id, toAidocEntries(data));
    } catch {
      if (!signal.aborted) failedChildren.add(id);
    } finally {
      if (!signal.aborted) loadingChildren.delete(id);
    }
  }

  async function toggle(id: string) {
    if (saving.value || expanded.delete(id)) return;
    expanded.add(id);
    await loadChildren(id);
  }

  function move(id: string, from: string | undefined, to: string | undefined, index: number) {
    const source = from ? children.get(from) : roots.value;
    const oldIndex = source?.findIndex((entry) => entry.id === id) ?? -1;
    if (!source || oldIndex < 0 || (from === to && oldIndex === index) || saving.value) return;

    const target = to ? children.get(to) ?? [] : roots.value;
    const [entry] = source.splice(oldIndex, 1);
    if (!entry) return;
    target.splice(index, 0, entry);
    if (to) {
      children.set(to, target);
      expanded.add(to);
    }
    if (from && !source.length) expanded.delete(from);

    moves.value.push({
      id,
      parent_id: to,
      previous_id: target[index - 1]?.id,
      next_id: target[index + 1]?.id,
    });
  }

  async function save() {
    if (saving.value || !moves.value.length) return;
    saving.value = true;

    let failed = false;
    try {
      const base = `/api/auth/workspaces/${encodeURIComponent(workspace)}/doc/`;
      // Each request uses sibling positions that include the preceding moves.
      for (const { id, ...position } of moves.value) {
        if (disposed) return;
        await httpClient.post(`${base}${encodeURIComponent(id)}/move/`, position);
      }
    } catch {
      failed = true;
    } finally {
      if (!disposed) {
        // Earlier moves may have succeeded even when a later request failed.
        onSaved();
        await reset();
        if (!disposed) {
          saveFailed.value = failed;
          saving.value = false;
        }
      }
    }
  }

  void reset();

  return {
    roots, children, expanded, loadingChildren, failedChildren, moves,
    loading, loadFailed, saving, saveFailed, reset, hasChildren, loadChildren, toggle, move, save,
  };
}

export type AidocHierarchy = ReturnType<typeof useAidocHierarchy>;
