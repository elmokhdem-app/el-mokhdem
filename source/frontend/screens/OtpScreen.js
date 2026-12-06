// screens/OtpScreen.js : رمز التحقق: أربع خانات، عدّاد لإعادة الإرسال، ثم الدخول.
import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, TextInput } from 'react-native';
import { Alert } from '../components/Alert';
import { Screen, Txt, Btn, Icon, Press, colors } from '../components/ui';
import { useI18n } from '../i18n';
import { DEMO_MODE } from '../config/env';
import api from '../services/api';
import { useSession } from '../components/Session';
import { theme } from '../theme/theme';

const LEN = 4;

export default function OtpScreen({ navigation, route }) {
  const { t, dir, fmtNum } = useI18n();
  const { signIn } = useSession();
  const phone = route.params?.phone || '';
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(30);
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    if (left <= 0) return undefined;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const verify = async () => {
    if (code.length !== LEN) return Alert.alert(t('common.error'), t('entry.otpWrong'));
    setBusy(true);
    try {
      if (DEMO_MODE) {
        if (code !== '1234') { setBusy(false); return Alert.alert(t('common.error'), t('entry.otpWrong')); }
        const { data } = await api.post('/login', { email: 'mona@demo.com', password: 'demo12345' });
        await signIn(data.token);
        navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] });
        return;
      }
      Alert.alert(t('common.error'), t('entry.otpWrong'));
    } catch (e) {
      Alert.alert(t('common.error'), t('entry.otpWrong'));
    } finally { setBusy(false); }
  };

  useEffect(() => { if (code.length === LEN) verify(); }, [code]);

  const cells = Array.from({ length: LEN });
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 28, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <Press onPress={() => navigation.goBack()} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: theme.colors.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={dir === 'rtl' ? 'forward' : 'back'} size={20} />
        </Press>
        <Txt variant="display" style={{ marginTop: 22 }}>{t('entry.otpTitle')}</Txt>
        <Txt muted size={15} style={{ marginTop: 6 }}>{t('entry.otpSubtitle', { phone })}</Txt>

        <Press onPress={() => input.current && input.current.focus()} style={{ marginTop: 28, flexDirection: dir === 'rtl' ? 'row' : 'row-reverse', gap: 12, justifyContent: 'center' }}>
          {cells.map((_, i) => (
            <View key={i} style={{
              width: 62, height: 70, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
              backgroundColor: code.length === i ? '#FFFFFF' : theme.colors.soft,
              borderWidth: code.length === i ? 2 : 1, borderColor: code.length === i ? theme.colors.text : theme.colors.soft,
            }}>
              <Txt bold size={26}>{code[i] || ''}</Txt>
            </View>
          ))}
        </Press>
        <TextInput
          ref={input}
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, LEN))}
          keyboardType="number-pad"
          autoFocus
          style={{ position: 'absolute', opacity: 0, height: 1, width: 1 }}
        />

        {DEMO_MODE ? <Txt muted size={12} style={{ textAlign: 'center', marginTop: 14 }}>{t('entry.otpDemo')}</Txt> : null}
        {!DEMO_MODE ? (
          <View style={{ marginTop: 18, backgroundColor: theme.colors.soft, borderRadius: 14, padding: 14 }}>
            <Txt size={13} muted style={{ lineHeight: 22 }}>{t('entry.otpUnavailable')}</Txt>
            <Btn title={t('entry.emailInstead')} kind="ghost" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] })} style={{ marginTop: 10 }} />
          </View>
        ) : null}

        <View style={{ alignItems: 'center', marginTop: 22 }}>
          {left > 0
            ? <Txt muted size={14}>{t('entry.otpResendIn', { s: fmtNum(left) })}</Txt>
            : <Press onPress={() => setLeft(30)}><Txt bold size={14} style={{ color: colors.primary }}>{t('entry.otpResend')}</Txt></Press>}
        </View>

        <View style={{ flex: 1, minHeight: 30 }} />
        <Btn title={t('entry.otpVerify')} onPress={verify} loading={busy} style={{ minHeight: 56 }} />
        <Btn title={t('entry.changeNumber')} kind="ghost" onPress={() => navigation.goBack()} style={{ marginTop: 10 }} />
      </ScrollView>
    </Screen>
  );
}
