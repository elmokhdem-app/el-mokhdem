// components/Icon.js : مجموعة أيقونات واحدة بوزن خط واحد (Ionicons outline).
// لا تستخدم أيقونة من مكان آخر: أضف الاسم هنا مرة واحدة ليستخدمه كل التطبيق.
import React from 'react';
import { Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme/theme';

const MAP = {
  search: 'search-outline',
  filter: 'options-outline',
  close: 'close',
  back: 'arrow-back',
  forward: 'arrow-forward',
  chevron: 'chevron-back',
  down: 'chevron-down',
  check: 'checkmark',
  plus: 'add',
  minus: 'remove',
  calendar: 'calendar-outline',
  clock: 'time-outline',
  place: 'location-outline',
  navigate: 'navigate-outline',
  wallet: 'wallet-outline',
  user: 'person-outline',
  bell: 'notifications-outline',
  chat: 'chatbubble-outline',
  briefcase: 'briefcase-outline',
  heart: 'heart-outline',
  map: 'map-outline',
  star: 'star',
  stop: 'stop',
  photo: 'image-outline',
  camera: 'camera-outline',
  doc: 'document-text-outline',
  shield: 'shield-checkmark-outline',
  trash: 'trash-outline',
  edit: 'create-outline',
  more: 'ellipsis-horizontal',
  // تصنيفات الخدمات
  cleaning: 'sparkles-outline',
  cooking: 'restaurant-outline',
  plumbing: 'water-outline',
  painting: 'color-palette-outline',
  electric: 'flash-outline',
  carpentry: 'hammer-outline',
  cooling: 'snow-outline',
  driving: 'car-outline',
  security: 'shield-outline',
  childcare: 'happy-outline',
  nursing: 'medkit-outline',
  events: 'balloon-outline',
  moving: 'cube-outline',
  garden: 'leaf-outline',
  service: 'construct-outline',
};

// اسم أيقونة التصنيف من معرّف التصنيف أو اسمه
export const categoryIcon = (id = '', name = '') => {
  const s = `${id} ${name}`.toLowerCase();
  if (/clean|نظاف|تنظيف/.test(s)) return 'cleaning';
  if (/cook|chef|طبخ|شيف/.test(s)) return 'cooking';
  if (/plumb|سباك|مياه/.test(s)) return 'plumbing';
  if (/paint|نقاش|دهان/.test(s)) return 'painting';
  if (/electr|كهرب/.test(s)) return 'electric';
  if (/carpent|نجار/.test(s)) return 'carpentry';
  if (/ac|hvac|تكييف|تبريد/.test(s)) return 'cooling';
  if (/driv|سائق/.test(s)) return 'driving';
  if (/secur|guard|حراس/.test(s)) return 'security';
  if (/child|baby|جليس|أطفال/.test(s)) return 'childcare';
  if (/nurs|elder|تمريض|كبار/.test(s)) return 'nursing';
  if (/event|party|مناسب|حفل/.test(s)) return 'events';
  if (/mov|furniture|نقل|أثاث/.test(s)) return 'moving';
  if (/garden|حدائق/.test(s)) return 'garden';
  if (/ikram|إكرام|عزاء/.test(s)) return 'heart';
  return 'service';
};

// رمز ودود لكل صنعة: عائلة إيموجي واحدة، بدل أيقونات الأدوات
const EMOJI = {
  cleaning: '🧹', cooking: '🍲', plumbing: '🚰', painting: '🎨', electric: '💡',
  carpentry: '🪚', cooling: '❄️', driving: '🚗', security: '🛡️', childcare: '🧸',
  nursing: '🩺', events: '🎈', moving: '📦', garden: '🌿', heart: '🤍', service: '🤝',
};

export default function Icon({ name, size = 22, color = theme.colors.text, style }) {
  if (EMOJI[name]) return <Text style={[{ fontSize: Math.round(size * 1.1), lineHeight: Math.round(size * 1.3) }, style]}>{EMOJI[name]}</Text>;
  return <Ionicons name={MAP[name] || name || 'ellipse-outline'} size={size} color={color} style={style} />;
}
