import { computed, ref, watch } from 'vue';

import { IUserWorkTime, useUserStore } from 'src/stores/user-store';
import {
  DEFAULT_WORK_TIME,
  formatDuration,
  formatMinutes,
  parseDuration,
} from 'src/modules/single-issue/worklog/utils/duration';

// границы сервера: сутки и календарная неделя
const MAX_WORKDAY_MINUTES = 24 * 60;
const MAX_WORKWEEK_MINUTES = 7 * 24 * 60;

const WORKDAY_EXAMPLE = 'Например: 8ч или 7ч 30м';
const WORKWEEK_EXAMPLE = 'Например: 5д или 40ч';

// Длина рабочего дня и рабочей недели в профиле. В полях — строки длительности,
// на сервер уходят минуты. Истина — текст поля: минуты считаются из него при
// каждом изменении, поэтому «5д» само пересчитывается при смене длины дня.
export const useFormWorkTime = () => {
  const userStore = useUserStore();

  const workdayText = ref('');
  const workweekText = ref('');

  // день — только часы и минуты
  const workdayMinutes = computed(() =>
    parseDuration(workdayText.value ?? '', DEFAULT_WORK_TIME, {
      days: false,
      weeks: false,
    }),
  );

  const isWorkdayValid = computed(
    () =>
      workdayMinutes.value !== null &&
      workdayMinutes.value >= 1 &&
      workdayMinutes.value <= MAX_WORKDAY_MINUTES,
  );

  // неделя — дни, часы и минуты; день берётся из соседнего поля, а не сохранённый
  const workweekMinutes = computed(() => {
    if (!isWorkdayValid.value || workdayMinutes.value === null) return null;
    return parseDuration(
      workweekText.value ?? '',
      { day: workdayMinutes.value, week: 0 },
      { weeks: false },
    );
  });

  const workdayRule = () => {
    if (workdayMinutes.value === null) return WORKDAY_EXAMPLE;
    if (!isWorkdayValid.value) return 'От 1 минуты до 24 часов';
    return true;
  };

  const workweekRule = () => {
    // об ошибке в длине дня скажет поле дня
    if (!isWorkdayValid.value || workdayMinutes.value === null) return true;
    if (workweekMinutes.value === null) return WORKWEEK_EXAMPLE;
    if (workweekMinutes.value < workdayMinutes.value)
      return 'Неделя не может быть короче рабочего дня';
    if (workweekMinutes.value > MAX_WORKWEEK_MINUTES)
      return `Не больше ${formatMinutes(MAX_WORKWEEK_MINUTES)}`;
    return true;
  };

  // под полем недели — введённое в часах: видно, во что превратились дни
  const workweekHint = computed(() =>
    workweekMinutes.value === null
      ? undefined
      : `= ${formatMinutes(workweekMinutes.value)}`,
  );

  // значения для запроса правки профиля; поля с ошибкой форма не отправляет
  const workTimeRequest = (): IUserWorkTime => ({
    workday_minutes: workdayMinutes.value ?? undefined,
    workweek_minutes: workweekMinutes.value ?? undefined,
  });

  // подставить сохранённые значения: день — часами, неделя — днями по длине дня
  const fillWorkTime = () => {
    const saved = userStore.workTime;
    workdayText.value = formatMinutes(saved.day);
    workweekText.value = formatDuration(saved.week, saved);
  };

  watch(
    () => [userStore.workTime.day, userStore.workTime.week],
    fillWorkTime,
    { immediate: true },
  );

  return {
    workdayText,
    workweekText,
    workdayRule,
    workweekRule,
    workweekHint,
    workTimeRequest,
    fillWorkTime,
  };
};
