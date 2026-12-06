// components/PlacePicker.web.js : اختيار موقع العمل في شيت من الأسفل.
// يقرأ موقع الجهاز تلقائيا عند الفتح، يعكس الإحداثيات إلى اسم منطقة، ويضع الدبوس.
// لو رفض المستخدم الإذن: يحدد المكان بالضغط على الخريطة أو يعيد المحاولة بزر.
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
        <LocationPicker center={center} initial={value} onPick={setDraft} height={280} />
        <View style={{ height: 6 }} />
        <Txt muted size={12}>{t('post.placePrivacy')}</Txt>
      </Sheet>
    </View>
  );
}
