// components/layout.js : قياسات الشاشة وتأطير المحتوى.
// الهاتف كما هو تماما؛ كل ما في هذا الملف يعمل من 1024 بكسل وأعلى فقط.
import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { theme } from '../theme/theme';
import SideRail from './SideRail';
import { useI18n } from '../i18n';

export const BREAK = { tablet: 768, wide: 1024, xl: 1360 };
export const CONTENT_MAX = 1180;

// wide: سطح المكتب، columns: عدد أعمدة الشبكة
export function useViewport() {
  const { width, height } = useWindowDimensions();
  const wide = width >= BREAK.wide;
  const columns = width >= BREAK.xl ? 3 : wide ? 2 : 1;
  return { width, height, wide, columns };
}

// لقطة آخر حالة لشريط التبويب: الرف الجانبي يعرض نفس العناصر ونفس المحدد
// حتى يبقى التنقل ظاهرا على الشاشات التي تُفتح فوق التبويبات (تفاصيل طلب، محادثة...)
let SNAP = { items: [], active: null };
const SUBS = new Set();
// الرف يُرسم خارج المستكشف، فلا يعيد اللهب عند تغيير التبويب من تلقاء نفسه:
// نبلغ المشتركين صراحة عند كل تغيير حتى يتبع المحدد الشاشة الحالية
export const rememberTabs = (items, active) => {
  const same = SNAP.active === active && SNAP.items.length === items.length
    && SNAP.items.every((it, i) => it.name === items[i].name && it.label === items[i].label);
  if (same) return;
  SNAP = { items, active };
  SUBS.forEach((f) => f(SNAP));
};
export const tabsSnapshot = () => SNAP;
export const subscribeTabs = (f) => { SUBS.add(f); return () => SUBS.delete(f); };

// إطار سطح المكتب: عمود محتوى بعرض مقروء، والرف ثابت على يمينه (اتجاه عربي)
const FALLBACK = [
  { name: 'Search', key: 'tabs.services' },
  { name: 'Ikram', key: 'tabs.ikram' },
  { name: 'MyJobs', key: 'tabs.myJobs' },
  { name: 'Messages', key: 'tabs.messages' },
  { name: 'Map', key: 'tabs.map' },
  { name: 'Profile', key: 'tabs.profile' },
];

// إطار سطح المكتب: الرف على يمين الشاشة (اتجاه عربي) والمكدس كله بجانبه،
// فيبقى التنقل ظاهرا على كل الشاشات المفتوحة فوق التبويبات. الهاتف لا يتأثر إطلاقا.
export function DesktopShell({ children, signedIn, onSelect }) {
  const { wide } = useViewport();
  const { t } = useI18n();
  const [snap, setSnap] = React.useState(tabsSnapshot);
  React.useEffect(() => subscribeTabs(setSnap), []);
  if (!wide || !signedIn) return children;
  const items = snap.items.length ? snap.items : FALLBACK.map((x) => ({ name: x.name, label: t(x.key) }));
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: theme.colors.soft }}>
      <SideRail items={items} active={snap.active || 'Search'} onPress={onSelect} />
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}
