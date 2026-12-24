import type { EventBusKey } from '@vueuse/core';

type FormChange = { workspaceSlug: string } & (
  | { type: 'created' }
  | { type: 'updated'; formSlug: string; title: string }
  | { type: 'deleted'; formSlug: string }
);

export const formChangedEvent: EventBusKey<FormChange> = Symbol('formChanged');
