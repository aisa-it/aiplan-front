import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import type { SearchIssueFilters } from './search-issue-filters';

dayjs.extend(customParseFormat);

export const DATE_FIELDS = ['created_at', 'target_date', 'start_date', 'completed_at'] as const;
type DateField = (typeof DATE_FIELDS)[number] | 'updated_at';
type DateKey = `${DateField}_${'from' | 'to'}`;

export type DateRange = { from: string; to: string };

const dateText = (value: unknown) => {
  if (typeof value === 'string') return value;
  return typeof value === 'number' && value > 0 ? dayjs.unix(value).format('DD.MM.YYYY') : '';
};

export const readDateRange = (filter: SearchIssueFilters, field: DateField): DateRange => ({
  from: dateText(filter[`${field}_from`]),
  to: dateText(filter[`${field}_to`]),
});

const parseDate = (text: string) => {
  const date = dayjs(text, 'DD.MM.YYYY', true);
  if (date.isValid()) return date;
  const iso = dayjs(text, 'YYYY-MM-DD', true);
  return iso.isValid() ? iso : undefined;
};

export const writeDateRange = (filter: SearchIssueFilters, field: DateField, range: DateRange) => {
  const from = parseDate(range.from)?.startOf('day');
  const to = parseDate(range.to)?.startOf('day');
  filter[`${field}_from`] = from?.unix();
  filter[`${field}_to`] = to && from?.isSame(to, 'day') ? to.endOf('day').unix() : to?.unix();
};

export const normalizeFilterDates = (filter: SearchIssueFilters) => {
  const next = { ...filter };
  for (const field of [...DATE_FIELDS, 'updated_at'] as const) {
    const from: DateKey = `${field}_from`;
    const to: DateKey = `${field}_to`;
    if (from in filter || to in filter) writeDateRange(next, field, readDateRange(filter, field));
  }
  return next;
};
