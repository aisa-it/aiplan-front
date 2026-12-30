import { register } from 'register-service-worker';
import { markAppUpdateReady } from 'src/utils/appUpdate';

// Браузер сам проверяет sw.js только при полной загрузке страницы,
// а вкладка с АИПланом может жить днями без неё.
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

// The ready(), registered(), cached(), updatefound() and updated()
// events passes a ServiceWorkerRegistration instance in their arguments.
// ServiceWorkerRegistration: https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration

register(process.env.SERVICE_WORKER_FILE, {
  // The registrationOptions object will be passed as the second argument
  // to ServiceWorkerContainer.register()
  // https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register#Parameter

  // registrationOptions: { scope: './' },

  ready(/* registration */) {
    // console.log('Service worker is active.')
  },

  registered(registration) {
    // Без сети проверка падает — это не ошибка, попробуем через час.
    setInterval(
      () => registration.update().catch(() => undefined),
      UPDATE_CHECK_INTERVAL_MS,
    );
  },

  cached(/* registration */) {
    // console.log('Content has been cached for offline use.')
  },

  updatefound(/* registration */) {
    // console.log('New content is downloading.')
  },

  updated() {
    markAppUpdateReady();
  },

  offline() {
    // console.log('No internet connection found. App is running in offline mode.')
  },

  error(/* err */) {
    // console.error('Error during service worker registration:', err)
  },
});
