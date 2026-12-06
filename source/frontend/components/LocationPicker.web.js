// components/LocationPicker.web.js : خريطة تحديد موقع العمل على الويب (OpenStreetMap/Leaflet)
// يقرأ موقع المستخدم من المتصفح عند أول فتح، يعكس الإحداثيات إلى اسم منطقة، ويضع الدبوس.
// إن رفض المستخدم الإذن أو تعذر القراءة: يحدد المكان بالضغط على الخريطة، وزر لإعادة المحاولة.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Txt, colors } from './ui';
import { useI18n } from '../i18n';
import { mapHtml } from './mapHtml';

const R6 = (v) => Math.round(v * 1e6) / 1e6;

// عكس الإحداثيات إلى اسم منطقة عربي عبر Nominatim (OpenStreetMap)
export const reverseGeocode = async (lat, lng) => {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=ar&lat=${lat}&lon=${lng}`;
    const r = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!r.ok) return { label: '' };
    const j = await r.json();
    const a = j.address || {};
    const area = a.suburb || a.neighbourhood || a.quarter || a.city_district || a.town || a.village || a.city || a.state || '';
    const street = [a.road, a.house_number].filter(Boolean).join(' ');
    const label = [street, area].filter(Boolean).join('، ') || String(j.display_name || '').split(',').slice(0, 2).join('، ');
    return { label, area };
  } catch (e) {
    return { label: '' };
  }
};

export default function LocationPicker({ center, onPick, height = 260, initial }) {
  const start = initial && typeof initial.lat === 'number' ? initial : center;
  const { t } = useI18n();
  const frame = useRef(null);
  const asked = useRef(false);
  const [status, setStatus] = useState('locating'); // locating | ok | denied | failed | manual
  const [note, setNote] = useState('جارٍ تحديد موقعك…');

  const pushToMap = (lat, lng) => {
    const w = frame.current && frame.current.contentWindow;
    if (w) w.postMessage({ type: 'set', lat, lng }, '*');
  };

  const take = useCallback((lat, lng, address) => {
    const p = { lat: R6(lat), lng: R6(lng) };
    if (address) p.address = address;
    pushToMap(p.lat, p.lng);
    onPick(p);
  }, [onPick]);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('failed');
      setNote(t('loc.unsupported'));
      return;
    }
    setStatus('locating');
    setNote(t('loc.locating'));
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        setStatus('ok');
        setNote(t('loc.found'));
        take(latitude, longitude);
        const g = await reverseGeocode(latitude, longitude);
        if (g.label) {
          setNote(t('loc.area', { area: g.label }));
          take(latitude, longitude, g.label);
        } else {
          setNote(t('loc.foundNoName'));
        }
      },
      (err) => {
        if (!initial && center) { pushToMap(center.lat, center.lng); take(center.lat, center.lng, center.name && center.name.ar ? center.name.ar : undefined); }
        if (err && err.code === 1) {
          setStatus('denied');
          setNote(t('loc.denied'));
        } else {
          setStatus('failed');
          setNote(t('loc.failed'));
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  }, [take, initial, center]);

  useEffect(() => {
    const h = (e) => {
      try {
        const m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (m && m.type === 'pick') {
          setStatus('manual');
          setNote(t('loc.lookingUp'));
          take(m.lat, m.lng);
          reverseGeocode(m.lat, m.lng).then((g) => {
            if (g.label) { setNote(t('loc.picked', { area: g.label })); take(m.lat, m.lng, g.label); }
            else setNote(t('loc.pickedNoName'));
          });
        }
      } catch (x) { /* رسائل أخرى */ }
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, [take]);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    if (!(initial && typeof initial.lat === 'number')) locate();
  }, [locate]);

  const tone = status === 'denied' || status === 'failed' ? colors.accent : status === 'ok' ? colors.ok : colors.muted;
  return (
    <View>
      <View style={{ height, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#DDE4E7' }}>
        <iframe ref={frame} title="pick" srcDoc={mapHtml(start.lat, start.lng, initial ? 15 : 12)} style={{ border: 0, width: '100%', height: '100%' }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <Txt size={13} style={{ flex: 1, color: tone }}>{note}</Txt>
        {status !== 'locating'
          ? <Pressable onPress={locate} style={{ backgroundColor: colors.primary, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }}>
              <Txt size={13} bold style={{ color: '#fff' }}>{status === 'ok' ? t('loc.refreshMine') : t('loc.useMine')}</Txt>
            </Pressable>
          : null}
      </View>
    </View>
  );
}
