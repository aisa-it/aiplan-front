import { useNotificationStore } from 'src/stores/notification-store';

// Перехватчик axios сам показывает ошибки 400/409 (пустое название, дубль),
// а на 404 молчит. «Команда/роль не найдена» здесь значит, что её удалили
// в соседней вкладке, — показываем текст сервера.
export const useTeamNotify = () => {
  const { setNotificationView } = useNotificationStore();

  const success = (customMessage: string) =>
    setNotificationView({ open: true, type: 'success', customMessage });

  const fail = (e: any) => {
    const res = e?.response;
    if (res?.status !== 404) return;
    setNotificationView({
      open: true,
      type: 'error',
      customMessage: res.data?.ru_error || 'Не найдено',
    });
  };

  return { success, fail };
};
