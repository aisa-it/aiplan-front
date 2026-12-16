import type { DtoStateLight } from '@aisa-it/aiplan-api-ts/src/data-contracts';

export const PROJECT_STATE_GROUPS = [
  'backlog',
  'unstarted',
  'started',
  'completed',
  'cancelled',
] as const;
export type ProjectStateGroup = (typeof PROJECT_STATE_GROUPS)[number];
export type ProjectState = DtoStateLight & { id: string };
export type ProjectStateDraft = {
  name: string;
  description: string;
  color: string;
  group: ProjectStateGroup;
  default?: true;
};

export function isProjectStateGroup(value: string): value is ProjectStateGroup {
  return PROJECT_STATE_GROUPS.some((group) => group === value);
}

const STATE_COLORS = [
  '#FF6900', '#FCB900', '#7BDCB5', '#00D084', '#8ED1FC',
  '#0693E3', '#ABB8C3', '#EB144C', '#F78DA7', '#9900EF',
];

export function randomStateColor() {
  return STATE_COLORS[Math.floor(Math.random() * STATE_COLORS.length)] ?? '#FF6900';
}
