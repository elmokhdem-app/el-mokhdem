// screens/MapScreen.js (الهاتف): خريطة Mapbox تتمركز على مدينة السوق الافتراضية.
// تحتاج بناء تطوير (dev build) وليس Expo Go. نسخة الويب في MapScreen.web.js.
import React from 'react';
import { View, StyleSheet } from 'react-native';
import MapboxGL from '@rnmapbox/maps';
import { MAPBOX_TOKEN } from '../config/env';
import { getMarket, DEFAULT_MARKET } from '../config/markets';

MapboxGL.setAccessToken(MAPBOX_TOKEN);

export default function MapScreen() {
  const c = getMarket(DEFAULT_MARKET).defaultCity;
  return (
    <View style={styles.container}>
      <MapboxGL.MapView style={styles.map}>
        <MapboxGL.Camera zoomLevel={11} centerCoordinate={[c.lng, c.lat]} />
      </MapboxGL.MapView>
    </View>
  );
}
const styles = StyleSheet.create({ container: { flex: 1 }, map: { flex: 1 } });
