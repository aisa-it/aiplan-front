// Mention List
import EditorMentionList from '../../components/EditorMentionList.vue';
import tippy, { Instance } from 'tippy.js';

import { nextTick } from 'vue';

// TipTap
import { Mention } from '@tiptap/extension-mention';
import { VueRenderer } from '@tiptap/vue-3';
import { mergeAttributes } from '@tiptap/core';
import { findSuggestionMatch, type Trigger } from '@tiptap/suggestion';

// Stores
import { useProjectStore } from 'src/stores/project-store';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { storeToRefs } from 'pinia';
// types
import { DtoProjectMemberLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const projectStore = useProjectStore();
const workspaceStore = useWorkspaceStore();
const { projectMembers } = storeToRefs(projectStore);
const { workspaceUsers } = storeToRefs(workspaceStore);

function filterValidMembers(list: DtoProjectMemberLight[]) {
  return list.filter((m) => m.member?.is_active && m.member?.username);
}

// Списки участников подгружаются позже импорта модуля, поэтому читаем их
// из сторов при каждом рендере, а не один раз.
const findMember = (attrs: Record<string, any>) =>
  [...projectMembers.value, ...workspaceUsers.value].find(
    (u) => u.member?.id === attrs.id || u.member?.email === attrs.label,
  );

// Штатный поиск видит только текстовый узел прямо перед курсором. Узел
// рвётся на смене марок: «@» без марки, а следующая буква уже с размером
// шрифта, который редактор навешивает по умолчанию (или «@» жирный, а
// дальше нет), — и подсказка закрывается на первой букве. Склеиваем подряд
// идущие текстовые узлы перед курсором и ищем по ним.
const findMatchAcrossMarks = (config: Trigger) => {
  const { $position } = config;
  const parent = $position.parent;
  let index = $position.textOffset ? $position.index() : $position.index() - 1;
  if (index < 0 || !parent.child(index).isText) return null;

  let text = $position.nodeBefore?.text ?? '';
  for (index -= 1; index >= 0; index--) {
    const node = parent.child(index);
    if (!node.isText) break;
    text = node.text + text;
  }

  return findSuggestionMatch({
    ...config,
    // Штатной функции от позиции нужны только pos и текст перед курсором.
    $position: {
      pos: $position.pos,
      nodeBefore: { isText: true, text },
    } as unknown as Trigger['$position'],
  });
};

type PopperState = NonNullable<Instance['popperInstance']>['state'];

// Отступ меню от курсора (offset tippy по умолчанию) плюс зазор до края.
const MENU_GAP = 18;
const MENU_MIN_HEIGHT = 80;

// Меню вставляется внутрь редактора, и контейнеры со скроллом его обрезают.
// Если список не помещается ни под курсором, ни над ним, высота меню
// ограничивается местом на большей стороне, а flip ставит его туда.
const fitMenuHeight = {
  name: 'fitMenuHeight',
  enabled: true,
  phase: 'beforeMain' as const,
  fn({ state }: { state: PopperState }) {
    const menu =
      state.elements.popper.querySelector<HTMLElement>('.mention-menu');
    if (!menu) return;

    const chrome = state.rects.popper.height - menu.offsetHeight;
    const natural =
      state.rects.popper.height + menu.scrollHeight - menu.clientHeight;
    const ref = state.elements.reference.getBoundingClientRect();

    // Видимая область — visualViewport: на мобилках экранная клавиатура
    // уменьшает только её, window.innerHeight остаётся прежним, и без этого
    // меню считает место под курсором свободным и уходит под клавиатуру.
    const viewport = window.visualViewport;
    let top = viewport?.offsetTop ?? 0;
    let bottom = viewport
      ? viewport.offsetTop + viewport.height
      : window.innerHeight;
    for (const parent of state.scrollParents.popper) {
      if (!(parent instanceof Element)) continue;
      const clientTop = parent.getBoundingClientRect().top + parent.clientTop;
      top = Math.max(top, clientTop);
      bottom = Math.min(bottom, clientTop + parent.clientHeight);
    }

    const below = bottom - ref.bottom - MENU_GAP;
    const above = ref.top - top - MENU_GAP;

    if (natural <= Math.max(below, above)) {
      menu.style.maxHeight = '';
      state.rects.popper.height = natural;
      return;
    }

    const menuHeight = Math.max(
      Math.max(below, above) - chrome,
      MENU_MIN_HEIGHT,
    );
    menu.style.maxHeight = `${menuHeight}px`;
    state.rects.popper.height = chrome + menuHeight;
  },
};

export const useMention = (
  getMembers?: (search: string) => Promise<Array<DtoProjectMemberLight> | void>,
) => {
  const suggestion = {
    findSuggestionMatch: findMatchAcrossMarks,
    items: async ({ query }) => {
      let items: Array<DtoProjectMemberLight> = [];

      if (getMembers) {
        try {
          const result = await getMembers(query);

          if (result) {
            items = filterValidMembers(result);
          }
        } catch (error) {
          console.error('Error fetching members:', error);
        }
      }

      return items;
    },

    render: () => {
      let component: VueRenderer | undefined;
      // Попапа может не быть: без clientRect (позиция курсора ещё не
      // известна) он не создаётся, поэтому все обращения — через popup?.
      let popup: any;

      const showPopup = (props: any) => {
        if (!props.clientRect || !component) {
          return;
        }

        if (!popup) {
          popup = tippy('body', {
            getReferenceClientRect: props.clientRect,
            appendTo: () => props.editor.view.dom.offsetParent,
            content: component.element,
            showOnCreate: true,
            interactive: true,
            trigger: 'manual',
            placement: 'bottom-start',
            popperOptions: { modifiers: [fitMenuHeight] },
          });
          return;
        }

        popup[0]?.setProps({
          getReferenceClientRect: props.clientRect,
        });

        if (!popup[0]?.state?.isVisible || !popup[0]?.state?.isShown) {
          popup[0]?.show();
        }
      };

      // Список приходит с сервера на каждую букву, и пока ответ в пути, в
      // меню старый список со старым диапазоном замены. Enter в этот момент
      // вставил бы упоминание вместо «@Аг» и оставил «и» хвостом, а поздний
      // ответ после Escape открыл бы меню снова. Поэтому Enter откладывается
      // до ответа на текущий запрос, а Escape запоминает диапазон: меню снова
      // открывает только запрос длиннее отменённого или любая клавиша (набор
      // на мобильной клавиатуре keydown не даёт, поэтому одной клавиши мало).
      let renderedRange: { from: number; to: number } | undefined;
      let pendingEnterRange: { from: number; to: number } | undefined;
      let dismissedRange: { from: number; to: number } | undefined;

      const sameRange = (
        a?: { from: number; to: number },
        b?: { from: number; to: number },
      ) => !!a && !!b && a.from === b.from && a.to === b.to;

      return {
        onStart: (props: any) => {
          component = new VueRenderer(EditorMentionList, {
            props,
            editor: props.editor,
          });
          renderedRange = props.range;

          showPopup(props);
        },

        async onUpdate(props: any) {
          component?.updateProps(props);
          renderedRange = props.range;
          if (
            dismissedRange &&
            (props.range.from !== dismissedRange.from ||
              props.range.to > dismissedRange.to)
          ) {
            dismissedRange = undefined;
          }
          if (!dismissedRange) showPopup(props);

          if (pendingEnterRange && sameRange(pendingEnterRange, props.range)) {
            pendingEnterRange = undefined;
            // Выбор сбрасывается на первый пункт наблюдателем списка — ждём его.
            await nextTick();
            component?.ref?.onKeyDown?.({
              event: new KeyboardEvent('keydown', { key: 'Enter' }),
            });
          }
        },

        onKeyDown(props: any) {
          if (props.event.key === 'Escape') {
            dismissedRange = props.range;
            pendingEnterRange = undefined;
            popup?.[0]?.hide();

            return true;
          }

          if (
            props.event.key === 'Enter' &&
            !sameRange(renderedRange, props.range)
          ) {
            pendingEnterRange = props.range;
            return true;
          }

          dismissedRange = undefined;
          pendingEnterRange = undefined;
          if (!popup?.[0]?.state?.isVisible || !popup?.[0]?.state?.isShown) {
            popup?.[0]?.show();
          }

          return component?.ref?.onKeyDown?.(props) ?? false;
        },

        onExit() {
          renderedRange = undefined;
          pendingEnterRange = undefined;
          dismissedRange = undefined;
          popup?.[0]?.destroy();
          popup = undefined;
          component?.destroy();
          component = undefined;
        },
      };
    },
  };

  const mention = Mention.configure({
    HTMLAttributes: {
      class: 'mention',
    },
    suggestion,
    renderText({ options, node }) {
      const userName = findMember(node.attrs);

      return `${options.suggestion.char ?? '@'}${
        userName?.member?.username ?? node.attrs.id
      }`;
    },
    renderHTML({ options, node }) {
      const userName = findMember(node.attrs);
      //TODO: options.suggestion.char почему-то стал отдавать undefined, временно закрыл @
      return [
        'span',
        mergeAttributes(this.HTMLAttributes, options.HTMLAttributes),
        `${options.suggestion.char ?? '@'}${
          userName?.member?.username ?? node.attrs.id
        }`,
      ];
    },
  });

  return { mention };
};
