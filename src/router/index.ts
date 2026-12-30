import { route } from 'quasar/wrappers';
import {
  createMemoryHistory,
  createRouter,
  createWebHashHistory,
  createWebHistory,
} from 'vue-router';

import routes from './routes';
import { useWorkspaceStoreV2 } from 'src/stores/workspace-store-v2';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useProjectStore } from 'src/stores/project-store';
import {
  isAppUpdateReady,
  isStaleChunkError,
  reloadToFreshBuild,
} from 'src/utils/appUpdate';

/*
 * If not building with SSR mode, you can
 * directly export the Router instantiation;
 *
 * The function below can be async too; either use
 * async/await or return a Promise which resolves
 * with the Router instance.
 */

export default route(function (/* { store, ssrContext } */) {
  const createHistory = process.env.SERVER
    ? createMemoryHistory
    : process.env.VUE_ROUTER_MODE === 'history'
      ? createWebHistory
      : createWebHashHistory;

  const Router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,

    // Leave this as is and make changes in quasar.conf.js instead!
    // quasar.conf.js -> build -> vueRouterMode
    // quasar.conf.js -> build -> publicPath
    history: createHistory(process.env.VUE_ROUTER_BASE),
  });

  // Вышла новая сборка: переход делаем полной загрузкой, чтобы не тянуть
  // старые чанки, которых на сервере уже нет.
  Router.beforeEach((to) => {
    if (isAppUpdateReady() && reloadToFreshBuild(Router.resolve(to).href)) {
      return false;
    }
  });

  Router.beforeEach((to, from, next) => {
    if (
      to.meta.requiredWorkspace === true &&
      to.params.workspace !== from.params.workspace
    ) {
      const projectStore = useProjectStore();
      projectStore.$reset();
      const newSlug = to.params.workspace as string | undefined;

      const workspaceStoreV2 = useWorkspaceStoreV2();
      if (newSlug && newSlug !== 'undefined') {
        workspaceStoreV2.getWorkspaceInfo(newSlug);
      }

      const workspaceStore = useWorkspaceStore();
      workspaceStore.changeWorkspace(newSlug || null);
    }

    if (to.fullPath.includes('/reset-password')) {
      next();
      return;
    }

    // Санитайзер адреса: оставляем только буквы, цифры, слеш и дефис.
    //
    // Считаем ИМЕННО по to.path. Раньше здесь стоял to.fullPath, куда входят
    // query и hash, а их служебные символы (`#`, `?`, `=`, `&`, `_`) под этот
    // фильтр не подходят и вырезались вместе с содержимым:
    //   /ws/aidoc/<uuid>#vvedenie      -> /ws/aidoc/<uuid>vvedenie  (документ не найден)
    //   /invitation?token=abc          -> /invitationtokenabc
    // То есть любая ссылка с якорем или query-параметром уезжала на битый
    // адрес. При редиректе query и hash переносим как есть — фильтр защищает
    // путь, а не их.
    const sanitizedPath = to.path.replace(/[^a-zA-Zа-яА-ЯёЁ0-9\/-]/g, '');
    if (sanitizedPath !== to.path) {
      next({ path: sanitizedPath, query: to.query, hash: to.hash });
    } else {
      next();
    }
    if (
      to.fullPath === '/' ||
      to.fullPath === '/signin' ||
      to.fullPath === '/signup' ||
      to.path === '/onboarding' ||
      to.path.startsWith('/no-workspace') ||
      to.fullPath === '/#/' ||
      to.fullPath.includes('/f/')
    )
      return;
    localStorage.setItem('next_url', to.fullPath);
  });

  Router.onError((error, to) => {
    if (isStaleChunkError(error)) reloadToFreshBuild(Router.resolve(to).href);
  });

  // Vite сообщает о любом несработавшем подгружаемом чанке (JS и CSS).
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadToFreshBuild()) event.preventDefault();
  });

  return Router;
});
