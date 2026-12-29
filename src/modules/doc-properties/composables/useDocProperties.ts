import { Ref, ref, watch } from 'vue';
import {
  DocProperty,
  DocPropertyValue,
  getDocProperties,
  setDocProperty,
} from '../services/api';

// useDocProperties — поля открытого документа. Страница держит их у себя:
// по количеству полей решается, показывать ли кнопку панели в редакторе
export function useDocProperties(
  workspaceSlug: Ref<string | undefined>,
  docId: Ref<string | undefined>,
) {
  const properties = ref<DocProperty[]>([]);
  const saving = ref<Record<string, boolean>>({});

  const load = async () => {
    const ws = workspaceSlug.value;
    const id = docId.value;
    properties.value = [];
    if (!ws || !id) return;
    try {
      const loaded = await getDocProperties(ws, id);
      // Пока шёл запрос, могли открыть другой документ
      if (docId.value === id) properties.value = loaded ?? [];
    } catch {
      // Без полей страница документа работает как раньше
    }
  };

  // save возвращает false, если сервер значение не принял (ошибку показал
  // перехватчик запросов) — поле ввода откатывается к сохранённому значению
  const save = async (templateId: string, value: DocPropertyValue) => {
    const ws = workspaceSlug.value;
    const id = docId.value;
    if (!ws || !id) return false;
    saving.value[templateId] = true;
    try {
      const updated = await setDocProperty(ws, id, templateId, value);
      properties.value = properties.value.map((p) =>
        p.template_id === templateId ? updated : p,
      );
      return true;
    } catch {
      return false;
    } finally {
      saving.value[templateId] = false;
    }
  };

  watch([workspaceSlug, docId], load, { immediate: true });

  return { properties, saving, save };
}
