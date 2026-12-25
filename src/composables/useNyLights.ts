import { computed } from 'vue';
import { useLocalStorage } from '@vueuse/core';
import { useUtilsStore } from 'src/stores/utils-store';

// Гирлянда новогодней темы: включена, пока пользователь не выключил её в
// «Оформлении». Ref реактивный и общий для всех мест с этим ключом, поэтому
// переключение применяется сразу, без перезагрузки страницы.
export const useNyLights = () =>
  useLocalStorage<'enable' | 'disable'>('lights', 'enable');

// Гирлянда реально висит на странице. По этому же условию шапка держит под
// ней отступ, а дровер его компенсирует — менять их только вместе.
export const useNyLightsVisible = () => {
  const utilsStore = useUtilsStore();
  const lights = useNyLights();
  return computed(() => utilsStore.ny === true && lights.value === 'enable');
};
