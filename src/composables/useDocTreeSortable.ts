import { onBeforeUnmount, onMounted, Ref, ref } from 'vue';
import Sortable from 'sortablejs';

export interface DocTreeDrop {
  docId: string;
  // новый родитель; null — корень дерева
  parentId: string | null;
  // позиция среди новых соседей
  index: number;
}

// Списки, между которыми таскаются узлы QTree: корень, дети раскрытого узла
// и пустая зона под листом — через неё документ вкладывается в лист.
const LISTS = '.q-tree, .q-tree__children, .doc-tree-dropzone';

// id документа узла: заголовок узла несёт data-doc-id
const nodeId = (node: Element | null) =>
  node?.querySelector<HTMLElement>(
    ':scope > .q-tree__node-header [data-doc-id]',
  )?.dataset.docId ?? null;

// родитель списка — ближайший узел над ним, у корня QTree его нет
const listParentId = (list: HTMLElement) =>
  nodeId(list.parentElement?.closest('.q-tree__node') ?? null);

// Перетаскивание документов в QTree. Узлы рисует QTree, поэтому после дропа
// DOM возвращается на место, а перестановку делает вызывающий в данных дерева.
export function useDocTreeSortable(
  root: Ref<HTMLElement | null>,
  onDrop: (drop: DocTreeDrop) => void,
) {
  const instances = new Map<HTMLElement, Sortable>();
  // идёт перетаскивание: на это время меню прячет подсказки узлов
  const isDragging = ref(false);
  let observer: MutationObserver | null = null;

  const handleEnd = (evt: Sortable.SortableEvent) => {
    const { item, from, to, oldIndex, newIndex } = evt;
    if (oldIndex == null || newIndex == null) return;
    if (from === to && oldIndex === newIndex) return;

    const docId = nodeId(item);
    const parentId = listParentId(to);
    item.remove();
    from.insertBefore(item, from.children[oldIndex] ?? null);
    if (docId) onDrop({ docId, parentId, index: newIndex });
  };

  const options: Sortable.Options = {
    group: 'aidoc-tree',
    draggable: '.q-tree__node',
    handle: '.q-tree__node-header',
    ghostClass: 'doc-tree-ghost',
    animation: 150,
    forceFallback: true,
    fallbackOnBody: true,
    fallbackTolerance: 5,
    swapThreshold: 0.65,
    emptyInsertThreshold: 10,
    // на тач-устройствах — после долгого нажатия, иначе не проскроллить дерево
    delay: 300,
    delayOnTouchOnly: true,
    touchStartThreshold: 5,
    // нельзя вложить документ в самого себя, в потомка и в свёрнутый узел
    onMove: (evt) =>
      !evt.dragged.contains(evt.to) && evt.to.offsetParent !== null,
    onStart: () => {
      isDragging.value = true;
    },
    onEnd: (evt) => {
      isDragging.value = false;
      handleEnd(evt);
      sync();
    },
  };

  // списки появляются и пропадают при раскрытии и подгрузке узлов
  const sync = () => {
    if (isDragging.value || !root.value) return;
    for (const [el, sortable] of instances) {
      if (!el.isConnected) {
        sortable.destroy();
        instances.delete(el);
      }
    }
    root.value.querySelectorAll<HTMLElement>(LISTS).forEach((el) => {
      if (!instances.has(el)) instances.set(el, Sortable.create(el, options));
    });
  };

  onMounted(() => {
    if (!root.value) return;
    observer = new MutationObserver(sync);
    observer.observe(root.value, { childList: true, subtree: true });
    sync();
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    instances.forEach((sortable) => sortable.destroy());
    instances.clear();
  });

  return { isDragging };
}
