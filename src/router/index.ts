import { createRouter, createWebHistory } from 'vue-router';
import { adminPanelRoute } from '@/modules/admin-panel/routes';
import { getStringParam } from '@/utils/object';
import { compactIssueRoute, issueRoute } from '@/modules/issues/model/issue-route';
import {
  AQL_SEARCH_ROUTE,
  FILTER_SEARCH_ROUTE,
} from '@/modules/search-issues/model/search-entry';
import { applyLoadedProject } from './guards/load-project.guard';
import {
  finishRouteLoad,
  startRouteLoad,
  trackProgrammaticNavigation,
} from './guards/route-load';
import { workspaceSettingsGuard } from './guards/workspace-settings.guard';
import {
  loadUserDataGuard,
  loadWorkspaceGuard,
  resolveProjectGuard,
  redirectToWorkspaceGuard,
  globalGuard,
  onboardingGuard,
} from './guards';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: () => import('@/layouts/MainLayout.vue'),
      beforeEnter: loadUserDataGuard,
      children: [
        {
          path: '',
          name: 'main',
          component: () => import('@/pages/GeneralWorkspacePage.vue'),
          beforeEnter: redirectToWorkspaceGuard,
        },
        {
          path: 'profile',
          name: 'global-profile',
          component: () => import('@/pages/Profile.vue'),
          beforeEnter: redirectToWorkspaceGuard,
        },
        {
          path: 's',
          name: AQL_SEARCH_ROUTE,
          component: () => import('@/pages/GeneralWorkspacePage.vue'),
          beforeEnter: redirectToWorkspaceGuard,
        },
        {
          path: 'filters/:filterId',
          name: FILTER_SEARCH_ROUTE,
          component: () => import('@/pages/GeneralWorkspacePage.vue'),
          beforeEnter: redirectToWorkspaceGuard,
        },
        {
          path: ':workspace',
          name: 'general-workspace',
          component: () => import('@/pages/GeneralWorkspacePage.vue'),
          props: (route) => ({
            slug: getStringParam(route.params.workspace),
          }),
        },
        {
          path: ':workspace/profile',
          name: 'profile',
          component: () => import('@/pages/Profile.vue'),
          props: (route) => ({
            slug: getStringParam(route.params.workspace),
          }),
        },
        {
          path: ':workspace/user-activities/:id',
          name: 'user-activities',
          component: () => import('@/modules/activities/pages/UserActivitiesPage.vue'),
          props: (route) => ({
            userId: getStringParam(route.params.id),
          }),
        },
        {
          path: ':workspace/settings',
          name: 'workspace-settings',
          component: () =>
            import('@/modules/workspace-settings/pages/WorkspaceSettingsPage.vue'),
          props: (route) => ({ slug: getStringParam(route.params.workspace) }),
        },
        {
          path: ':workspace/forms',
          name: 'forms',
          component: () => import('@/modules/forms/pages/FormsPage.vue'),
          props: (route) => ({
            workspaceSlug: getStringParam(route.params.workspace),
          }),
        },
        {
          path: ':workspace/forms/:formSlug',
          name: 'form-answers',
          component: () => import('@/modules/forms/pages/FormAnswersPage.vue'),
          props: (route) => ({
            workspaceSlug: getStringParam(route.params.workspace),
            formSlug: getStringParam(route.params.formSlug),
          }),
        },
        {
          path: ':workspace/aidoc/:docPath+',
          name: 'doc',
          component: () => import('@/modules/aidoc/pages/AidocPage.vue'),
        },
        {
          path: ':workspace/aidoc',
          name: 'aidoc',
          component: () => import('@/modules/aidoc/pages/AidocPage.vue'),
        },
        // TODO: стенд для теста редактора, убрать после переноса страницы AIDOC
        {
          path: ':workspace/editor-playground',
          name: 'editor-playground',
          component: () =>
            import('@/modules/editor/pages/EditorPlaygroundPage.vue'),
        },
        {
          path: ':workspace/projects',
          name: 'workspace-projects',
          component: () => import('@/pages/ProjectsPage.vue'),
          props: (route) => ({
            workspaceSlug: getStringParam(route.params.workspace),
          }),
        },
        {
          path: ':workspace/projects/:project',
          name: 'project',
          component: () => import('@/pages/ProjectPage.vue'),
          props: (route) => ({
            workspaceSlug: getStringParam(route.params.workspace),
            projectId: getStringParam(route.params.project),
          }),
        },
        {
          path: ':workspace/projects/:project/settings',
          name: 'project-settings',
          component: () => import('@/modules/project-settings/pages/ProjectSettingsPage.vue'),
          props: (route) => ({
            workspaceSlug: getStringParam(route.params.workspace),
            projectKey: getStringParam(route.params.project),
          }),
        },
        {
          path: ':workspace/projects/:project/issues/:issue/:commentId?',
          name: 'issue',
          component: () => import('@/pages/IssuePage.vue'),
          props: (route) => ({
            workspaceSlug: getStringParam(route.params.workspace),
            projectKey: getStringParam(route.params.project),
            issueKey: getStringParam(route.params.issue),
          }),
        },
        {
          path: 'i/:workspace/:project/:issue',
          redirect: (route) => issueRoute(
            getStringParam(route.params.workspace) ?? '',
            getStringParam(route.params.project) ?? '',
            getStringParam(route.params.issue) ?? '',
          ),
        },
        {
          path: 'i/:ref',
          redirect: (route) => compactIssueRoute(getStringParam(route.params.ref) ?? '') ?? { name: 'not-found', params: {} },
        },
        {
          path: ':workspace/sprints',
          name: 'sprints',
          component: () => import('@/pages/SprintsPage.vue'),
          props: (route) => ({
            workspaceSlug: getStringParam(route.params.workspace),
          }),
        },
        {
          path: ':workspace/sprints/:sprint',
          name: 'sprint',
          component: () => import('@/pages/SprintPage.vue'),
          props: (route) => ({
            workspaceSlug: getStringParam(route.params.workspace),
            sprintId: getStringParam(route.params.sprint),
          }),
        },
      ],
    },
    adminPanelRoute,
    {
      path: '/d/:workspaceSlug/:docId',
      name: 'aidoc-short-link',
      redirect: ({ params }) => ({
        name: 'doc',
        params: { workspace: params.workspaceSlug, docPath: params.docId },
      }),
    },
    {
      path: '/f/:workspaceSlug/:slug',
      name: 'form-fill',
      component: () => import('@/modules/forms/pages/FormFillPage.vue'),
      props: true,
    },
    {
      path: '/onboarding',
      name: 'onboarding',
      component: () => import('@/pages/OnBoardingPage.vue'),
      beforeEnter: onboardingGuard,
    },
    {
      path: '/signin',
      component: () => import('@/pages/SignInPage.vue'),
    },
    {
      path: '/signup',
      component: () => import('@/pages/SignUpPage.vue'),
    },
    {
      path: '/not-found',
      name: 'not-found',
      component: () => import('@/pages/NotFoundPage.vue'),
    },
  ],
});

trackProgrammaticNavigation(router);
router.beforeEach(startRouteLoad);
router.beforeEach(globalGuard);
router.beforeResolve(loadWorkspaceGuard);
router.beforeResolve(workspaceSettingsGuard);
router.beforeResolve(resolveProjectGuard);
router.afterEach(applyLoadedProject);
router.afterEach(finishRouteLoad);
router.onError((error, to) => {
  finishRouteLoad(to);
  console.error(error);
});

export default router;
