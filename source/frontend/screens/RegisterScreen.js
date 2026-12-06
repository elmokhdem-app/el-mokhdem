// screens/RegisterScreen.js : تسجيل بالبريد (مسار قديم محفوظ). على نفس الثيم وباللغتين
import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView, ActivityIndicator } from 'react-native';
import { Alert } from '../components/Alert';
import api, { errMsg } from '../services/api';
import { useSession } from '../components/Session';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { Screen, Txt, Field, Btn, Chip, Press } from '../components/ui';

const c = theme.colors;
export default function RegisterScreen({ navigation }) {
  const { t } = useI18n();
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [showPw, setShowPw] = useState(false);
  const [role, setRole] = useState('worker'); const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState([]); const [govId, setGovId] = useState(null); const [areaId, setAreaId] = useState(null);
  // المحافظات تُجلب مع إعادة محاولة: الخادم قد يكون في وضع الإيقاظ، وسقوط الطلب بصمت يمنع التسجيل تماما
  const [areasState, setAreasState] = useState('loading');
  const { signIn } = useSession();
  const loadAreas = useCallback(async (tryNo = 0) => {
    setAreasState('loading');
    try {
      const r = await api.get('/areas');
      const list = Array.isArray(r.data) ? r.data : [];
      if (!list.length) throw new Error('empty');
      setGroups(list); setAreasState('ready');
    } catch (e) {
      if (tryNo < 2) { setTimeout(() => { loadAreas(tryNo + 1); }, 900 * (tryNo + 1)); return; }
      setGroups([]); setAreasState('error');
    }
  }, []);
  useEffect(() => { loadAreas(0); }, [loadAreas]);

  const handleRegister = async () => {
    const E = t('common.error');
    if (!name.trim()) return Alert.alert(E, t('reg.errName'));
    if (!email.includes('@')) return Alert.alert(E, t('reg.errEmail'));
    if (password.length < 8) return Alert.alert(E, t('reg.errPw'));
    // لا نلوم المستخدم على شيء لم يستطع فعله: القائمة لم تُحمّل أصلا
    if (role === 'worker' && areasState !== 'ready') return Alert.alert(E, t('reg.govUnavailable'));
    if (role === 'worker' && !areaId) return Alert.alert(E, t('reg.errArea'));
    setLoading(true);
    try {
      await api.post('/register', { name: name.trim(), email: email.trim(), password, role, ...(areaId ? { areaId } : {}) });
      const { data } = await api.post('/login', { email: email.trim(), password });
      await signIn(data.token);
      navigation.reset({ index: 0, routes: [{ name: 'MainApp' }] });
    } catch (error) { Alert.alert(t('reg.errTitle'), errMsg(error)); } finally { setLoading(false); }
  };

  const Choice = ({ value, title, sub }) => (
    <Press onPress={() => setRole(value)} style={{ flex: 1, borderWidth: 2, borderColor: role === value ? c.accent : c.line, backgroundColor: role === value ? c.accentSoft : '#fff', borderRadius: 16, padding: 14 }}>
      <Txt bold style={{ textAlign: 'center' }}>{title}</Txt>
      <Txt muted size={12} style={{ textAlign: 'center' }}>{sub}</Txt>
    </Press>
  );
  const g = groups.find((x) => x.govId === govId);
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 24, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <Txt muted style={{ marginBottom: 8 }}>{t('reg.iAm')}</Txt>
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
          <Choice value="worker" title={t('reg.worker')} sub={t('reg.workerSub')} />
          <Choice value="owner" title={t('reg.owner')} sub={t('reg.ownerSub')} />
        </View>
        <Field label={`${t('reg.name')} *`} value={name} onChangeText={setName} />
        <Field label={`${t('reg.email')} *`} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <Txt muted size={14} style={{ fontWeight: '600' }}>{`${t('reg.password')} *`}</Txt>
          <Press onPress={() => setShowPw((v) => !v)} scale={0.95}>
            <Txt size={12} bold style={{ color: theme.colors.brandDeep }}>{showPw ? t('reg.hide') : t('reg.show')}</Txt>
          </Press>
        </View>
        <Field value={password} onChangeText={setPassword} secureTextEntry={!showPw} placeholder={t('reg.pwPh')} hint={t('reg.pwHint')} />
        {areasState === 'loading' ? (
          <View style={{ marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.soft, borderRadius: 14, padding: 14 }}>
            <ActivityIndicator color={c.accent} />
            <Txt size={13} muted style={{ flex: 1 }}>{t('reg.govLoading')}</Txt>
          </View>
        ) : areasState === 'error' ? (
          <View style={{ marginBottom: 12, backgroundColor: c.dangerSoft || c.soft, borderRadius: 14, padding: 14 }}>
            <Txt size={13} style={{ lineHeight: 22 }}>{t('reg.govError')}</Txt>
            <Btn title={t('reg.retry')} kind="ghost" onPress={() => loadAreas(0)} style={{ marginTop: 10 }} />
          </View>
        ) : groups.length ? (
          <View style={{ marginBottom: 12 }}>
            <Txt bold style={{ marginBottom: 8 }}>{`${t('reg.gov')} *`}</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {groups.map((x) => <Chip key={x.govId} label={x.govNameAr} on={govId === x.govId} onPress={() => { setGovId(x.govId); setAreaId(null); }} />)}
            </View>
            {g ? (
              <View style={{ marginTop: 14 }}>
                <Txt bold style={{ marginBottom: 8 }}>{`${t('reg.area')} *`}</Txt>
                <Txt muted size={12} style={{ marginBottom: 8 }}>{t('reg.areaHint')}</Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {g.areas.map((a) => <Chip key={a.id} label={a.nameAr} on={areaId === a.id} onPress={() => setAreaId(a.id)} />)}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}
        <Btn title={t('reg.create')} onPress={handleRegister} loading={loading} />
      </ScrollView>
    </Screen>
  );
}
