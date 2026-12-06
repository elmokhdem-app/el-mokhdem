// screens/PhoneScreen.js : إدخال رقم الهاتف مع كود الدولة، ثم رمز التحقق.
import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { Alert } from '../components/Alert';
import { Screen, Txt, Field, Btn, Sheet, PickerRow, Icon, Press } from '../components/ui';
import { useI18n } from '../i18n';
import { getMarket, DEFAULT_MARKET } from '../config/markets';

const COUNTRIES = [
  { code: 'EG', dial: '+20', name: { ar: 'مصر', en: 'Egypt' } },
  { code: 'SA', dial: '+966', name: { ar: 'السعودية', en: 'Saudi Arabia' } },
  { code: 'AE', dial: '+971', name: { ar: 'الإمارات', en: 'United Arab Emirates' } },
];

export default function PhoneScreen({ navigation }) {
  const { t, loc, dir } = useI18n();
  const market = getMarket(DEFAULT_MARKET);
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [phone, setPhone] = useState('');
  const [open, setOpen] = useState(false);

  const send = () => {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 8) return Alert.alert(t('common.error'), t('entry.phoneInvalid'));
    navigation.navigate('Otp', { phone: `${country.dial} ${digits}`, dial: country.dial, digits });
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 28, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <Press onPress={() => navigation.goBack()} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#F5F5F7', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={dir === 'rtl' ? 'forward' : 'back'} size={20} />
        </Press>
        <Txt variant="display" style={{ marginTop: 22 }}>{t('entry.phoneTitle')}</Txt>
        <Txt muted size={15} style={{ marginTop: 6, marginBottom: 26 }}>{t('entry.phoneSubtitle')}</Txt>

        <PickerRow label={t('entry.phoneLabel')} icon="place" value={`${loc(country.name)}  ${country.dial}`} onPress={() => setOpen(true)} />
        <Field value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="100 123 4567" autoFocus />

        <View style={{ flex: 1, minHeight: 30 }} />
        <Btn title={t('entry.sendCode')} onPress={send} style={{ minHeight: 56 }} />
      </ScrollView>

      <Sheet open={open} onClose={() => setOpen(false)} title={t('entry.phoneLabel')}>
        {COUNTRIES.map((c) => (
          <Press key={c.code} onPress={() => { setCountry(c); setOpen(false); }} style={{ paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt bold={c.code === country.code}>{loc(c.name)}</Txt>
            <Txt muted>{c.dial}</Txt>
          </Press>
        ))}
      </Sheet>
    </Screen>
  );
}
