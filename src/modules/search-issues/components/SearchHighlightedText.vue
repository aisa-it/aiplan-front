<template>
  <template v-for="(part, index) in parts" :key="index">
    <b v-if="part.bold">{{ part.text }}</b>
    <template v-else>{{ part.text }}</template>
  </template>
  <template v-if="remaining">
    ... {{ t('searchIssues.moreMatchesPrefix') }} <b>{{ remaining }}</b>
    {{ t('searchIssues.matchCount', remaining) }}
  </template>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{ text: string; limit?: number }>();
const { t } = useI18n();
const decoder = document.createElement('textarea');

// Decode entities after escaping literal markup. Vue renders every token as text.
const decode = (value: string) => {
  decoder.innerHTML = value.replace(/</g, '&lt;');
  return decoder.value;
};
const tokens = computed(() => {
  let bold = false;
  return decode(props.text).split(/(<\/?b>)/gi).flatMap((text) => {
    if (/^<\/?b>$/i.test(text)) {
      bold = !text.startsWith('</');
      return [];
    }
    return text ? [{ text, bold }] : [];
  });
});
const cutoff = computed(() => {
  const text = tokens.value.map((part) => part.text).join('');
  if (!props.limit || text.length <= props.limit) return text.length;
  const snippet = text.slice(0, props.limit);
  return snippet.replace(/[\p{L}\p{N}]+$/u, '').trimEnd().length || snippet.length;
});
const parts = computed(() => {
  let available = cutoff.value;
  return tokens.value.flatMap((part) => {
    if (available <= 0) return [];
    const text = part.text.slice(0, available);
    available -= text.length;
    return [{ ...part, text }];
  });
});
const remaining = computed(() => {
  let offset = 0;
  return tokens.value.filter((part) => {
    const hidden = part.bold && offset >= cutoff.value;
    offset += part.text.length;
    return hidden;
  }).length;
});
</script>
