// screens/ForgotPasswordScreen.js : استعادة كلمة المرور بلا وعود كاذبة.
// لا توجد خدمة بريد مفعّلة بعد، فالشاشة تقول ذلك صريحا وتوصل المستخدم بإنسان.
import React from 'react';
import { View, Linking } from 'react-native';
import { Screen, Txt, Card, Btn, Press, Icon } from '../components/ui';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';

// جهة الاتصال: بريد المشروع ورقم واتساب الدعم الذي أكده صاحب المشروع.
const SUPPORT_EMAIL = 'mukhdmapp@gmail.com';
const SUPPORT_WHATSAPP = '201022773217'; // بالصيغة الدولية التي يحتاجها رابط واتساب
const SUPPORT_WHATSAPP_DISPLAY = '0102 277 3217'; // كما يقرأها المستخدم في مصر

const c = theme.colors;

export default function ForgotPasswordScreen({ navigation }) {
  const { t } = useI18n();
  const mail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('استعادة كلمة المرور - المخدم')}`;
  const waLink = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent('استعادة كلمة المرور - المخدم')}`;
  return (
    <Screen>
      <View style={{ padding: 20 }}>
        <Txt variant="h1" style={{ marginTop: 8 }}>{t('forgot.title')}</Txt>
        <Txt muted size={14} style={{ marginTop: 10, lineHeight: 24 }}>{t('forgot.intro')}</Txt>

        <Card style={{ marginHorizontal: 0, marginTop: 18 }}>
          <Txt bold size={15} style={{ marginBottom: 10 }}>{t('forgot.stepsTitle')}</Txt>
          {[t('forgot.step1'), t('forgot.step2'), t('forgot.step3')].map((line, i) => (
            <View key={line} style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Txt size={11} bold style={{ color: c.accent }}>{i + 1}</Txt>
              </View>
              <Txt size={13.5} style={{ flex: 1, lineHeight: 22 }}>{line}</Txt>
            </View>
          ))}
        </Card>

        <Btn title={t('forgot.email')} icon="doc" onPress={() => Linking.openURL(mail)} style={{ marginTop: 18 }} />

        <Btn
          title={t('forgot.whatsapp')}
          kind="ghost"
          icon="chat"
          style={{ marginTop: 10 }}
          onPress={() => Linking.openURL(waLink)}
        />

        {/* الرقم مكتوب صريحا تحت الزر، وليس مخفيا داخل رابط فقط */}
        <Press onPress={() => Linking.openURL(waLink)} scale={0.99} style={{ marginTop: 8, alignSelf: 'center' }}>
          <Txt size={14} bold style={{ color: c.text, writingDirection: 'ltr' }}>{SUPPORT_WHATSAPP_DISPLAY}</Txt>
        </Press>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 }}>
          <Icon name="shield" size={16} color={c.textMuted} />
          <Txt muted size={12} style={{ flex: 1, lineHeight: 20 }}>{t('forgot.neverAsk')}</Txt>
        </View>

        <Press onPress={() => navigation.goBack()} scale={0.97} style={{ marginTop: 22, alignSelf: 'center' }}>
          <Txt size={13} bold style={{ color: c.accent }}>{t('forgot.back')}</Txt>
        </Press>
      </View>
    </Screen>
  );
}
