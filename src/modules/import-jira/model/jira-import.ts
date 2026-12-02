import type { EntityJiraInfo, EntityPrioritiesMapping } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export type JiraProject = NonNullable<EntityJiraInfo['projects']>[number] & { key: string };

export const jiraImportSteps = ['auth', 'project', 'workspace', 'settings', 'status', 'result'] as const;
export type JiraImportStep = typeof jiraImportSteps[number];

export const jiraPriorityKeys = [
  'urgent_id', 'high_id', 'medium_id', 'low_id', 'null_id',
] as const satisfies readonly (keyof EntityPrioritiesMapping)[];

export const jiraImportStages = ['fetch', 'users', 'issues', 'attachments', 'db'] as const;
export type JiraImportStage = typeof jiraImportStages[number];

export function isJiraUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
  } catch {
    return false;
  }
}
