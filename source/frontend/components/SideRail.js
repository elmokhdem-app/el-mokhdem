// components/SideRail.js : الرف الجانبي لسطح المكتب. عرض فقط: العناصر تأتي من شريط التبويب
// نفسه حتى يبقى الرف وشريط الهاتف شيئا واحدا في الترتيب والأسماء.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Txt, Press } from './ui';
import { theme, fontFor } from '../theme/theme';
import Logo, { Wordmark } from './Logo';

// أيقونة لكل تبويب: مملوءة عند التحديد، ومفرغة عند السكون
export const TAB_ICONS = {
  Search: 'search', MyJobs: 'briefcase', Messages: 'chatbubble', Ikram: 'heart',
  Admin: 'speedometer', Map: 'map', Profile: 'person',
};

export const RAIL_WIDTH = 232;
const QUIET = '#8B96A0';

// الرف يُرسم خارج المستكشف، أي خارج مزوّد المناطق الآمنة، فخطاف useSafeAreaInsets
// يرمي خطأ هناك. نقرأ السياق مباشرة ونرجع أصفارا لو لم يوجد مزوّد (الويب بلا نتوء).
const useInsetsSafe = () => React.useContext(SafeAreaInsetsContext) || { top: 0, bottom: 0, left: 0, right: 0 };

export default function SideRail({ items = [], active, onPress }) {
  const insets = useInsetsSafe();
  return (
    <View style={[styles.rail, { paddingTop: (insets.top || 0) + 20, paddingBottom: (insets.bottom || 0) + 20 }]}>
      <View style={styles.brand}>
        <Logo size={34} />
        <Wordmark size={19} />
      </View>
      <View style={styles.list}>
        {items.map((it) => {
          const focused = it.name === active;
          const base = TAB_ICONS[it.name] || 'ellipse';
          return (
            <Press key={it.name} onPress={() => onPress && onPress(it.name)} scale={0.98} style={[styles.item, focused && styles.itemOn]}>
              <Ionicons name={focused ? base : `${base}-outline`} size={20} color={focused ? theme.colors.text : QUIET} />
              <Txt numberOfLines={1} size={14} style={{ flex: 1, fontFamily: fontFor(focused ? '700' : '600'), color: focused ? theme.colors.text : QUIET }}>{it.label}</Txt>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {
    width: RAIL_WIDTH,
    backgroundColor: theme.colors.surface,
    borderLeftWidth: 1,
    borderLeftColor: theme.colors.line,
    paddingHorizontal: 14,
    gap: 20,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 6 },
  list: { gap: 3 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 14 },
  itemOn: { backgroundColor: 'rgba(20,41,58,0.07)' },
});
