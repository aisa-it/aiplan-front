import { DtoUserLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

const MEMBER_ROLE = 10;
const ADMIN_ROLE = 15;

interface IssuePeople {
  author_detail?: DtoUserLight | null;
  assignee_details?: DtoUserLight[] | null;
}

export const isWorklogAdmin = (projectRole: number) =>
  projectRole === ADMIN_ROLE;

// Как на сервере: администратор проекта пишет за любого, исполнитель и автор
// задачи (участники проекта, не гости) — только за себя.
export const canLogWork = (
  issue: IssuePeople | null | undefined,
  userId: string | undefined,
  projectRole: number,
): boolean => {
  if (isWorklogAdmin(projectRole)) return true;
  if (!issue || !userId || projectRole < MEMBER_ROLE) return false;
  return (
    issue.author_detail?.id === userId ||
    !!issue.assignee_details?.some((a) => a.id === userId)
  );
};
