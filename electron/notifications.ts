import { Notification } from 'electron';

export function showWindowsToast(title: string, body: string): void {
  if (!Notification.isSupported()) return;

  const notification = new Notification({ title, body, silent: false });
  notification.show();
}
