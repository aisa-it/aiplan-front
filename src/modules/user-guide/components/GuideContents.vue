<template>
  <ul class="guide-contents-list">
    <li v-for="page in pages" :key="page.path">
      <div class="guide-contents-row">
        <button
          v-if="page.children.length"
          type="button"
          class="guide-contents-caret"
          :aria-label="t(expanded.has(page.path) ? 'userGuide.collapseSection' : 'userGuide.expandSection')"
          :aria-expanded="expanded.has(page.path)"
          @click="emit('toggle', page.path)"
        >
          <v-icon :icon="expanded.has(page.path) ? 'mdi-chevron-down' : 'mdi-chevron-right'" size="16" />
        </button>
        <span v-else class="guide-contents-caret" aria-hidden="true">•</span>
        <button
          type="button"
          class="guide-contents-link"
          :aria-current="page.path === activePath ? 'page' : undefined"
          @click="emit('select', page.path)"
        >
          {{ page.title }}
        </button>
      </div>
      <GuideContents
        v-if="page.children.length && expanded.has(page.path)"
        class="guide-contents-list--nested"
        :pages="page.children"
        :active-path="activePath"
        :expanded="expanded"
        @select="emit('select', $event)"
        @toggle="emit('toggle', $event)"
      />
    </li>
  </ul>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { GuidePage } from '../model/guide-pages';

defineProps<{
  pages: GuidePage[];
  activePath: string;
  expanded: ReadonlySet<string>;
}>();
const emit = defineEmits<{ select: [path: string]; toggle: [path: string] }>();
const { t } = useI18n();
</script>

<style scoped>
.guide-contents-list {
  list-style: none;
  padding: 2px 6px 6px 10px;
}

.guide-contents-list--nested {
  padding: 0 0 0 16px;
}

.guide-contents-row {
  display: flex;
  align-items: center;
  min-height: 32px;
}

.guide-contents-caret {
  display: grid;
  place-items: center;
  flex: 0 0 20px;
  min-height: 28px;
}

.guide-contents-link {
  flex: 1;
  min-width: 0;
  min-height: 32px;
  padding-block: 4px;
  text-align: start;
  overflow-wrap: anywhere;
}

.guide-contents-link:hover,
.guide-contents-link[aria-current='page'] {
  color: rgb(var(--v-theme-primary));
}
</style>
