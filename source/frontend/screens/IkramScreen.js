// screens/IkramScreen.js : مدخل إكرام المستقل. صاحب الطلب يطلب من قائمة أسعار ثابتة،
// ومقدمو الخدمة المعتمدون يرون الطلبات، وغير المعتمدين يسجلون وينتظرون اعتماد الإدارة.
import React, { useState, useCallback } from 'react';
import { View, ScrollView, ActivityIndicator } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useSession } from '../components/Session';
import { useI18n, latin } from '../i18n';
import { Screen, Txt, Card, Field, Btn, Section, Skeleton, colors } from '../components/ui';
import { useViewport } from '../components/layout';
import SearchScreen from './SearchScreen';

export default function IkramScreen(props) {
  const { navigation } = props;
  const { user, refresh } = useSession();
  const { t, lang, fmtMoney, fmtNum } = useI18n();
  const { wide } = useViewport();
  const [note, setNote] = useState('');
  const [catalog, setCatalog] = useState(null);
  const isOwner = user && user.role === 'owner';
  const approvedWorker = user && user.role === 'worker' && user.ikramProvider === 'approved';

  const loadCatalog = useCallback(async () => {
    if (!isOwner) return;
    try { const { data } = await api.get('/ikram/catalog'); setCatalog(data); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); }
  }, [isOwner]);
  useFocusEffect(useCallback(() => { loadCatalog(); }, [loadCatalog]));

  if (!user) return <Screen />;

  // مقدمو الخدمة غير المعتمدين: تسجيل وانتظار الاعتماد
  if (user.role === 'worker' && user.ikramProvider !== 'approved' && (!user.partnerStatus || user.partnerStatus === 'none')) {
    const send = async () => { try { await api.post('/ikram/register', { note }); await refresh(); } catch (e) { Alert.alert(t('ik.sendFail'), errMsg(e)); } };
    return (
      <Screen>
        <Card style={{ marginTop: 20 }}>
          <Txt variant="h2">{t('ik.regTitle')}</Txt>
          <Txt muted style={{ marginTop: 6 }}>{t('ik.regBody')}</Txt>
          {user.ikramProvider === 'pending'
            ? <View style={{ marginTop: 14 }}><Txt style={{ color: '#B26A00', fontWeight: '700' }}>{t('ik.pending')}</Txt></View>
            : <View style={{ marginTop: 14 }}>
                <Field label={t('ik.noteLabel')} value={note} onChangeText={setNote} multiline />
                <Btn title={t('ik.register')} onPress={send} />
              </View>}
        </Card>
      </Screen>
    );
  }

  // مقدم خدمة معتمد: قائمة طلبات إكرام المفتوحة
  if (approvedWorker) return <SearchScreen {...props} section="ikram" />;

  // شريك إكرام معتمد (مغسلة، بائع كفن، قاعة عزاء، خدمات دفن): كشوفه وحصته
  if (user.partnerStatus === 'approved') {
    return (
      <Screen>
        <Card style={{ marginTop: 20 }}>
          <Txt variant="h2">{t('ik.partnerTitle')}</Txt>
          <Txt muted style={{ marginTop: 6 }}>{t('ik.partnerBody')}</Txt>
          <Btn title={t('ik.partnerOrders')} kind="primary" onPress={() => navigation.navigate('PartnerOrders')} />
        </Card>
      </Screen>
    );
  }
  if (user.partnerStatus === 'pending') {
    return (
      <Screen>
        <Card style={{ marginTop: 20 }}>
          <Txt variant="h2">{t('ik.partnerPendTitle')}</Txt>
          <Txt style={{ color: '#B26A00', fontWeight: '700', marginTop: 8 }}>{t('ik.partnerPend')}</Txt>
        </Card>
      </Screen>
    );
  }

  // صاحب الطلب: قائمة الأسعار الثابتة لكل خدمة
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 40, ...(wide ? { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' } : null) }}>
        <Card style={{ marginHorizontal: 0, backgroundColor: colors.ikramSoft, ...(wide ? { flexBasis: '100%' } : null) }}>
          <Txt variant="h2" style={{ color: colors.primary }}>{t('ik.regTitle')}</Txt>
          <Txt size={13} style={{ marginTop: 4 }}>{t('ik.intro')}</Txt>
        </Card>
        {!catalog ? <View style={{ gap: 12, marginTop: 12 }}><Skeleton h={110} r={20} /><Skeleton h={110} r={20} /><Skeleton h={110} r={20} /></View> : null}
        {(catalog ? catalog.services : []).map((s) => {
          const prices = s.items.map((i) => i.price);
          const from = prices.length ? Math.min(...prices) : 0;
          return (
            <Card key={s.id} style={{ marginHorizontal: 0, ...(wide ? { flexBasis: '47%', flexGrow: 0 } : null) }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt bold size={16} style={{ flex: 1 }}>{lang === 'en' && s.name.en ? s.name.en : s.name.ar}</Txt>
                <Txt size={13} muted>{t('ik.itemsCount', { n: fmtNum(s.items.length) })}</Txt>
              </View>
              <Txt size={13} style={{ color: colors.primary, fontWeight: '700', marginTop: 4 }}>{t('ik.from', { p: fmtMoney(from, catalog.currency) })}</Txt>
              <Txt muted size={12} style={{ marginTop: 2 }}>{s.items.slice(0, 3).map((i) => latin(lang === 'en' && i.nameEn ? i.nameEn : i.name)).join(' · ')}{s.items.length > 3 ? ' ...' : ''}</Txt>
              <Btn title={t('ik.orderThis')} style={{ marginTop: 12 }} kind="primary" onPress={() => navigation.navigate('IkramOrder', { service: s })} />
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
