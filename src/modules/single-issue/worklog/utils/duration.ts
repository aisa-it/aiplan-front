// Длительность учёта времени: на сервере — целые минуты, в интерфейсе —
// строка вида «1д 2ч 30м». День — 8 часов, неделя — 5 дней.

const MINUTES_IN_HOUR = 60;
const MINUTES_IN_DAY = 8 * MINUTES_IN_HOUR;
const MINUTES_IN_WEEK = 5 * MINUTES_IN_DAY;

// предел сервера для записи работ: 168 часов
export const MAX_WORKLOG_MINUTES = 168 * 60;
// предел сервера для оценки задачи
export const MAX_ESTIMATE_MINUTES = 600_000;

const UNIT_MINUTES: Record<string, number> = {
  м: 1,
  мин: 1,
  m: 1,
  ч: MINUTES_IN_HOUR,
  h: MINUTES_IN_HOUR,
  д: MINUTES_IN_DAY,
  d: MINUTES_IN_DAY,
  н: MINUTES_IN_WEEK,
  нед: MINUTES_IN_WEEK,
  w: MINUTES_IN_WEEK,
};

// длинные единицы раньше коротких: иначе от «30мин» останется хвост «ин»
const PART = /(\d+(?:[.,]\d+)?)\s*(мин|нед|м|ч|д|н|m|h|d|w)?/iy;

// «1д 2ч 30м», «1h30m», «45мин», «1,5ч», «1н»; число без единицы — часы.
// Нераспознанное — null.
export function parseDuration(input: string): number | null {
  const text = input.trim();
  if (!text) return null;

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
    const unit = (match[2] ?? 'ч').toLowerCase();
    minutes += value * UNIT_MINUTES[unit];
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

// Дни, часы и минуты — для чисел задачи:
// 630 → «1д 2ч 30м», 480 → «1д», 120 → «2ч», 0 → «0м»
export function formatDuration(total: number): string {
  const days = Math.floor(total / MINUTES_IN_DAY);
  const rest = total % MINUTES_IN_DAY;
  if (!days) return formatMinutes(rest);
  return rest ? `${days}д ${formatMinutes(rest)}` : `${days}д`;
}
