import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export function subscribeUas7NotificationNavigation(): () => void {
  const listener = Notifications.addNotificationResponseReceivedListener((response) => {
    if (response.notification.request.content.data?.destination === 'uas7') {
      router.push('/feature/uas7');
    }
  });
  return () => listener.remove();
}
