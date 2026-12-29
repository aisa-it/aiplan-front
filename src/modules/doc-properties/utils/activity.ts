import {
  docPropertyName,
  docPropertyType,
} from '../composables/useDocPropertyTemplates';

interface DocPropertyActivity {
  old_value?: string | null;
  new_value?: string | null;
  new_identifier?: string | null;
  workspace_detail?: { slug?: string };
}

// Значения вводят пользователи, а строка истории уходит в v-html
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatValue(value: string | null | undefined, isBoolean: boolean) {
  if (isBoolean) return value === 'true' ? 'да' : 'нет';
  if (!value) return '<i>пусто</i>';
  return `"${escapeHtml(value)}"`;
}

// renderDocPropertyActivity — строка истории смены кастомного поля документа.
// Название поля берётся из шаблонов пространства: в событии только id шаблона
export function renderDocPropertyActivity(
  m: DocPropertyActivity,
  docLink = '',
): string {
  const slug = m.workspace_detail?.slug;
  const templateId = m.new_identifier ?? undefined;
  const name = docPropertyName(slug, templateId);
  const isBoolean = docPropertyType(slug, templateId) === 'boolean';

  const field =
    name === null ? 'удалённое поле' : `поле "${escapeHtml(name ?? '…')}"`;
  const where = docLink ? ` в документе ${docLink}` : '';
  return `<span>изменил(-а) ${field}${where}: ${formatValue(m.old_value, isBoolean)} → ${formatValue(m.new_value, isBoolean)}</span>`;
}
