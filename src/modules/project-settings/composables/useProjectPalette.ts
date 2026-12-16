import { computed } from 'vue';
import { useAppTheme } from '@/composables/useAppTheme';

const lightPalette = [
  '#0E224C', '#0E5159', '#205024', '#6F551C', '#664500', '#411111', '#66214D',
  '#1C3A80', '#14757F', '#2E7032', '#9F792A', '#A36100', '#7F2222', '#963171',
  '#2A52B3', '#1A99A5', '#3C9040', '#CF9D39', '#E07D00', '#BD3434', '#C64195',
  '#1F66FF', '#05A5B4', '#1DAF22', '#FF9200', '#FF5F00', '#FF0505', '#FD0080',
];
const darkPalette = [
  '#78A0FF', '#34B3BF', '#56AA5A', '#EAB959', '#FF9A20', '#E35555', '#E35CB0',
  '#9EBCFF', '#62C4CD', '#7CBE80', '#F1CD89', '#FFB860', '#F08282', '#EB82C2',
  '#B1CAFF', '#90D5DB', '#A2D2A6', '#F7E1B9', '#FFD6A0', '#FFAFAF', '#F3A8D4',
  '#6A8DE6', '#4AA0A8', '#679A6A', '#D4B572', '#F29A4D', '#D15A5A', '#D16FA6',
];

export function useProjectPalette() {
  const { isDark } = useAppTheme();
  const palette = computed(() => isDark.value ? darkPalette : lightPalette);

  function getThemeColor(color?: string | null) {
    if (!color) return '';
    const normalized = color.toUpperCase();
    if (palette.value.includes(normalized)) return color;
    const oppositePalette = isDark.value ? lightPalette : darkPalette;
    return palette.value[oppositePalette.indexOf(normalized)] ?? color;
  }

  return { isDark, palette, getThemeColor };
}
