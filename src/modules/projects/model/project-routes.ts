import type { DtoProjectLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export function getProjectRoute(
  workspace: string,
  project: DtoProjectLight,
  name: 'project' | 'project-settings' = 'project',
) {
  const key = project.identifier || project.id;
  return key ? { name, params: { workspace, project: key } } : null;
}
