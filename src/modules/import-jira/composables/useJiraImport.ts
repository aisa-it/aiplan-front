import {
  computed,
  onScopeDispose,
  reactive,
  ref,
  shallowRef,
  watch,
} from 'vue';
import { isAxiosError } from 'axios';
import type {
  ApierrorsDefinedError,
  EntityJiraInfo,
  EntityPrioritiesMapping,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { UserService } from '@/services/user.service';
import { useUserStore } from '@/stores/user-store';
import { useWorkspaceStore } from '@/stores/workspace-store';
import { useWorkspacesStore } from '@/stores/workspaces-store';
import { checkPermissionByWs, defineRole } from '@/utils/permissions';
import {
  jiraImportService,
  JIRA_IMPORT_ALREADY_RUNNING,
  type JiraCredentials,
  type JiraImportJob,
} from '../api/jira-import.service';
import {
  isJiraUrl,
  jiraPriorityKeys,
  type JiraImportStep,
  type JiraProject,
} from '../model/jira-import';

const POLL_DELAY = 1000;
const MAX_POLL_RETRY_DELAY = 15000;

export function useJiraImport(workspaceSlug: () => string) {
  const userStore = useUserStore();
  const workspaceStore = useWorkspaceStore();
  const workspacesStore = useWorkspacesStore();
  const scope = new AbortController();
  const step = ref<JiraImportStep>('auth');
  const credentials = reactive<JiraCredentials>({
    jira_url: '',
    username: '',
    token: '',
  });
  const info = shallowRef<EntityJiraInfo>();
  const projectKey = ref<string | null>(null);
  const workspaceId = ref<string | null>(null);
  const workspaceRoles = shallowRef<Record<string, number>>({});
  const workspaceLoading = ref(false);
  const workspaceLoadError = ref(false);
  const blockLinkId = ref<string | null>(null);
  const relatesLinkIds = ref<string[]>([]);
  const priorityMapping = reactive<EntityPrioritiesMapping>({});
  const history = shallowRef<JiraImportJob[]>([]);
  const job = shallowRef<JiraImportJob>();
  const jobProjectName = ref('');
  const pending = ref(false);
  const submitError = ref(false);
  const alreadyRunning = ref(false);
  const historyLoading = ref(true);
  const pollError = ref(false);
  const retryCount = ref(0);
  const cancellingId = ref<string | null>(null);
  const cancelError = ref<string | null>(null);
  const cancellationRequested = reactive(new Set<string>());
  const refreshedJobs = new Set<string>();

  const projects = computed(() =>
    (info.value?.projects ?? []).filter(
      (project): project is JiraProject => !!project.key,
    ),
  );
  const sourceProject = computed(() =>
    projects.value.find(({ key }) => key === projectKey.value),
  );
  const linkTypes = computed(() =>
    (info.value?.link_types ?? []).filter(({ id }) => !!id),
  );
  const priorities = computed(() =>
    (info.value?.priorities ?? []).filter(({ id }) => !!id),
  );
  const workspaces = computed(() =>
    workspacesStore.workspaces.flatMap((workspace) => {
      const { id, slug, name, current_user_membership } = workspace;
      if (!id || !slug) return [];
      const role =
        slug === workspaceStore.currentWorkspaceSlug
          ? userStore.workspaceRoleName
          : defineRole(
              workspaceRoles.value[id] ?? current_user_membership?.role ?? 0,
            );
      return checkPermissionByWs(role, 'jira-import')
        ? [{ id, slug, name: name ?? slug }]
        : [];
    }),
  );
  const destination = computed(() =>
    workspaces.value.find(({ id }) => id === workspaceId.value),
  );
  const canConnect = computed(
    () =>
      isJiraUrl(credentials.jira_url) &&
      !!credentials.username.trim() &&
      !!credentials.token,
  );
  const canStart = computed(
    () =>
      !!sourceProject.value &&
      !!destination.value &&
      canConnect.value &&
      (!linkTypes.value.length ||
        linkTypes.value.some(({ id }) => id === blockLinkId.value)) &&
      (!priorities.value.length ||
        jiraPriorityKeys.every((key) =>
          priorities.value.some(({ id }) => id === priorityMapping[key]),
        )),
  );

  function goTo(next: JiraImportStep) {
    submitError.value = false;
    alreadyRunning.value = false;
    cancelError.value = null;
    step.value = next;
  }

  function retryPolling() {
    retryCount.value += 1;
  }

  async function connect() {
    if (pending.value || !canConnect.value) return;
    pending.value = true;
    submitError.value = false;
    try {
      const result = await jiraImportService.getInfo(
        {
          jira_url: credentials.jira_url.trim(),
          username: credentials.username.trim(),
          token: credentials.token,
        },
        scope.signal,
      );
      if (scope.signal.aborted) return;
      info.value = result;
      projectKey.value = null;
      blockLinkId.value = null;
      relatesLinkIds.value = [];
      for (const key of jiraPriorityKeys) delete priorityMapping[key];
      goTo('project');
    } catch {
      if (!scope.signal.aborted) submitError.value = true;
    } finally {
      pending.value = false;
    }
  }

  function selectWorkspace() {
    if (!sourceProject.value) return;
    workspaceId.value =
      destination.value?.id ??
      workspaces.value.find(({ slug }) => slug === workspaceSlug())?.id ??
      null;
    goTo('workspace');
    void loadWorkspaceRoles();
  }

  async function loadWorkspaceRoles() {
    if (workspaceLoading.value) return;
    workspaceLoadError.value = false;
    const otherIds = workspacesStore.workspaces.flatMap(({ id, slug }) =>
      id && slug !== workspaceStore.currentWorkspaceSlug ? [id] : [],
    );
    if (!otherIds.length) return;

    workspaceLoading.value = true;
    try {
      const memberships = await UserService.getCurrentUserWorkspaceMemberships(
        otherIds,
        scope.signal,
      );
      if (scope.signal.aborted) return;
      workspaceRoles.value = Object.fromEntries(
        (memberships ?? []).flatMap(({ workspace_id, role }) =>
          workspace_id && role != null ? [[workspace_id, role]] : [],
        ),
      );
    } catch {
      if (!scope.signal.aborted) workspaceLoadError.value = true;
    } finally {
      workspaceLoading.value = false;
    }
  }

  async function start() {
    const project = sourceProject.value;
    const workspace = destination.value;
    if (pending.value || !canStart.value || !project || !workspace) return;
    pending.value = true;
    submitError.value = false;
    alreadyRunning.value = false;
    try {
      const id = await jiraImportService.start(
        project.key,
        {
          jira_url: credentials.jira_url.trim(),
          username: credentials.username.trim(),
          token: credentials.token,
          target_workspace_id: workspace.id,
          block_link_id: blockLinkId.value ?? undefined,
          relates_link_id: relatesLinkIds.value,
          priorities_mapping: { ...priorityMapping },
        },
        scope.signal,
      );
      if (scope.signal.aborted) return;
      openJob(
        {
          id,
          project_key: project.key,
          target_workspace_id: workspace.id,
          finished: false,
        },
        project.name,
      );
    } catch (error) {
      if (scope.signal.aborted) return;
      alreadyRunning.value =
        isAxiosError<ApierrorsDefinedError>(error) &&
        error.response?.data?.code === JIRA_IMPORT_ALREADY_RUNNING;
      submitError.value = !alreadyRunning.value;
    } finally {
      pending.value = false;
    }
  }

  function refreshProjects(status: JiraImportJob) {
    if (
      status.finished !== true ||
      status.error ||
      refreshedJobs.has(status.id)
    )
      return;
    const slug = workspaceStore.currentWorkspaceSlug;
    if (
      !slug ||
      !status.target_workspace_id ||
      status.target_workspace_id !== workspaceStore.workspaceInfo?.id
    )
      return;
    refreshedJobs.add(status.id);
    void Promise.allSettled([
      workspaceStore.getWorkspaceProjects(slug),
      workspaceStore.getWorkspaceSummary(slug),
    ]);
  }

  function openJob(status: JiraImportJob, projectName?: string) {
    credentials.token = '';
    job.value = status;
    jobProjectName.value = projectName || status.project_key || '';
    if (status.finished === true) refreshProjects(status);
    goTo(status.finished === true ? 'result' : 'status');
  }

  async function cancelImport(id: string) {
    if (cancellingId.value || cancellationRequested.has(id)) return;
    cancellingId.value = id;
    cancelError.value = null;
    try {
      await jiraImportService.cancel(id, scope.signal);
      if (scope.signal.aborted) return;
      cancellationRequested.add(id);
      retryPolling();
    } catch {
      if (!scope.signal.aborted) cancelError.value = id;
    } finally {
      cancellingId.value = null;
    }
  }

  watch(
    [step, retryCount],
    ([current], _, onCleanup) => {
      pollError.value = false;
      if (current !== 'auth' && current !== 'status') return;
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout>;
      let retryDelay = POLL_DELAY;
      onCleanup(() => {
        controller.abort();
        clearTimeout(timer);
      });

      async function poll() {
        try {
          if (current === 'auth') {
            const previous = history.value;
            const result = await jiraImportService.list(controller.signal);
            if (controller.signal.aborted) return;
            pollError.value = false;
            history.value = result;
            const activeIds = new Set(
              previous
                .filter(({ finished }) => finished === false)
                .map(({ id }) => id),
            );
            for (const status of result) {
              if (activeIds.has(status.id)) refreshProjects(status);
            }
            if (!result.some(({ finished }) => finished === false)) return;
          } else {
            const tracked = job.value;
            if (!tracked) return;
            const status = await jiraImportService.getStatus(
              tracked.id,
              controller.signal,
            );
            if (controller.signal.aborted) return;
            pollError.value = false;
            job.value = { ...tracked, ...status };
            if (status.finished === true) {
              refreshProjects(job.value);
              goTo('result');
              return;
            }
          }
          retryDelay = POLL_DELAY;
          timer = setTimeout(poll, POLL_DELAY);
        } catch (error) {
          if (controller.signal.aborted) return;
          pollError.value = true;
          if (!isAxiosError(error)) return;
          const status = error.response?.status;
          if (
            status === undefined ||
            status >= 500 ||
            status === 408 ||
            status === 429 ||
            (current === 'status' && status === 404)
          ) {
            timer = setTimeout(poll, retryDelay);
            retryDelay = Math.min(retryDelay * 2, MAX_POLL_RETRY_DELAY);
          }
        } finally {
          if (current === 'auth' && !controller.signal.aborted)
            historyLoading.value = false;
        }
      }

      if (current === 'auth') historyLoading.value = true;
      void poll();
    },
    { immediate: true },
  );

  onScopeDispose(() => {
    scope.abort();
    credentials.token = '';
    credentials.username = '';
  });

  return {
    step,
    credentials,
    projects,
    projectKey,
    workspaceId,
    workspaces,
    blockLinkId,
    relatesLinkIds,
    priorityMapping,
    linkTypes,
    priorities,
    sourceProject,
    destination,
    workspaceLoading,
    workspaceLoadError,
    history,
    job,
    jobProjectName,
    pending,
    submitError,
    alreadyRunning,
    historyLoading,
    pollError,
    cancellingId,
    cancelError,
    cancellationRequested,
    canConnect,
    canStart,
    goTo,
    connect,
    selectWorkspace,
    loadWorkspaceRoles,
    start,
    openJob,
    cancelImport,
    retryPolling,
  };
}
