// components/WhenField.web.js : اختيار الموعد في شيت من الأسفل.
// يستخدم تقويم المتصفح الحقيقي (datetime-local) فيفتح تقويم iOS لاختيار اليوم والساعة، ويعرض القيمة بالعربية.
import React, { useState } from 'react';
import { View } from 'react-native';
import { Txt, Sheet, PickerRow, Btn, colors } from './ui';
import { useI18n } from '../i18n';

export default function WhenField({ label, value, onChange, placeholder }) {
  const { t, fmtDateTime } = useI18n();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value || '');
  const openSheet = () => { setDraft(value || ''); setOpen(true); };
  return (
    <View>
      <PickerRow label={label} icon="calendar" value={value ? fmtDateTime(value) : ''} placeholder={placeholder || t('post.when')} onPress={openSheet} />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={t('post.whenSheet')}
        footer={<Btn title={t('post.whenConfirm')} onPress={() => { onChange(draft); setOpen(false); }} />}
      >
        <Txt muted size={14} style={{ marginBottom: 12 }}>{t('post.whenHint')}</Txt>
        <input
          type="datetime-local"
          value={draft || ''}
          onChange={(e) => setDraft(e.target.value)}
          onClick={(e) => { try { e.currentTarget.showPicker && e.currentTarget.showPicker(); } catch (x) { /* المتصفح يفتحه بنفسه */ } }}
          style={{
            width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 17, color: colors.text,
            background: '#F5F5F7', border: '1px solid #F5F5F7', borderRadius: 16, padding: '14px 14px',
            direction: 'rtl', textAlign: 'right', appearance: 'none', WebkitAppearance: 'none', minHeight: 54,
          }}
        />
        {draft ? <Txt bold size={15} style={{ marginTop: 14, color: colors.primary }}>{fmtDateTime(draft)}</Txt> : null}
        <View style={{ height: 8 }} />
      </Sheet>
    </View>
  );
}
