// Длительность записи работы: на сервере — целые минуты, в интерфейсе —
// строка вида «1ч 30м».

// предел сервера: 168 часов
export const MAX_WORKLOG_MINUTES = 168 * 60;

// «мин» раньше «м»: иначе от «30мин» останется хвост «ин»
const PART = /(\d+(?:[.,]\d+)?)\s*(ч|h|мин|м|m)?/iy;

// «1ч 30м», «1h30m», «45мин», «1,5ч»; число без единицы — часы.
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
    minutes += unit === 'ч' || unit === 'h' ? value * 60 : value;
    pos = PART.lastIndex;
  }
  return Math.round(minutes);
}

// 330 → «5ч 30м», 45 → «45м», 120 → «2ч»
export function formatMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes}м`;
  return minutes ? `${hours}ч ${minutes}м` : `${hours}ч`;
}
