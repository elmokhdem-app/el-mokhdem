// components/BottomBar.js : شريط التنقل. كبسولة زجاجية عائمة على الهاتف،
// ورف جانبي ثابت على سطح المكتب (1024 بكسل وأعلى) بنفس العناصر ونفس الترتيب.
// زجاج حقيقي على الويب (backdrop-filter) وضباب أصلي على الهاتف (expo-blur) لو متاح،
// وإلا خلفية شبه شفافة. الهوية من الثيم: حبر كحلي، ورق دافئ، ولا لون إضافي.
import React from 'react';
import { View, Platform, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Txt, Press } from './ui';
import { theme, fontFor } from '../theme/theme';
import { useViewport, rememberTabs } from './layout';
import { TAB_ICONS } from './SideRail';

export { TAB_ICONS };

let BlurView = null;
try { BlurView = require('expo-blur').BlurView; } catch (e) { BlurView = null; }

const INK = theme.colors.text;
const QUIET = '#8B96A0';

export default function BottomBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { wide } = useViewport();
  // الاتجاه RTL يتكفل بترتيب الصف (direction: rtl على الويب، وforceRTL على الهاتف)، فلا نعكسه يدويا
  const routes = state.routes;
  const activeKey = state.routes[state.index] && state.routes[state.index].key;

  const parts = (route) => {
    const { options } = descriptors[route.key];
    const focused = route.key === activeKey;
    const label = options.tabBarLabel ?? options.title ?? route.name;
    const base = TAB_ICONS[route.name] || 'ellipse';
    const onPress = () => {
      const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
    };
    return { focused, label, base, onPress };
  };

  // سطح المكتب: لا شريط هنا. الرف يرسمه الهيكل خارج المكدس (layout.js) حتى يبقى
  // ظاهرا على الشاشات المفتوحة فوق التبويبات، ونحفظ هنا لقطة العناصر والمحدد له.
  const wideItems = routes.map((route) => ({ name: route.name, label: parts(route).label }));
  const wideActive = state.routes[state.index] ? state.routes[state.index].name : null;
  const wideKey = wideItems.map((x) => `${x.name}:${x.label}`).join('|') + '#' + wideActive;
  React.useEffect(() => { if (wide) rememberTabs(wideItems, wideActive); /* eslint-disable-next-line */ }, [wideKey, wide]);
  if (wide) return null;

  const glass = Platform.OS === 'web'
    ? { backgroundColor: 'rgba(255,255,255,0.66)', backdropFilter: 'blur(22px) saturate(150%)', WebkitBackdropFilter: 'blur(22px) saturate(150%)' }
    : { backgroundColor: 'rgba(255,255,255,0.78)' };

  const pill = (
    <View style={[styles.pill, glass]}>
      {routes.map((route) => {
        const { focused, label, base, onPress } = parts(route);
        return (
          <Press key={route.key} onPress={onPress} scale={0.94} style={styles.item} hitSlop={4}>
            <View style={[styles.iconWrap, focused && styles.iconWrapOn]}>
              <Ionicons name={focused ? base : `${base}-outline`} size={21} color={focused ? INK : QUIET} />
            </View>
            <Txt
              numberOfLines={1}
              size={11}
              style={{
                marginTop: 2, textAlign: 'center',
                fontFamily: fontFor(focused ? '700' : '600'),
                color: focused ? INK : QUIET,
              }}
            >{label}</Txt>
          </Press>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.wrap, { paddingBottom: (insets.bottom || 0) + (Platform.OS === 'web' ? 12 : 8) }]} pointerEvents="box-none">
      {Platform.OS !== 'web' && BlurView
        ? <BlurView intensity={62} tint="light" style={styles.blurClip}>{pill}</BlurView>
        : pill}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    paddingTop: 8,
    backgroundColor: theme.colors.bg,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 26,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(20,41,58,0.12)',
    shadowColor: '#14293A',
    shadowOpacity: 0.10,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  blurClip: { borderRadius: 26, overflow: 'hidden' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 2 },
  iconWrap: { minWidth: 44, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  iconWrapOn: { backgroundColor: 'rgba(20,41,58,0.07)' },
});
