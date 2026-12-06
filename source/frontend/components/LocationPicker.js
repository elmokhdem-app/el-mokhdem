// الهاتف: نفس صفحة الخريطة داخل WebView (غير مجرّبة على جهاز بعد)
import React from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { mapHtml } from './mapHtml';

export default function LocationPicker({ center, onPick, height = 260 }) {
  return (
    <View style={{ height, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#DDE4E7' }}>
      <WebView originWhitelist={['*']} source={{ html: mapHtml(center.lat, center.lng) }}
        onMessage={(e) => { try { const m = JSON.parse(e.nativeEvent.data); if (m.type === 'pick') onPick({ lat: Math.round(m.lat * 1e6) / 1e6, lng: Math.round(m.lng * 1e6) / 1e6 }); } catch (x) { /* تجاهل */ } }} />
    </View>
  );
}
