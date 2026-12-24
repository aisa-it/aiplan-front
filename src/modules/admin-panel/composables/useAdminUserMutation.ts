import { useRouter } from 'vue-router';
import { adminPanelApi } from '@/services/clients';
import { useUserStore } from '@/stores/user-store';
import type { AdminUserPatch } from '../model/admin-user';

export function useAdminUserMutation() {
  const router = useRouter();
  const userStore = useUserStore();

  async function updateUser(id: string, patch: AdminUserPatch) {
    const { data } = await adminPanelApi.updateUser(id, patch);
    const current = userStore.user;
    if (current?.id === id) {
      userStore.replaceUser({ ...current, ...patch, ...data });
      if (patch.is_active === false) await router.replace('/signin');
      else if (patch.is_superuser === false) await router.replace({ name: 'main' });
    }
    return data;
  }

  async function deleteUser(id: string) {
    await adminPanelApi.deleteUser(id);
    if (userStore.user?.id === id) {
      userStore.$patch({ user: null });
      await router.replace('/signin');
    }
  }

  return { updateUser, deleteUser };
}
