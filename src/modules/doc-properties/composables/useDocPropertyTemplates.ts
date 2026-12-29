import { ref } from 'vue';
import { DocPropertyTemplate, getDocPropertyTemplates } from '../services/api';

// Общий на приложение кеш шаблонов полей документов по пространству. Нужен
// рендеру активности: в событии лежит только id шаблона, название берётся отсюда.
const templatesBySlug = ref<Record<string, DocPropertyTemplate[]>>({});
const pending = new Map<string, Promise<DocPropertyTemplate[]>>();

export function setDocPropertyTemplatesCache(
  slug: string,
  templates: DocPropertyTemplate[],
) {
  templatesBySlug.value = { ...templatesBySlug.value, [slug]: templates };
}

export function loadDocPropertyTemplates(slug: string) {
  const running = pending.get(slug);
  if (running) return running;

  const request = getDocPropertyTemplates(slug)
    .then((templates) => {
      setDocPropertyTemplatesCache(slug, templates ?? []);
      return templates ?? [];
    })
    .finally(() => pending.delete(slug));
  pending.set(slug, request);
  return request;
}

// findTemplate — шаблон для истории. undefined - список ещё грузится, null -
// шаблон удалён. Первое обращение по пространству запускает загрузку
function findTemplate(
  slug: string | undefined,
  templateId: string | undefined,
): DocPropertyTemplate | null | undefined {
  if (!slug || !templateId) return null;
  const templates = templatesBySlug.value[slug];
  if (!templates) {
    loadDocPropertyTemplates(slug).catch(() =>
      setDocPropertyTemplatesCache(slug, []),
    );
    return undefined;
  }
  return templates.find((t) => t.id === templateId) ?? null;
}

export function docPropertyName(slug?: string, templateId?: string) {
  const template = findTemplate(slug, templateId);
  return template === undefined ? undefined : (template?.name ?? null);
}

export function docPropertyType(slug?: string, templateId?: string) {
  return findTemplate(slug, templateId)?.type;
}
