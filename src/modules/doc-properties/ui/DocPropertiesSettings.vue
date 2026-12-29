<template>
  <div class="q-my-md">
    <div class="row items-center justify-between q-mb-md">
      <div>
        <h6 style="margin: 0 !important">Поля документов</h6>
        <div class="text-caption text-grey">
          Поля показываются во всех документах пространства. Заполнять их может
          каждый, кто может редактировать документ.
        </div>
      </div>
      <q-btn
        class="primary-btn"
        icon="add"
        label="Создать"
        dense
        no-caps
        @click="openModal(null)"
      />
    </div>

    <div style="position: relative; min-height: 120px">
      <q-inner-loading :showing="loading" style="z-index: 999">
        <DefaultLoader />
      </q-inner-loading>
      <div v-if="!templates.length && !loading" class="text-grey">
        Полей пока нет. Создайте первое поле.
      </div>
      <div ref="listRef" :key="listKey">
        <div
          v-for="item in templates"
          :key="item.id"
          :data-id="item.id"
          class="list-item q-pa-md q-mb-sm rounded-borders row items-center no-wrap bordered-table"
        >
          <div class="q-mr-md cursor-pointer drag-handle">
            <q-icon name="drag_indicator" size="24px" color="grey" />
          </div>
          <div class="col overflow-hidden">
            <h6 class="font-medium word-wrap" style="margin: 0 !important">
              {{ item.name }}
            </h6>
            <div class="text-caption text-grey">
              {{ DOC_PROPERTY_TYPE_LABELS[item.type] ?? item.type }}
            </div>
          </div>
          <div class="row no-wrap q-ml-auto">
            <q-btn dense flat @click="openModal(item)">
              <EditIcon />
              <HintTooltip>Редактировать</HintTooltip>
            </q-btn>
            <q-btn dense flat @click="confirmDelete(item)">
              <BinIcon color="#DC3E3E" />
              <HintTooltip>Удалить</HintTooltip>
            </q-btn>
          </div>
        </div>
      </div>
    </div>

    <DocPropertyTemplateModal
      v-model="showModal"
      :edit-item="editItem"
      :loading="saving"
      @submit="onSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useQuasar } from 'quasar';

import { useNotificationStore } from 'src/stores/notification-store';
import { useSortable } from 'src/composables/useSortable';

import DefaultLoader from 'src/components/loaders/DefaultLoader.vue';
import EditIcon from 'src/components/icons/EditIcon.vue';
import BinIcon from 'src/components/icons/BinIcon.vue';
import HintTooltip from 'src/components/HintTooltip.vue';
import DocPropertyTemplateModal from './DocPropertyTemplateModal.vue';

import {
  DocPropertyTemplate,
  DocPropertyType,
  createDocPropertyTemplate,
  deleteDocPropertyTemplate,
  getDocPropertyTemplates,
  updateDocPropertyTemplate,
} from '../services/api';
import { setDocPropertyTemplatesCache } from '../composables/useDocPropertyTemplates';
import { DOC_PROPERTY_TYPE_LABELS } from '../constants';

const $q = useQuasar();
const { setNotificationView } = useNotificationStore();

const props = defineProps<{ currentWsSlug: string }>();
const slug = props.currentWsSlug;

const templates = ref<DocPropertyTemplate[]>([]);
const loading = ref(false);
const saving = ref(false);
const showModal = ref(false);
const editItem = ref<DocPropertyTemplate | null>(null);
const listRef = ref<HTMLElement | null>(null);
const listKey = ref(0);

// Ошибки 400/403/409 показывает перехватчик запросов, 404 он не показывает
const notify = (type: 'success' | 'error', customMessage: string) =>
  setNotificationView({ open: true, type, customMessage });

const notifyNotFound = (e: any) => {
  if (e?.response?.status === 404) notify('error', 'Поле не найдено');
};

const fetchData = async () => {
  loading.value = true;
  try {
    templates.value = await getDocPropertyTemplates(slug);
    setDocPropertyTemplatesCache(slug, templates.value);
  } finally {
    loading.value = false;
    await initSortable();
  }
};

const openModal = (item: DocPropertyTemplate | null) => {
  editItem.value = item;
  showModal.value = true;
};

const onSubmit = async (data: { name: string; type: DocPropertyType }) => {
  saving.value = true;
  try {
    if (editItem.value) {
      await updateDocPropertyTemplate(slug, editItem.value.id, {
        name: data.name,
      });
      notify('success', 'Поле обновлено');
    } else {
      await createDocPropertyTemplate(slug, {
        name: data.name,
        type: data.type,
        // Новое поле - последним, даже если в порядке есть пропуски
        sort_order:
          Math.max(-1, ...templates.value.map((t) => t.sort_order)) + 1,
      });
      notify('success', 'Поле создано');
    }
    showModal.value = false;
    await fetchData();
  } catch (e) {
    notifyNotFound(e);
  } finally {
    saving.value = false;
  }
};

const confirmDelete = (item: DocPropertyTemplate) => {
  $q.dialog({
    title: `Удалить поле «${item.name}»?`,
    message:
      'Значения поля удалятся во всех документах пространства. История изменений останется.',
    cancel: {
      label: 'Отмена',
      flat: true,
      noCaps: true,
      class: 'secondary-btn',
    },
    ok: { label: 'Удалить', flat: true, noCaps: true, class: 'delete-btn' },
    persistent: true,
  }).onOk(async () => {
    try {
      await deleteDocPropertyTemplate(slug, item.id);
      notify('success', 'Поле удалено');
    } catch (e) {
      notifyNotFound(e);
    }
    await fetchData();
  });
};

const { initSortable } = useSortable(listRef, {
  draggable: '.list-item',
  handle: '.drag-handle',
  ghostClass: 'sortable-ghost',
  onEnd: async ({ oldIndex, newIndex }) => {
    const reordered = [...templates.value];
    reordered.splice(newIndex, 0, reordered.splice(oldIndex, 1)[0]);
    templates.value = reordered;
    // Sortable уже переставил DOM — пересоздаём список, чтобы Vue не спорил с ним
    listKey.value += 1;
    await initSortable();

    loading.value = true;
    try {
      await Promise.all(
        reordered
          .map((item, index) => ({ item, index }))
          .filter(({ item, index }) => item.sort_order !== index)
          .map(({ item, index }) =>
            updateDocPropertyTemplate(slug, item.id, { sort_order: index }),
          ),
      );
    } catch (e) {
      notifyNotFound(e);
    }
    await fetchData();
  },
});

onMounted(fetchData);
</script>

<style scoped>
:deep(.sortable-ghost) {
  opacity: 0.5;
}
</style>
