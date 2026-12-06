// screens/ApplicantsScreen.js : المتقدمون وقبول واحدة (صاحب الوظيفة)
import React, { useState, useCallback } from 'react';
import { View, FlatList } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useI18n } from '../i18n';
import { Screen, Txt, Card, Btn, Badge, Stars, Empty, TierBadge, Avatar, colors } from '../components/ui';

export default function ApplicantsScreen({ route, navigation }) {
  const { jobId, title, ikram } = route.params;
  const { t, fmtNum } = useI18n();
  const [apps, setApps] = useState([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const { data } = await api.get(`/jobs/${jobId}/applications`); setApps(data); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); }
  }, [jobId]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const accept = async (workerId) => {
    setBusy(true);
    try {
      // إكرام: إسناد مباشر بلا تفاوض. الخدمات الأخرى: قبول العرض المتفق عليه.
      if (ikram) await api.post(`/ikram/orders/${jobId}/assign`, { workerId });
      else await api.post(`/jobs/${jobId}/accept/${workerId}`);
      navigation.goBack();
    } catch (e) { Alert.alert(ikram ? t('app.assignFail') : t('app.acceptFail'), errMsg(e)); setBusy(false); }
  };

  return (
    <Screen>
      <FlatList data={apps} keyExtractor={(a) => a._id} contentContainerStyle={{ paddingVertical: 8 }}
        ListHeaderComponent={ikram ? <Card style={{ marginHorizontal: 12, backgroundColor: '#F3F0FA' }}><Txt size={13}>{t('app.ikramNote')}</Txt></Card> : null}
        ListEmptyComponent={<Empty text={t('app.none')} />}
        renderItem={({ item }) => (
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Avatar name={item.workerName} photo={item.photo} size={40} />
                <View style={{ flex: 1 }}>
                  <Txt bold size={16}>{item.workerName}</Txt>
                  <TierBadge tier={item.tier} />
                </View>
              </View>
              <Badge status={item.status} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Stars value={Math.round(item.ratingAvg || 0)} size={16} />
              <Txt muted size={12}>{item.ratingCount ? `${fmtNum(item.ratingAvg)} (${fmtNum(item.ratingCount)})` : t('app.noRatings')}</Txt>
            </View>
            <View style={{ marginTop: 4 }}>
              <Txt size={12} bold style={{ color: item.distanceTier === 0 ? '#2E8B57' : item.distanceTier === 1 ? colors.accent : '#8A8F93' }}>{t(`app.near${item.distanceTier === 0 ? 0 : item.distanceTier === 1 ? 1 : 2}`)}</Txt>
              <Txt muted size={12}>{item.craftAvg != null ? t('app.craft', { a: fmtNum(item.craftAvg), n: fmtNum(item.craftCount) }) : t('app.noCraft')}</Txt>
            </View>
            {item.message ? <Txt style={{ marginTop: 8 }}>{item.message}</Txt> : null}
            {item.status === 'pending' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                {ikram
                  ? <Btn title={t('app.assign')} kind="ok" loading={busy} onPress={() => accept(item.workerId)} style={{ flex: 1 }} />
                  : <Btn title={t('jd.negotiate')} kind="ok" onPress={() => navigation.navigate('Negotiation', { jobId, workerId: item.workerId, workerName: item.workerName, isOwner: true })} style={{ flex: 1 }} />}
                <Btn title={t('app.message')} kind="ghost" onPress={() => navigation.navigate('Chat', { jobId, otherId: item.workerId, otherName: item.workerName, title })} style={{ flex: 1 }} />
              </View>
            )}
          </Card>
        )} />
    </Screen>
  );
}
