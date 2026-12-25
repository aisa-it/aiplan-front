import type { DtoDoc, DtoDocFavorites, DtoDocLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { computed, reactive, ref, shallowRef, watch, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { toast } from '@/modules/toast';
import { docsApi } from '@/services/clients';

type DocumentSummary = DtoDocLight & { slug?: string };
export type AidocDocument = DtoDoc & { slug?: string };
type LoadState = 'loading' | 'ready' | 'error';

export type AidocEntry = {
  id: string;
  title: string;
  path: string;
  shortUrl?: string;
  hasChildren: boolean;
};

function toEntry(doc?: DocumentSummary, id = doc?.id): AidocEntry | undefined {
  if (!id) return;
  return {
    id,
    title: doc?.title ?? '',
    path: doc?.slug || id,
    shortUrl: doc?.short_url,
    hasChildren: !!doc?.has_child_docs,
  };
}

export function toAidocEntries(docs?: DocumentSummary[]) {
  return (docs ?? []).flatMap((doc) => toEntry(doc) ?? []);
}

function toFavorites(docs?: DtoDocFavorites[]) {
  return (docs ?? []).flatMap((item) => toEntry(item.doc, item.doc_id) ?? []);
}

export function useAidocDocuments(workspace: Ref<string>, selectedRef: Ref<string>) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const roots = ref<AidocEntry[]>([]);
  const favorites = ref<AidocEntry[]>([]);
  const rootsState = ref<LoadState>('loading');
  const favoritesState = ref<LoadState>('loading');
  const children = reactive(new Map<string, AidocEntry[]>());
  const expanded = reactive(new Set<string>());
  const pendingFavorites = reactive(new Set<string>());
  const loadingChildren = reactive(new Set<string>());
  const failedChildren = reactive(new Set<string>());
  const childRequests = new Map<string, Promise<AidocEntry[] | undefined>>();
  const activeDocument = shallowRef<AidocDocument>();
  const documentState = ref<LoadState>('loading');
  const documentRetry = ref(0);
  let workspaceSignal: AbortSignal;
  let latestRootsRequest = 0;
  let childrenRevision = 0;
  let documentRevision = 0;

  const favoriteIds = computed(() => new Set(favorites.value.map((doc) => doc.id)));
  const selectedEntry = computed(() => [...roots.value, ...Array.from(children.values()).flat()].find(matchesRoute));
  const selectedDocument = computed(() => selectedEntry.value ?? toEntry(activeDocument.value) ??
    favorites.value.find(matchesRoute));
  const selectedId = computed(() => selectedDocument.value?.id ?? selectedRef.value);

  function matchesRoute(doc: AidocEntry) {
    return doc.id === selectedRef.value || doc.path === selectedRef.value;
  }

  async function loadRoots() {
    const signal = workspaceSignal;
    const request = ++latestRootsRequest;
    rootsState.value = 'loading';
    try {
      const { data } = await docsApi.getRootDocList(workspace.value, { signal });
      if (signal.aborted || request !== latestRootsRequest) return;
      roots.value = toAidocEntries(data);
      restoreExpanded(roots.value);
      rootsState.value = 'ready';
    } catch {
      if (!signal.aborted && request === latestRootsRequest) rootsState.value = 'error';
    }
  }

  async function loadFavorites() {
    const signal = workspaceSignal;
    favoritesState.value = 'loading';
    try {
      const { data } = await docsApi.getFavoriteDocList(workspace.value, { signal });
      if (signal.aborted) return;
      favorites.value = toFavorites(data);
      favoritesState.value = 'ready';
    } catch {
      if (!signal.aborted) favoritesState.value = 'error';
    }
  }

  watch(workspace, (slug, _, onCleanup) => {
    const controller = new AbortController();
    workspaceSignal = controller.signal;
    onCleanup(() => controller.abort());
    roots.value = [];
    favorites.value = [];
    clearChildren();
    expanded.clear();
    pendingFavorites.clear();
    if (!slug) return;
    void loadRoots();
    void loadFavorites();
  }, { immediate: true });

  function clearChildren() {
    childrenRevision++;
    children.clear();
    childRequests.clear();
    loadingChildren.clear();
    failedChildren.clear();
  }

  async function loadChildren(id: string) {
    const cached = children.get(id);
    if (cached) {
      if (expanded.has(id)) restoreExpanded(cached);
      return cached;
    }
    const pending = childRequests.get(id);
    if (pending) return pending;

    const signal = workspaceSignal;
    const revision = childrenRevision;
    const isCurrent = () => !signal.aborted && revision === childrenRevision;
    loadingChildren.add(id);
    failedChildren.delete(id);
    const request = docsApi.getChildDocList(workspace.value, id, { signal })
      .then(({ data }) => {
        if (!isCurrent()) return;
        const entries = toAidocEntries(data);
        children.set(id, entries);
        if (expanded.has(id)) restoreExpanded(entries);
        return entries;
      })
      .catch(() => {
        if (isCurrent()) failedChildren.add(id);
        return undefined;
      })
      .finally(() => {
        if (!isCurrent()) return;
        loadingChildren.delete(id);
        childRequests.delete(id);
      });
    childRequests.set(id, request);
    return request;
  }

  function restoreExpanded(entries: AidocEntry[]) {
    for (const { id, hasChildren } of entries) {
      if (hasChildren && expanded.has(id)) void loadChildren(id);
    }
  }

  function toggleChildren(id: string) {
    if (expanded.delete(id)) return;
    expanded.add(id);
    void loadChildren(id);
  }

  function getAncestorIds(id: string) {
    const parents = new Map<string, string>();
    for (const [parent, nodes] of children) {
      for (const node of nodes) parents.set(node.id, parent);
    }
    const ancestors: string[] = [];
    for (let parent = parents.get(id); parent; parent = parents.get(parent)) {
      ancestors.push(parent);
    }
    return ancestors.reverse();
  }

  watch([workspace, selectedRef, documentRetry], async ([slug, path, retry], [previousWorkspace, , previousRetry], onCleanup) => {
    const current = activeDocument.value;
    const sameDocument = current && slug === previousWorkspace && (path === current.id || path === current.slug);
    if (sameDocument && retry === previousRetry) return;
    if (!sameDocument) {
      activeDocument.value = undefined;
      documentState.value = 'loading';
    }
    if (!slug || !path) return;
    const controller = new AbortController();
    const { signal } = controller;
    const revision = documentRevision;
    onCleanup(() => controller.abort());
    try {
      const { data } = await docsApi.getDoc(slug, encodeURIComponent((sameDocument && current.id) || path), { signal });
      if (signal.aborted || revision !== documentRevision) return;
      if (!data?.id) {
        if (!sameDocument) documentState.value = 'error';
        return;
      }
      activeDocument.value = data;
      documentState.value = 'ready';
    } catch {
      if (!signal.aborted && revision === documentRevision && !sameDocument) documentState.value = 'error';
    }
  }, { immediate: true });

  watch([activeDocument, rootsState], async ([doc, state], _, onCleanup) => {
    if (!doc?.id || state !== 'ready') return;
    let active = true;
    onCleanup(() => { active = false; });

    let level = roots.value;
    // API breadcrumbs start with the document, but children are loaded from the root down.
    const ancestors = doc.breadcrumbs?.length ? doc.breadcrumbs.slice().reverse() : getAncestorIds(doc.id);
    for (const id of ancestors) {
      if (id === doc.id || !level.some((entry) => entry.id === id)) continue;
      expanded.add(id);
      const entries = await loadChildren(id);
      if (!active || !entries) return;
      level = entries;
    }
  });

  function retryDocument() {
    documentRetry.value++;
  }

  function refreshActiveDocument(target: { workspaceSlug: string; docId: string }) {
    if (target.workspaceSlug === workspace.value && target.docId === activeDocument.value?.id) retryDocument();
  }

  function applyDocumentUpdate(target: { workspaceSlug: string; docId: string }, update: AidocDocument) {
    const current = activeDocument.value;
    if (target.workspaceSlug !== workspace.value || !current || target.docId !== current.id) return;
    documentRevision++;
    activeDocument.value = { ...current, ...update };
  }

  async function refreshAfterCreate(parentId?: string) {
    if (!parentId) {
      await loadRoots();
      return;
    }

    for (const list of [roots.value, favorites.value, ...children.values()]) {
      const parent = list.find(({ id }) => id === parentId);
      if (parent) parent.hasChildren = true;
    }

    const signal = workspaceSignal;
    // Let any request started before the document was created finish before reloading.
    await childRequests.get(parentId);
    if (signal.aborted) return;
    children.delete(parentId);
    if (expanded.has(parentId)) await loadChildren(parentId);
  }

  async function refreshAfterHierarchyChange() {
    clearChildren();
    void loadFavorites();
    await loadRoots();
  }

  async function copyLink(doc: Pick<AidocEntry, 'id' | 'shortUrl'>) {
    try {
      const href = doc.shortUrl || router.resolve({
        name: 'aidoc-short-link',
        params: { workspaceSlug: workspace.value, docId: doc.id },
      }).href;
      await navigator.clipboard.writeText(new URL(href, window.location.origin).href);
      toast.success(t('aidoc.linkCopied'));
    } catch {
      toast.error(t('aidoc.copyLinkError'));
    }
  }

  async function toggleFavorite(doc: AidocEntry) {
    if (favoritesState.value !== 'ready' || pendingFavorites.has(doc.id)) return;
    const slug = workspace.value;
    const signal = workspaceSignal;
    const removing = favoriteIds.value.has(doc.id);
    pendingFavorites.add(doc.id);

    try {
      if (removing) {
        await docsApi.removeDocFromFavorites(slug, doc.id, { signal });
        if (signal.aborted) return;
        favorites.value = favorites.value.filter(({ id }) => id !== doc.id);
      } else {
        const { data } = await docsApi.addDocToFavorites(slug, { doc: doc.id }, { signal });
        if (signal.aborted) return;
        const added = data?.doc ? toEntry(data.doc, doc.id) ?? doc : doc;
        favorites.value = [...favorites.value, added]
          .sort((a, b) => a.title.localeCompare(b.title, locale.value, { sensitivity: 'base' }));
      }
      toast.success(t(removing ? 'aidoc.favoriteRemoved' : 'aidoc.favoriteAdded'));
    } catch {
      // Ошибку запроса показывает общий интерцептор.
    } finally {
      if (!signal.aborted) pendingFavorites.delete(doc.id);
    }
  }

  return {
    roots, rootsState, favorites, favoritesState, favoriteIds, pendingFavorites,
    children, expanded, loadingChildren, failedChildren, selectedId, selectedDocument,
    activeDocument, documentState, retryDocument, refreshActiveDocument, applyDocumentUpdate,
    loadRoots, loadFavorites, loadChildren, toggleChildren, toggleFavorite, copyLink,
    getAncestorIds, refreshAfterCreate, refreshAfterHierarchyChange,
  };
}

export type AidocDocuments = ReturnType<typeof useAidocDocuments>;
