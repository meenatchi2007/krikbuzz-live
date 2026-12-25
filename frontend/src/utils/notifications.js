import { matchApi } from '../services/api';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

export async function enableWicketNotifications(matchId) {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { enabled: false, reason: 'Browser does not support notifications.' };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { enabled: false, reason: 'Notification permission was denied.' };
  }

  // Attempt Web Push subscription if VAPID key is configured on the server
  try {
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      const { publicKey } = await matchApi.getVapidKey();
      if (publicKey) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
        await matchApi.subscribePush(matchId, sub.toJSON());
      }
    }
  } catch (_err) {
    // Browser Notification API fallback remains enabled
  }

  return { enabled: true };
}

export function showLocalWicketNotification(ball) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    const title = `WICKET! ${ball.scoreSnapshot?.battingTeam || 'Match Update'}`;
    const body = `${ball.wicket?.playerOut || ball.batsman} out (${ball.wicket?.type || 'wicket'})! Score: ${ball.scoreSnapshot?.runs ?? 0}/${ball.scoreSnapshot?.wickets ?? 0} (${ball.overLabel})`;
    new Notification(title, { body, icon: '/icon.svg', tag: `wicket-${ball.seq}` });
  } catch (_err) {
    // ignore
  }
}
