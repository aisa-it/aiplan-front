import { onBeforeUnmount, ref, watch, type Ref } from 'vue';
import Sortable from 'sortablejs';

export function useSidebarSortable<Section extends string>(
  sidebarMain: Ref<HTMLElement | null>,
  disabled: Ref<boolean>,
  sections: Ref<readonly Section[]>,
  setVisibleOrder: (ids: Section[]) => void,
) {
  const ignoreNextClick = ref(false);
  let sortable: Sortable | null = null;

  watch(
    [sidebarMain, disabled],
    ([element, isDisabled]) => {
      sortable?.destroy();
      sortable = null;
      if (isDisabled || !element) return;
      sortable = Sortable.create(element, {
        draggable: '.sidebar-section',
        handle: '.sidebar-section-header',
        filter: 'button, a, .sidebar-height-handle',
        preventOnFilter: false,
        animation: 150,
        ghostClass: 'sidebar-sort-ghost',
        chosenClass: 'sidebar-sort-chosen',
        fallbackClass: 'sidebar-sort-fallback',
        forceFallback: true,
        fallbackOnBody: true,
        fallbackTolerance: 5,
        delay: 300,
        delayOnTouchOnly: true,
        touchStartThreshold: 5,
        onStart: () => {
          ignoreNextClick.value = true;
        },
        onEnd: (event) => {
          const item = event.item as HTMLElement;
          const ids = Array.from(event.to.children)
            .map((el) => (el as HTMLElement).dataset.sidebarSection)
            .filter(
              (id): id is Section => sections.value.some((section) => section === id),
            );

          item.remove();
          event.from.insertBefore(
            item,
            event.from.children[event.oldIndex ?? 0] ?? null,
          );
          setVisibleOrder(ids);
          window.setTimeout(() => {
            ignoreNextClick.value = false;
          }, 200);
        },
      });
    },
    { immediate: true, flush: 'post' },
  );

  onBeforeUnmount(() => sortable?.destroy());
  return { ignoreNextClick };
}
