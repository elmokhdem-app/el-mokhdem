// components/JobMap.web.js : خريطة قراءة فقط تتمركز على موقع طالب الخدمة (دقيق لصاحب الطلب والمعيّن والإدارة، تقريبي لغيرهم)
import React from 'react';
import { View } from 'react-native';
import { mapHtml } from './mapHtml';

export default function JobMap({ location, exact, height = 180 }) {
  if (!location || typeof location.lat !== 'number') return null;
  return (
    <View style={{ height, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#DDE4E7', marginTop: 8 }}>
      <iframe title="job-location" srcDoc={mapHtml(location.lat, location.lng, exact ? 16 : 14, { readonly: true, approx: !exact })} style={{ border: 0, width: '100%', height: '100%' }} />
    </View>
  );
}
