// Mention List
import EditorMentionList from '../../components/EditorMentionList.vue';
import tippy, { Instance } from 'tippy.js';

// TipTap
import { Mention } from '@tiptap/extension-mention';
import { VueRenderer } from '@tiptap/vue-3';
import { mergeAttributes } from '@tiptap/core';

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

    let top = 0;
    let bottom = window.innerHeight;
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

      return {
        onStart: (props: any) => {
          component = new VueRenderer(EditorMentionList, {
            props,
            editor: props.editor,
          });

          showPopup(props);
        },

        onUpdate(props: any) {
          component?.updateProps(props);
          showPopup(props);
        },

        onKeyDown(props: any) {
          if (props.event.key === 'Escape') {
            popup?.[0]?.hide();

            return true;
          }

          if (!popup?.[0]?.state?.isVisible || !popup?.[0]?.state?.isShown) {
            popup?.[0]?.show();
          }

          return component?.ref?.onKeyDown?.(props) ?? false;
        },

        onExit() {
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
