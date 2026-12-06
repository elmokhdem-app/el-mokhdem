// عنوان الخادم من متغير البيئة (يبدأ بـ EXPO_PUBLIC_ ليدخل في التطبيق)
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:5000';
// نسخة العرض: تعمل بلا خادم من لقطة بيانات محفوظة داخل التطبيق
export const DEMO_MODE = process.env.EXPO_PUBLIC_DEMO === '1';
export const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';
