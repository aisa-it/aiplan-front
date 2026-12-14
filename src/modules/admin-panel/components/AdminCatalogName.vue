<template>
  <template v-for="(part, index) in parts" :key="index">
    <strong v-if="part.highlighted">{{ part.text }}</strong>
    <template v-else>{{ part.text }}</template>
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ name?: string; highlighted?: string }>();

const parts = computed(() => {
  const { name, highlighted } = props;
  if (!highlighted || highlighted === name) return [{ text: name, highlighted: false }];

  const template = document.createElement('template');
  template.innerHTML = highlighted;
  const result = Array.from(template.content.childNodes, (node) => ({
    text: node.textContent ?? '',
    highlighted: node instanceof HTMLElement && ['B', 'STRONG', 'MARK'].includes(node.tagName),
  }));

  return name !== undefined && result.map(({ text }) => text).join('') !== name
    ? [{ text: name, highlighted: false }]
    : result;
});
</script>
