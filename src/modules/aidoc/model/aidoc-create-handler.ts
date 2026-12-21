import type { InjectionKey, ShallowRef } from 'vue';

export const createAidocHandlerKey: InjectionKey<ShallowRef<(() => void) | null>> =
  Symbol('createAidocHandler');
