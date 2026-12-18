import { storeToRefs } from 'pinia';
import { computed, ref, shallowRef, watch, type Ref } from 'vue';
import lunr from 'lunr';
import installStemmerSupport from 'lunr-languages/lunr.stemmer.support';
import installRussianStemmer from 'lunr-languages/lunr.ru';
import { useUtilsStore } from '@/stores/utils-store';
import { GuideService } from '../guide.service';
import { flattenGuidePages, GUIDE_PATH, type GuidePage } from '../model/guide-pages';

installStemmerSupport(lunr);
installRussianStemmer(lunr);

type LoadState = 'loading' | 'ready' | 'error';

export function useUserGuide(open: Ref<boolean>) {
  const { version } = storeToRefs(useUtilsStore());
  const pages = shallowRef<GuidePage[]>([]);
  const flatPages = computed(() => flattenGuidePages(pages.value));
  const activePath = ref('');
  const markdown = ref('');
  const query = ref('');
  const searchIndex = shallowRef<lunr.Index>();
  let indexedVersion: string | undefined;

  const contentsState = ref<LoadState>('loading');
  const articleState = ref<LoadState>('loading');
  const searchState = ref<LoadState>('loading');
  const contentsAttempt = ref(0);
  const articleAttempt = ref(0);
  const searchAttempt = ref(0);

  const searchResults = computed(() => {
    const text = query.value.trim();
    if (!text || !searchIndex.value) return null;

    const byReference = new Map(
      flatPages.value.map((page) => [decodeURIComponent(page.path.slice(GUIDE_PATH.length)), page]),
    );
    try {
      const matches = searchIndex.value.search(text).flatMap((result) => {
        const page = byReference.get(result.ref);
        return page ? [{ page, score: result.score }] : [];
      });
      return matches
        .sort((a, b) => b.score - a.score || a.page.title.localeCompare(b.page.title, 'ru'))
        .map(({ page }) => ({ ...page, children: [] }));
    } catch (error) {
      if (error instanceof lunr.QueryParseError) return [];
      throw error;
    }
  });

  watch([open, contentsAttempt], async ([isOpen], _, onCleanup) => {
    activePath.value = '';
    if (!isOpen) return;

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    contentsState.value = 'loading';
    pages.value = [];
    try {
      const result = await GuideService.getPages(controller.signal);
      if (controller.signal.aborted) return;
      pages.value = result;
      activePath.value = result[0]?.path ?? '';
      contentsState.value = 'ready';
    } catch {
      if (!controller.signal.aborted) contentsState.value = 'error';
    }
  }, { immediate: true });

  watch([open, activePath, articleAttempt], async ([isOpen, path], _, onCleanup) => {
    if (!isOpen || !path) return;

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    articleState.value = 'loading';
    markdown.value = '';
    try {
      const text = await GuideService.getArticle(path, controller.signal);
      if (controller.signal.aborted) return;
      markdown.value = text;
      articleState.value = 'ready';
    } catch {
      if (!controller.signal.aborted) articleState.value = 'error';
    }
  });

  watch([open, version, searchAttempt], async ([isOpen, currentVersion], _, onCleanup) => {
    if (!isOpen || (searchIndex.value && indexedVersion === currentVersion)) return;

    const controller = new AbortController();
    onCleanup(() => controller.abort());
    searchState.value = 'loading';
    searchIndex.value = undefined;
    try {
      const data = await GuideService.getSearchIndex(currentVersion, controller.signal);
      if (controller.signal.aborted) return;
      searchIndex.value = lunr.Index.load(data);
      indexedVersion = currentVersion;
      searchState.value = 'ready';
    } catch {
      if (!controller.signal.aborted) searchState.value = 'error';
    }
  }, { immediate: true });

  return {
    pages, flatPages, activePath, markdown, query, searchResults,
    contentsState, articleState, searchState,
    retryContents: () => { contentsAttempt.value++; },
    retryArticle: () => { articleAttempt.value++; },
    retrySearch: () => { searchAttempt.value++; },
  };
}
