import { createSharedComposable, useLocalStorage } from '@vueuse/core';
import { computed, ref } from 'vue';
import { useDisplay } from 'vuetify';

export const useAidocDrawer = createSharedComposable(() => {
  const { width } = useDisplay();
  const temporary = computed(() => width.value <= 760);
  const desktopOpen = useLocalStorage('aidocMenuOpen', true);
  const mobileOpen = ref(false);
  const open = computed({
    get: () => temporary.value ? mobileOpen.value : desktopOpen.value,
    set: (value: boolean) => {
      if (temporary.value) mobileOpen.value = value;
      else desktopOpen.value = value;
    },
  });
  return { open, temporary, mobileOpen };
});
