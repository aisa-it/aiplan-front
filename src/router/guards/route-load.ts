import { shallowRef } from 'vue';
import type { NavigationGuard, RouteLocationNormalized, Router } from 'vue-router';

const signals = new WeakMap<RouteLocationNormalized, AbortSignal>();
const pendingLoad = shallowRef<{ route: RouteLocationNormalized; controller: AbortController }>();
const pendingNavigation = shallowRef<symbol>();

export const trackProgrammaticNavigation = (router: Router) => {
  const track = (navigate: Router['push']): Router['push'] => (to) => {
    const navigation = Symbol();
    pendingNavigation.value = navigation;
    const finish = () => {
      if (pendingNavigation.value === navigation) pendingNavigation.value = undefined;
    };
    try {
      const result = navigate(to);
      void result.then(finish, finish);
      return result;
    } catch (error) {
      finish();
      throw error;
    }
  };
  router.push = track(router.push);
  router.replace = track(router.replace);
};

export const getPendingProgrammaticNavigation = () => pendingNavigation.value;

export const startRouteLoad: NavigationGuard = (to) => {
  pendingLoad.value?.controller.abort();
  const controller = new AbortController();
  pendingLoad.value = { route: to, controller };
  signals.set(to, controller.signal);
};

export const finishRouteLoad = (to: RouteLocationNormalized) => {
  const pendingRoute = pendingLoad.value?.route;
  if (pendingRoute && (pendingRoute.redirectedFrom ?? pendingRoute) === (to.redirectedFrom ?? to)) {
    pendingLoad.value = undefined;
  }
};

export const getPendingRouteLoad = () => pendingLoad.value?.route;

export const getRouteLoadSignal = (to: RouteLocationNormalized) =>
  signals.get(to);
