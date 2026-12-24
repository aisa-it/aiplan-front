import { HistoryEntry } from '../types';
import aiplan from 'src/utils/aiplan';
import { useUserStore } from 'src/stores/user-store';
import {
  formatDuration,
  formatMinutes,
} from 'src/modules/single-issue/worklog/utils/duration';

// значение события — минуты строкой; пустое — оценки нет.
// Дни считаются по рабочему дню того, кто смотрит ленту.
const toDuration = (value: string | null): string => {
  if (value === null || value === '' || value === '<nil>') return '';
  const minutes = Number(value);
  return Number.isFinite(minutes)
    ? formatDuration(minutes, useUserStore().workTime)
    : '';
};

export function renderEstimateTime(m: HistoryEntry): string | undefined {
  if (m.verb !== 'updated') return undefined;

  const oldValue = toDuration(m.old_value);
  const newValue = toDuration(m.new_value);

  if (!oldValue && newValue) return `установил(-а) оценку времени ${newValue}`;
  if (oldValue && !newValue) return `убрал(-а) оценку времени ${oldValue}`;
  return oldValue && newValue
    ? `изменил(-а) оценку времени с ${oldValue} на ${newValue}`
    : 'изменил(-а) оценку времени';
}

// Значение события о записи работ — «минуты ГГГГ-ММ-ДД»; в ленте — «2ч за 20.12.2026».
// Запись работ показывается часами и минутами, без дней.
const toWorklog = (value: string | null): string => {
  const match = /^(\d+) (\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return '';
  return `${formatMinutes(Number(match[1]))} за ${match[4]}.${match[3]}.${match[2]}`;
};

// Ссылка события — работник. Он назван, только когда запись не того, кто действует:
// администратор проекта пишет и правит время за других.
export const workerNote = (m: HistoryEntry): string => {
  const worker = m.new_entity_detail ?? m.old_entity_detail;
  if (!worker?.id || worker.id === m.actor_detail?.id) return '';
  return ` (работник: ${aiplan.UserName(worker).join(' ')})`;
};

export function renderWorklog(m: HistoryEntry): string | undefined {
  const oldValue = toWorklog(m.old_value);
  const newValue = toWorklog(m.new_value);

  if (m.verb === 'created' && newValue)
    return `списал(-а) ${newValue}${workerNote(m)}`;
  if (m.verb === 'deleted' && oldValue)
    return `удалил(-а) запись работ: ${oldValue}${workerNote(m)}`;
  if (m.verb === 'updated' && oldValue && newValue)
    return `изменил(-а) запись работ: ${oldValue} → ${newValue}${workerNote(m)}`;
  return undefined;
}

export function renderWorklogComment(m: HistoryEntry): string | undefined {
  if (m.verb !== 'updated') return undefined;
  return `изменил(-а) комментарий записи работ${workerNote(m)}`;
}
