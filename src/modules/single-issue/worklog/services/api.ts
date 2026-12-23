// Записи работ задачи (учёт времени).
// Клиент aiplan-api-ts ещё не перегенерирован под эти ручки, поэтому запросы
// идут через api.request с локальными типами.
import { Issues } from '@aisa-it/aiplan-api-ts/src/Issues';
import { ContentType } from '@aisa-it/aiplan-api-ts/src/http-client';
import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { withInterceptors } from 'src/utils/interceptorsWithInstanceClass';

const api = new (withInterceptors(Issues))();

export interface IWorklog {
  id: string;
  workspace_id: string;
  project_id: string;
  issue_id: string;
  user_id: string;
  user_detail?: DtoUserLight | null;
  // день работы, "YYYY-MM-DD"
  work_date: string;
  spent_minutes: number;
  comment: string;
  created_by_id: string | null;
  created_at: string;
  updated_at: string;
}

// Числа времени задачи, минуты. В типах клиента aiplan-api-ts их ещё нет.
export interface IIssueTime {
  // null — оценки нет, 0 — значащий ноль
  estimate_time?: number | null;
  // сумма записей работ
  worklog_sum?: number;
  // оценка минус затрачено: отрицательный при перерасходе, null без оценки
  remaining_time?: number | null;
}

export interface IWorklogCreate {
  // за кого; не указан — за себя
  user_id?: string | null;
  work_date: string;
  spent_minutes: number;
  comment: string;
}

// Правка записи: уходят только изменённые поля. Работника сменить нельзя.
export interface IWorklogUpdate {
  work_date?: string;
  spent_minutes?: number;
  comment?: string;
}

interface IWorklogPage {
  count: number;
  offset: number;
  limit: number;
  result: IWorklog[] | null;
}

// больше сервер за раз не отдаёт
const PAGE_LIMIT = 100;

const path = (slug: string, projectId: string, issueId: string) =>
  `/api/auth/workspaces/${encodeURIComponent(slug)}/projects/${projectId}/issues/${issueId}/worklogs/`;

// Все записи задачи: сумма затраченного считается по ним, поэтому
// дочитываются все страницы.
export const getAllIssueWorklogs = async (
  slug: string,
  projectId: string,
  issueId: string,
): Promise<IWorklog[]> => {
  const all: IWorklog[] = [];
  for (let offset = 0; ; offset += PAGE_LIMIT) {
    const { data } = await api.request<IWorklogPage>({
      path: path(slug, projectId, issueId),
      method: 'GET',
      query: { offset, limit: PAGE_LIMIT },
      secure: true,
      format: 'json',
    });
    const page = data.result ?? [];
    all.push(...page);
    if (!page.length || all.length >= data.count) return all;
  }
};

export const createIssueWorklog = async (
  slug: string,
  projectId: string,
  issueId: string,
  body: IWorklogCreate,
): Promise<IWorklog> => {
  const { data } = await api.request<IWorklog>({
    path: path(slug, projectId, issueId),
    method: 'POST',
    body,
    secure: true,
    type: ContentType.Json,
    format: 'json',
  });
  return data;
};

export const updateIssueWorklog = async (
  slug: string,
  projectId: string,
  issueId: string,
  worklogId: string,
  body: IWorklogUpdate,
): Promise<IWorklog> => {
  const { data } = await api.request<IWorklog>({
    path: `${path(slug, projectId, issueId)}${worklogId}/`,
    method: 'PATCH',
    body,
    secure: true,
    type: ContentType.Json,
    format: 'json',
  });
  return data;
};

export const deleteIssueWorklog = async (
  slug: string,
  projectId: string,
  issueId: string,
  worklogId: string,
): Promise<void> => {
  await api.request<void>({
    path: `${path(slug, projectId, issueId)}${worklogId}/`,
    method: 'DELETE',
    secure: true,
  });
};
