<template>
  <v-dialog v-model="open" class="user-guide-dialog" :aria-labelledby="titleId">
    <v-card ref="dialogCard" class="user-guide-card">
      <header class="user-guide-toolbar">
        <v-btn
          icon
          variant="text"
          color="text"
          size="x-small"
          :aria-label="t('userGuide.contents')"
          :aria-expanded="contentsOpen"
          :aria-controls="contentsOpen ? contentsId : undefined"
          @click="contentsOpen = !contentsOpen"
        ><MenuIcon /></v-btn>
        <v-btn
          icon="mdi-chevron-left"
          variant="text"
          color="text"
          size="x-small"
          :aria-label="t('userGuide.previous')"
          :disabled="!previousPage"
          @click="previousPage && selectPage(previousPage.path)"
        />
        <v-btn
          icon="mdi-chevron-right"
          variant="text"
          color="text"
          size="x-small"
          :aria-label="t('userGuide.next')"
          :disabled="!nextPage"
          @click="nextPage && selectPage(nextPage.path)"
        />
        <h2 :id="titleId" class="user-guide-title">{{ t('sidebar.userGuide') }}</h2>
        <v-btn
          icon
          variant="text"
          color="text"
          size="x-small"
          :aria-label="t('common.actions.close')"
          @click="open = false"
        ><CloseIcon /></v-btn>
      </header>

      <div class="user-guide-body" :class="{ 'user-guide-body--narrow': narrow }">
        <button
          v-if="narrow && contentsOpen"
          type="button"
          class="user-guide-scrim"
          aria-hidden="true"
          tabindex="-1"
          @click="contentsOpen = false"
        />
        <nav v-if="contentsOpen" :id="contentsId" class="user-guide-contents" :aria-label="t('userGuide.contents')">
          <label class="user-guide-search">
            <SearchIcon />
            <input
              v-model="query"
              type="search"
              autocomplete="off"
              :aria-label="t('common.actions.search')"
              :placeholder="t('common.actions.search')"
            />
          </label>
          <div class="user-guide-contents-scroll">
            <div v-if="query.trim() && searchState === 'loading'" class="user-guide-search-message text-center">
              <DefaultLoader :size="24" :width="3" :aria-label="t('common.states.loading')" />
            </div>
            <div v-else-if="query.trim() && searchState === 'error'" class="user-guide-search-message" role="alert">
              <p>{{ t('userGuide.searchError') }}</p>
              <v-btn size="small" variant="text" color="primary" @click="retrySearch">
                {{ t('userGuide.retry') }}
              </v-btn>
            </div>
            <p v-else-if="searchResults && !searchResults.length && contentsState === 'ready'" class="user-guide-search-message">
              {{ t('userGuide.noResults') }}
            </p>
            <GuideContents
              v-else
              :pages="searchResults ?? pages"
              :active-path="activePath"
              :expanded="expanded"
              @select="selectPage"
              @toggle="toggleSection"
            />
          </div>
        </nav>

        <div ref="articleScroll" class="user-guide-reading" :inert="narrow && contentsOpen" tabindex="-1">
          <div v-if="contentsState === 'loading' || (activePath && articleState === 'loading')" class="user-guide-state">
            <DefaultLoader :aria-label="t('common.states.loading')" />
          </div>
          <div v-else-if="contentsState === 'error' || articleState === 'error'" class="user-guide-state" role="alert">
            <p>{{ t(contentsState === 'error' ? 'userGuide.contentsError' : 'userGuide.articleError') }}</p>
            <v-btn variant="outlined" color="primary" @click="contentsState === 'error' ? retryContents() : retryArticle()">
              {{ t('userGuide.retry') }}
            </v-btn>
          </div>
          <p v-else-if="!activePath" class="user-guide-state">{{ t('userGuide.empty') }}</p>
          <article v-else class="guide-article" v-html="articleHtml" @click="onArticleClick" />
        </div>
      </div>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue';
import { useElementSize } from '@vueuse/core';
import { useDisplay } from 'vuetify';
import { useI18n } from 'vue-i18n';
import MenuIcon from '@/components/icons/MenuIcon.vue';
import CloseIcon from '@/components/icons/CloseIcon.vue';
import SearchIcon from '@/components/icons/SearchIcon.vue';
import DefaultLoader from '@/components/loaders/DefaultLoader.vue';
import { useAppTheme } from '@/composables/useAppTheme';
import GuideContents from './GuideContents.vue';
import { useUserGuide } from '../composables/useUserGuide';
import { guideAncestors } from '../model/guide-pages';
import { renderGuideMarkdown } from '../model/guide-markdown';

const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const { isDark } = useAppTheme();
const titleId = useId();
const contentsId = useId();
const dialogCard = ref<HTMLElement>();
const { width: dialogWidth } = useElementSize(dialogCard);
const { width: viewportWidth } = useDisplay();
const narrow = computed(() => (dialogWidth.value || viewportWidth.value) <= 780);
const contentsOpen = ref(!narrow.value);
const articleScroll = ref<HTMLElement>();
const expanded = ref(new Set<string>());
const {
  pages, flatPages, activePath, markdown, query, searchResults,
  contentsState, articleState, searchState, retryContents, retryArticle, retrySearch,
} = useUserGuide(open);
const activeIndex = computed(() => flatPages.value.findIndex((page) => page.path === activePath.value));
const previousPage = computed(() => flatPages.value[activeIndex.value - 1]);
const nextPage = computed(() => activeIndex.value < 0 ? undefined : flatPages.value[activeIndex.value + 1]);
const articleHtml = computed(() => renderGuideMarkdown(markdown.value, activePath.value, flatPages.value, isDark.value ? 'dark' : 'light'));

watch([open, narrow], ([isOpen, isNarrow]) => {
  if (isOpen) contentsOpen.value = !isNarrow;
});

watch(activePath, () => { articleScroll.value?.scrollTo(0, 0); });

function toggleSection(path: string) {
  if (expanded.value.has(path)) expanded.value.delete(path);
  else expanded.value.add(path);
}

function selectPage(path: string) {
  const ancestors = guideAncestors(pages.value, path);
  if (!ancestors) return;
  for (const ancestor of ancestors) expanded.value.add(ancestor);
  activePath.value = path;

  if (narrow.value && contentsOpen.value) {
    contentsOpen.value = false;
    void nextTick(() => articleScroll.value?.focus());
  }
}

function onArticleClick(event: MouseEvent) {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[data-guide-page]');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  if (link.dataset.guidePage) selectPage(link.dataset.guidePage);
}
</script>

<style scoped src="./UserGuideDialog.css"></style>
