// Длительность учёта времени: на сервере — целые минуты, в интерфейсе —
// строка вида «1д 2ч 30м». Сколько длятся день и неделя, задаёт пользователь
// в профиле, поэтому их длины приходят параметром.

const MINUTES_IN_HOUR = 60;

// Длина рабочего дня и рабочей недели в минутах
export interface WorkTime {
  day: number;
  week: number;
}

// пока настройки пользователя не загружены: день 8 часов, неделя 5 дней
export const DEFAULT_WORK_TIME: WorkTime = { day: 480, week: 2400 };

// Какие единицы крупнее часа разрешены в строке; не указано — разрешены
export interface DurationUnits {
  days?: boolean;
  weeks?: boolean;
}

// предел сервера для записи работ: 168 часов
export const MAX_WORKLOG_MINUTES = 168 * 60;
// предел сервера для оценки задачи
export const MAX_ESTIMATE_MINUTES = 600_000;

type UnitKind = 'minute' | 'hour' | 'day' | 'week';

const UNIT_KINDS: Record<string, UnitKind> = {
  м: 'minute',
  мин: 'minute',
  m: 'minute',
  ч: 'hour',
  h: 'hour',
  д: 'day',
  d: 'day',
  н: 'week',
  нед: 'week',
  w: 'week',
};

// длинные единицы раньше коротких: иначе от «30мин» останется хвост «ин»
const PART = /(\d+(?:[.,]\d+)?)\s*(мин|нед|м|ч|д|н|m|h|d|w)?/iy;

// «1д 2ч 30м», «1h30m», «45мин», «1,5ч», «1н»; число без единицы — часы.
// Нераспознанное и строка с запрещённой единицей — null.
export function parseDuration(
  input: string,
  workTime: WorkTime,
  units: DurationUnits = {},
): number | null {
  const text = input.trim();
  if (!text) return null;

  const unitMinutes: Record<UnitKind, number | null> = {
    minute: 1,
    hour: MINUTES_IN_HOUR,
    day: units.days === false ? null : workTime.day,
    week: units.weeks === false ? null : workTime.week,
  };

  let minutes = 0;
  let pos = 0;
  while (pos < text.length) {
    if (text[pos] === ' ') {
      pos++;
      continue;
    }
    PART.lastIndex = pos;
    const match = PART.exec(text);
    if (!match) return null;
    const value = Number(match[1].replace(',', '.'));
    const size = unitMinutes[UNIT_KINDS[(match[2] ?? 'ч').toLowerCase()]];
    if (size === null) return null;
    minutes += value * size;
    pos = PART.lastIndex;
  }
  return Math.round(minutes);
}

// Часы и минуты, без дней — для отдельной записи работ:
// 330 → «5ч 30м», 45 → «45м», 600 → «10ч»
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / MINUTES_IN_HOUR);
  const minutes = total % MINUTES_IN_HOUR;
  if (!hours) return `${minutes}м`;
  return minutes ? `${hours}ч ${minutes}м` : `${hours}ч`;
}

// Дни, часы и минуты — для чисел задачи; день — рабочий день смотрящего.
// При дне 8 часов: 630 → «1д 2ч 30м», 480 → «1д», 120 → «2ч», 0 → «0м»
export function formatDuration(total: number, workTime: WorkTime): string {
  const days = Math.floor(total / workTime.day);
  const rest = total % workTime.day;
  if (!days) return formatMinutes(rest);
  return rest ? `${days}д ${formatMinutes(rest)}` : `${days}д`;
}
