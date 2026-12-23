<template>
  <div class="journal-comment">
    <!-- текст комментария — только как текст: разметка в нём не исполняется -->
    <div
      ref="textEl"
      v-text="text"
      class="journal-comment__text"
      :class="{ 'journal-comment__text--cut': !expanded }"
    />
    <q-btn
      v-if="isCut || expanded"
      flat
      dense
      no-caps
      size="sm"
      class="journal-comment__toggle"
      :label="expanded ? 'Свернуть' : 'Показать полностью'"
      @click="emits('update:expanded', !expanded)"
    />
  </div>
</template>

<script setup lang="ts">
// Текст комментария записи работ в журнале: длиннее трёх строк — обрезается и
// раскрывается по кнопке. Раскрытость хранит вкладка: журнал перечитывается по
// таймеру, и раскрытый текст не должен схлопываться.
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{
  text: string;
  expanded: boolean;
}>();

const emits = defineEmits<{
  'update:expanded': [value: boolean];
}>();

const textEl = ref<HTMLElement | null>(null);
const isCut = ref(false);

// у раскрытого текста обрезки нет — мерить нечего, кнопку держит expanded
const measure = () => {
  const el = textEl.value;
  if (!el || props.expanded) return;
  isCut.value = el.scrollHeight > el.clientHeight + 1;
};

let observer: ResizeObserver | undefined;

onMounted(() => {
  measure();
  // ширина карточки меняется вместе с окном и панелью задачи
  if (textEl.value && typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure);
    observer.observe(textEl.value);
  }
});

watch(
  () => [props.text, props.expanded],
  async () => {
    await nextTick();
    measure();
  },
);

onBeforeUnmount(() => observer?.disconnect());
</script>

<style scoped lang="scss">
.journal-comment {
  min-width: 0;
}

.journal-comment__text {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 18px;
}

.journal-comment__text--cut {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  overflow: hidden;
}

.journal-comment__toggle {
  margin-left: -4px;
}
</style>
