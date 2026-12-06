// screens/WelcomeScreen.js : أول شاشة بعد البداية: ثلاث قيم + فعل أساسي واحد.
import React from 'react';
import { View, ScrollView } from 'react-native';
import { Screen, Txt, Btn, LanguageSwitch, Icon } from '../components/ui';
import Logo, { Wordmark } from '../components/Logo';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { useViewport } from '../components/layout';

const VALUES = [
  { icon: 'shield', key: 'entry.value1' },
  { icon: 'wallet', key: 'entry.value2' },
  { icon: 'calendar', key: 'entry.value3' },
];

export default function WelcomeScreen({ navigation }) {
  const { t, dir } = useI18n();
  const { wide } = useViewport();
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: wide ? 'center' : 'flex-start', paddingHorizontal: 24, paddingTop: wide ? 24 : 36, paddingBottom: 28, width: '100%', maxWidth: wide ? 620 : 560, alignSelf: 'center' }}>
        <View style={wide ? { backgroundColor: theme.colors.surface, borderRadius: 28, padding: 32, borderWidth: 1, borderColor: theme.colors.line } : null}>
        <View style={{ flexDirection: dir === 'rtl' ? 'row' : 'row-reverse', alignItems: 'center' }}>
          <Wordmark size={30} />
        </View>
        <Txt variant="display" style={{ marginTop: 28 }}>{t('entry.welcomeTitle')}</Txt>
        <View style={{ marginTop: 26, gap: 20 }}>
          {VALUES.map((v) => (
            <View key={v.key} style={{ flexDirection: dir === 'rtl' ? 'row' : 'row-reverse', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.colors.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={v.icon} size={22} />
              </View>
              <Txt style={{ flex: 1 }} size={15}>{t(v.key)}</Txt>
            </View>
          ))}
        </View>
        {wide ? <View style={{ height: 28 }} /> : <View style={{ flex: 1, minHeight: 40 }} />}
        {/* لا مسار إلى شاشة الهاتف: لا مزود رسائل بعد، فالرمز لا يصل. المتابعة تذهب للدخول بالبريد الذي يعمل */}
        <Btn title={t('entry.continue')} onPress={() => navigation.navigate('Login')} style={{ minHeight: 56 }} />
        <Btn title={t('entry.createAccount')} kind="ghost" onPress={() => navigation.navigate('Register')} style={{ marginTop: 10 }} />
        <View style={{ alignItems: 'center', marginTop: 20 }}>
          <LanguageSwitch />
        </View>
        </View>
      </ScrollView>
    </Screen>
  );
}
