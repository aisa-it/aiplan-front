import {
  EDITOR_HIGHLIGHT_COLORS,
  EDITOR_TEXT_COLORS,
} from '../constants/editor.constants';
import type { EditorColorOption } from '../model/editor.types';

type EditorThemeName = 'light' | 'dark';

interface ParsedColor {
  rgb: number[];
  alpha?: string;
}

const componentToHex = (value: number) =>
  Math.round(value).toString(16).padStart(2, '0').toUpperCase();

const rgbToHex = (rgb: number[]) => `#${rgb.map(componentToHex).join('')}`;

const parseColor = (value: string): ParsedColor | undefined => {
  const hex = /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value)?.[1];
  if (hex) {
    const expandedHex = hex.length <= 4 ? [...hex].map((digit) => digit.repeat(2)).join('') : hex;
    return {
      rgb: [0, 2, 4].map((offset) => parseInt(expandedHex.slice(offset, offset + 2), 16)),
      alpha: expandedHex.slice(6) || undefined,
    };
  }

  if (!/^rgba?\(/i.test(value)) return undefined;
  const components = value.match(/[\d.]+%?/g);
  if (!components || components.length < 3) return undefined;

  const alpha = components[3];
  const asChannel = (component: string, scale: number) =>
    component.endsWith('%') ? Number.parseFloat(component) * (255 / 100) : Number(component) * scale;
  return {
    rgb: components.slice(0, 3).map((component) => Math.round(asChannel(component, 1))),
    alpha: alpha === undefined ? undefined : componentToHex(asChannel(alpha, 255)),
  };
};

const findColor = (value: string, colors: EditorColorOption[]) => {
  const normalized = value.toUpperCase();
  return colors.find(
    (color) =>
      color.light.toUpperCase() === normalized ||
      color.dark.toUpperCase() === normalized,
  );
};

function adaptCustomColor(rgb: number[], theme: EditorThemeName, background: boolean) {
  const min = Math.min(...rgb);
  const max = Math.max(...rgb);
  const lightness = (min + max) / (2 * 255);
  const needsLighterColor = (theme === 'dark') !== background;
  const reflect = needsLighterColor ? lightness < 0.4 : lightness > 0.6;
  if (!reflect) return undefined;

  // Reflect HSL lightness by shifting all RGB channels equally, preserving hue and saturation.
  const shift = 255 - min - max;
  return rgbToHex(rgb.map((channel) => channel + shift));
}

export const normalizeEditorColors = (
  content: string,
  theme: EditorThemeName,
) => {
  const template = document.createElement('template');
  template.innerHTML = content;
  let changed = false;

  for (const element of template.content.querySelectorAll<HTMLElement>(
    '[style], [data-color], [data-icon-color]',
  )) {
    for (const property of ['color', 'background-color'] as const) {
      const background = property === 'background-color';
      const inlineColor = element.style.getPropertyValue(property);
      const highlightColor = background && element.tagName === 'MARK'
        ? element.getAttribute('data-color')
        : null;
      // Older saves can leave the highlight attribute out of sync with its inline color.
      const value = inlineColor || highlightColor || '';
      const parsed = parseColor(value);
      if (!parsed) continue;
      const currentHex = rgbToHex(parsed.rgb);
      const palette = background ? EDITOR_HIGHLIGHT_COLORS : EDITOR_TEXT_COLORS;
      const color = findColor(currentHex, palette)?.[theme] ?? adaptCustomColor(parsed.rgb, theme, background);
      const themedValue = color && color.toUpperCase() !== currentHex
        ? `${color}${parsed.alpha ?? ''}`
        : value;
      if (themedValue !== inlineColor) {
        element.style.setProperty(property, themedValue, element.style.getPropertyPriority(property));
        changed = true;
      }

      const normalizedColor = element.style.getPropertyValue(property);
      if (highlightColor !== null && highlightColor !== normalizedColor) {
        // TipTap reads data-color before the inline background when parsing a highlight.
        element.setAttribute('data-color', normalizedColor);
        changed = true;
      }
    }

    const iconColor = element.getAttribute('data-icon-color');
    if (iconColor) {
      const themedIconColor = findColor(iconColor, EDITOR_TEXT_COLORS)?.[theme];
      if (themedIconColor && themedIconColor.toUpperCase() !== iconColor.toUpperCase()) {
        element.setAttribute('data-icon-color', themedIconColor);
        changed = true;
      }
    }
  }
  return changed ? template.innerHTML : content;
};

export const normalizeEditorContent = (content: string, theme: EditorThemeName) =>
  normalizeEditorColors(content.replaceAll('\t', '&nbsp;&nbsp;&nbsp;&nbsp;'), theme);
