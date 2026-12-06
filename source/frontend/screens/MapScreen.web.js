// screens/MapScreen.web.js : نسخة الويب (OpenStreetMap) للتجربة فقط
import React from 'react';
import { View } from 'react-native';
import { getMarket, DEFAULT_MARKET } from '../config/markets';
import { Screen, Txt } from '../components/ui';
import { useViewport, CONTENT_MAX } from '../components/layout';
import { theme } from '../theme/theme';

export default function MapScreen() {
  const { wide } = useViewport();
  const c = getMarket(DEFAULT_MARKET).defaultCity;
  const d = 0.12;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${c.lng - d},${c.lat - d},${c.lng + d},${c.lat + d}&layer=mapnik&marker=${c.lat},${c.lng}`;
  // على سطح المكتب الخريطة لوحة بعرض مقروء داخل عمود، لا إطار يمتد من الحافة للحافة
  const wrap = wide
    ? { flex: 1, alignItems: 'center', backgroundColor: theme.colors.soft, padding: 20 }
    : { flex: 1 };
  const card = wide
    ? { flex: 1, width: '100%', maxWidth: CONTENT_MAX, backgroundColor: theme.colors.bg, borderRadius: 20, borderWidth: 1, borderColor: theme.colors.line, overflow: 'hidden' }
    : { flex: 1 };
  const mapBox = wide ? { flex: 1, margin: 12, marginTop: 0, borderRadius: 14, overflow: 'hidden', position: 'relative', minHeight: 320 } : { flex: 1, position: 'relative' };
  return (
    <Screen>
      <View style={wrap}>
        <View style={card}>
          <Txt muted style={{ padding: 12, paddingHorizontal: wide ? 14 : 12 }}>خريطة {c.name.ar} (عرض الوظائف على الخريطة في مرحلة لاحقة)</Txt>
          <View style={mapBox}>
            <iframe title="map" src={src} style={{ border: 0, position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' }} />
          </View>
        </View>
      </View>
    </Screen>
  );
}
