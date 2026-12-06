// components/WhenField.js : اختيار الموعد على الهاتف داخل شيت، بكتابة اليوم والساعة.
import React, { useState } from 'react';
import { View } from 'react-native';
import { Txt, Sheet, PickerRow, Btn, Field } from './ui';
import { useI18n } from '../i18n';

export default function WhenField({ label, value, onChange, placeholder }) {
  const { t, fmtDateTime } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || '');
  return (
    <View>
      <PickerRow label={label} icon="calendar" value={value ? fmtDateTime(value) : ''} placeholder={placeholder || t('post.when')} onPress={() => { setDraft(value || ''); setOpen(true); }} />
      <Sheet open={open} onClose={() => setOpen(false)} title={t('post.whenSheet')} footer={<Btn title={t('post.whenConfirm')} onPress={() => { onChange(draft); setOpen(false); }} />}>
        <Field label={t('post.when')} value={draft} onChangeText={setDraft} placeholder="2026-12-20 18:00" />
        {draft ? <Txt bold size={15}>{fmtDateTime(draft)}</Txt> : null}
      </Sheet>
    </View>
  );
}
