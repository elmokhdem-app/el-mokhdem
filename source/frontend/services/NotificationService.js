// services/NotificationService.js (الهاتف فقط)
// يحتاج بناء تطوير (dev build) لأن Firebase وحدة أصلية. على الويب يُستخدم الملف .web.js الفارغ.
import api from './api';

export const getFcmToken = async () => {
  try {
    const messaging = require('@react-native-firebase/messaging').default;
    const fcmToken = await messaging().getToken();
    if (fcmToken) await api.post('/notifications/token', { fcmToken });
  } catch (error) {
    console.warn('الإشعارات غير مفعّلة:', error.message);
  }
};

export const requestUserPermission = async () => {
  try {
    const messaging = require('@react-native-firebase/messaging').default;
    const status = await messaging().requestPermission();
    const enabled = status === messaging.AuthorizationStatus.AUTHORIZED || status === messaging.AuthorizationStatus.PROVISIONAL;
    if (enabled) await getFcmToken();
  } catch (error) {
    console.warn('الإشعارات غير مفعّلة:', error.message);
  }
};
