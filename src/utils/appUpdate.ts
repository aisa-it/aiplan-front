// Переход открытой вкладки на свежую сборку фронта после обновления сервера.

const RELOAD_KEY = 'app-update-reload-at';
// Защита от цикла перезагрузок, если свежая сборка тоже не грузится.
const RELOAD_COOLDOWN_MS = 10_000;

// Тексты ошибки ленивого импорта: у каждого браузера свой.
const STALE_CHUNK_MESSAGES = [
  'Failed to fetch dynamically imported module', // Chromium
  'error loading dynamically imported module', // Firefox
  'Importing a module script failed', // Safari
];

let updateReady = false;

/** Сервис-воркер поставил новую сборку, а страница ещё на старой. */
export function markAppUpdateReady() {
  updateReady = true;
}

export function isAppUpdateReady() {
  return updateReady;
}

export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return STALE_CHUNK_MESSAGES.some((m) => message.includes(m));
}

/**
 * Полная загрузка страницы (по адресу `url` или текущему).
 * Возвращает false, если перезагрузка уже была только что.
 */
export function reloadToFreshBuild(url?: string): boolean {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
  if (Date.now() - last < RELOAD_COOLDOWN_MS) return false;

  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  if (url) window.location.assign(url);
  else window.location.reload();
  return true;
}
