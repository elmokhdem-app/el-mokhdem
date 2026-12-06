// screens/MapScreen.web.js : نسخة الويب (OpenStreetMap) للتجربة فقط
import React from 'react';
import { View } from 'react-native';
import { getMarket, DEFAULT_MARKET } from '../config/markets';
import { Screen, Txt } from '../components/ui';

export default function MapScreen() {
  const c = getMarket(DEFAULT_MARKET).defaultCity;
  const d = 0.12;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${c.lng - d},${c.lat - d},${c.lng + d},${c.lat + d}&layer=mapnik&marker=${c.lat},${c.lng}`;
  return (
    <Screen>
      <Txt muted style={{ padding: 12 }}>خريطة {c.name.ar} (عرض الوظائف على الخريطة في مرحلة لاحقة)</Txt>
      <View style={{ flex: 1 }}>
        <iframe title="map" src={src} style={{ border: 0, width: '100%', height: '100%' }} />
      </View>
    </Screen>
  );
}
