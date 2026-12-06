// screens/LoginScreen.js : دخول + مبدّل اللغة. كل النصوص من i18n.
import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { Alert } from '../components/Alert';
import api, { errMsg } from '../services/api';
import { useSession } from '../components/Session';
import { Screen, Txt, Field, Btn, LanguageSwitch, colors, Press } from '../components/ui';
import { DEMO_MODE } from '../config/env';
import { useI18n } from '../i18n';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState(DEMO_MODE ? 'mona@demo.com' : '');
  const [password, setPassword] = useState(DEMO_MODE ? 'demo12345' : '');
  const [loading, setLoading] = useState(false);
  const { signIn } = useSession();
  const { t } = useI18n();

  const handleLogin = async () => {
    if (!email.includes('@')) return Alert.alert(t('common.error'), t('auth.emailInvalid'));
    if (password.length < 8) return Alert.alert(t('common.error'), t('auth.passwordShort'));
    setLoading(true);
    try {
      const { data } = await api.post('/login', { email: email.trim(), password });
      await signIn(data.token);
      navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] });
    } catch (error) {
      Alert.alert(t('auth.loginFailed'), errMsg(error));
    } finally { setLoading(false); }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 24, justifyContent: 'center', flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <Txt bold size={34} style={{ color: colors.primary, textAlign: 'center' }}>{t('app.name')}</Txt>
          <Txt muted style={{ textAlign: 'center', marginTop: 6 }}>{t('app.tagline')}</Txt>
          {DEMO_MODE ? (
            <Txt muted size={12} style={{ textAlign: 'center', marginTop: 10, lineHeight: 20 }}>{t('auth.demoNote')}</Txt>
          ) : null}
        </View>
        <Field label={t('auth.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="name@example.com" />
        <Field label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry placeholder={t('auth.passwordShort')} />
        <Btn title={t('auth.login')} onPress={handleLogin} loading={loading} />
        <Btn title={t('auth.register')} kind="ghost" onPress={() => navigation.navigate('Register')} />
        <Press onPress={() => navigation.navigate('Forgot')} scale={0.97} style={{ marginTop: 10, alignSelf: 'center' }}>
          <Txt size={13} bold style={{ color: colors.accent }}>{t('auth.forgot')}</Txt>
        </Press>
        <View style={{ alignItems: 'center', marginTop: 24 }}>
          <Txt muted size={12} style={{ marginBottom: 8 }}>{t('lang.label')}</Txt>
          <LanguageSwitch />
        </View>
      </ScrollView>
    </Screen>
  );
}
