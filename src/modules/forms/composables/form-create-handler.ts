import type { InjectionKey, ShallowRef } from 'vue';

export const createFormHandlerKey: InjectionKey<
  ShallowRef<(() => void) | null>
> = Symbol('createFormHandler');
