import type { EventBusKey } from '@vueuse/core';
import type { DtoSprint } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import utc from 'dayjs/plugin/utc';
import type { DateRange } from '@/modules/search-issues/model/search-filter-form';

dayjs.extend(customParseFormat);
dayjs.extend(utc);

export interface SprintEditorTarget {
  workspaceSlug: string;
  sprintId?: string;
}

export const openSprintEditorKey: EventBusKey<SprintEditorTarget> = Symbol('open-sprint-editor');
export const sprintChangedKey: EventBusKey<SprintEditorTarget> = Symbol('sprint-changed');

const DATE_FORMAT = 'DD.MM.YYYY';

export function sprintDateRange(sprint?: DtoSprint): DateRange {
  if (!sprint) {
    const today = dayjs.utc();
    return { from: today.format(DATE_FORMAT), to: today.add(7, 'day').format(DATE_FORMAT) };
  }
  if (!sprint.start_date || !sprint.end_date) return { from: '', to: '' };
  return {
    from: dayjs.utc(sprint.start_date).format(DATE_FORMAT),
    to: dayjs.utc(sprint.end_date).format(DATE_FORMAT),
  };
}

export function parseSprintDate(value: string) {
  const date = dayjs.utc(value, DATE_FORMAT, true);
  return date.isValid() ? date.startOf('day').toISOString() : null;
}
