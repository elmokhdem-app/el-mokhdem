// components/PlacePicker.js : اختيار موقع العمل على الهاتف في شيت من الأسفل (خريطة داخل WebView).
import React, { useState } from 'react';
import { View } from 'react-native';
import { Txt, Sheet, PickerRow, Btn } from './ui';
import { useI18n } from '../i18n';
import LocationPicker from './LocationPicker';

const label = (loc) => (loc ? (loc.address ? loc.address : `${loc.lat}, ${loc.lng}`) : '');

export default function PlacePicker({ label: fieldLabel, value, onChange, center }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || null);
  return (
    <View>
      <PickerRow label={fieldLabel || t('post.place')} icon="place" value={label(value)} placeholder={t('post.placePlaceholder')} onPress={() => { setDraft(value || null); setOpen(true); }} />
      <Sheet open={open} onClose={() => setOpen(false)} title={t('post.placeSheet')} footer={<Btn title={t('post.placeConfirm')} onPress={() => { onChange(draft); setOpen(false); }} />}>
        <LocationPicker center={center} onPick={setDraft} height={280} />
        <View style={{ height: 6 }} />
        <Txt muted size={12}>{t('post.placePrivacy')}</Txt>
      </Sheet>
    </View>
  );
}
