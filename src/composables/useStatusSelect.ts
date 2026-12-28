import { ref } from 'vue';
import { Dialog } from 'quasar';
import { storeToRefs } from 'pinia';
import type {
  DtoStateLight,
  DtoUserLight,
} from '@aisa-it/aiplan-api-ts/src/data-contracts';

import { useUserStore } from 'src/stores/user-store';
import { useRolesStore } from 'src/stores/roles-store';
import { useProjectStore } from 'src/stores/project-store';
import { useWorkspaceStore } from 'src/stores/workspace-store';
import { useSingleIssueStore } from 'src/stores/single-issue-store';
import { useNotificationStore } from 'src/stores/notification-store';
import { useIssuesStatesFlowStore } from 'src/stores/issues-states-flow-store';
import { useProjectStatesFlowStore } from 'src/stores/project-states-flow-store';
import {
  useSprintStore,
  NotUpdated,
} from 'src/modules/sprints/stores/sprint-store';

import type { IProject, WorklogOnStateChange } from 'src/interfaces/projects';
import type { IWorklogCreate } from 'src/modules/single-issue/worklog/services/api';
import StatusWorklogDialog from 'src/modules/single-issue/worklog/ui/StatusWorklogDialog.vue';
import {
  canLogWork,
  isWorklogAdmin,
} from 'src/modules/single-issue/worklog/utils/permissions';

// Что нужно знать о задаче, чтобы сменить ей статус
export interface IStatusIssue {
  id: string;
  project: string;
  created_at?: string;
  state_detail?: DtoStateLight | null;
  // нет — задача открытого проекта
  project_detail?: Pick<
    IProject,
    'time_tracking_enabled' | 'worklog_on_state_change'
  > | null;
  author_detail?: DtoUserLight | null;
  assignee_details?: DtoUserLight[] | null;
}

const isClosedState = (state?: DtoStateLight | null) =>
  state?.group === 'completed' || state?.group === 'cancelled';

export function useStatusSelect(offSuccessNotification?: boolean) {
  const { currentWorkspaceSlug } = storeToRefs(useWorkspaceStore());
  const singleIssueStore = useSingleIssueStore();
  const projectStore = useProjectStore();
  const rolesStore = useRolesStore();
  const userStore = useUserStore();
  const sprintStore = useSprintStore();
  const { setNotificationView } = useNotificationStore();
  const issuesStatesFlowStore = useIssuesStatesFlowStore();
  const projectStatesFlowStore = useProjectStatesFlowStore();

  const items = ref<DtoStateLight[]>([]);
  const isLoading = ref(false);
  const error = ref('');

  const resetItems = () => (items.value = []);

  const loadItems = async (projectId: string, issueId?: string) => {
    if (items.value.length) return;

    const workspaceSlug = currentWorkspaceSlug.value ?? '';

    error.value = '';

    const loaderTimeout = setTimeout(() => (isLoading.value = true), 300);
    try {
      if (issueId) {
        items.value = await issuesStatesFlowStore.getAvailableStates(
          workspaceSlug,
          projectId,
          issueId,
        );
      } else {
        items.value = await projectStatesFlowStore.getAvailableStatesNewIssue(
          workspaceSlug,
          projectId,
        );
      }
    } catch (e) {
      error.value = 'Не удалось получить актуальные статусы';
    } finally {
      clearTimeout(loaderTimeout);
      isLoading.value = false;
    }
  };

  // Меняет статус; закрытие задачи по настройке проекта проходит через окно
  // списания времени. false — пользователь отказался, статус прежний.
  const updateStatus = async (
    issue: IStatusIssue,
    state: DtoStateLight,
  ): Promise<boolean> => {
    const slug = currentWorkspaceSlug.value;
    if (!slug) return false;

    const save = async (worklog?: IWorklogCreate) => {
      await singleIssueStore.updateIssueData(slug, issue.project, issue.id, {
        state: state.id,
        ...(worklog && { worklog }),
      });
    };

    // спрашиваем о времени, только когда открытую задачу закрывают
    const isClosing =
      isClosedState(state) && !isClosedState(issue.state_detail);
    const mode = isClosing ? getWorklogMode(issue) : 'off';

    if (mode === 'off') await save();
    else if (!(await saveWithWorklog(slug, issue, state, mode, save)))
      return false;

    sprintStore.triggerSprintRefresh(NotUpdated.SprintPage);
    resetItems();

    if (!offSuccessNotification)
      setNotificationView({ open: true, type: 'success' });

    return true;
  };

  // Режим списания для пользователя: по проекту самой задачи, а не открытому
  const getWorklogMode = (issue: IStatusIssue): WorklogOnStateChange => {
    const project = issue.project_detail ?? projectStore.project;
    if (!project?.time_tracking_enabled) return 'off';

    const mode = project.worklog_on_state_change ?? 'off';
    // обязательное списание касается каждого, предлагаем только тем, кто вправе
    if (
      mode === 'suggest' &&
      !canLogWork(
        issue,
        userStore.user?.id,
        rolesStore.getProjectRole(issue.project),
      )
    )
      return 'off';
    return mode;
  };

  const saveWithWorklog = (
    workspaceSlug: string,
    issue: IStatusIssue,
    state: DtoStateLight,
    mode: WorklogOnStateChange,
    save: (worklog?: IWorklogCreate) => Promise<void>,
  ) =>
    new Promise<boolean>((resolve) => {
      Dialog.create({
        component: StatusWorklogDialog,
        componentProps: {
          workspaceSlug,
          projectId: issue.project,
          issueCreatedAt: issue.created_at,
          isAdmin: isWorklogAdmin(rolesStore.getProjectRole(issue.project)),
          stateName: state.name,
          required: mode === 'required',
          save,
        },
      })
        .onOk(() => resolve(true))
        .onCancel(() => resolve(false));
    });

  return { items, isLoading, error, loadItems, resetItems, updateStatus };
}
