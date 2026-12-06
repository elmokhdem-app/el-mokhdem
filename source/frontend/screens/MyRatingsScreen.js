// screens/MyRatingsScreen.js : تقييماتي. متوسط لكل صنعة وآخر التقييمات.
// التقييم نهائي بعد كتابته ولا يُعدَّل: من يراه غير عادل يبلغ عنه ليتراجع عنه الأدمن.
import React, { useState, useCallback } from 'react';
import { View, ScrollView } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useSession } from '../components/Session';
import { useI18n, latin } from '../i18n';
import { Screen, Txt, Card, Btn, Field, Stars, TierBadge, Avatar, colors } from '../components/ui';

export default function MyRatingsScreen() {
  const { user } = useSession();
  const { t, fmtNum } = useI18n();
  const [data, setData] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try { const r = await api.get(`/users/${user._id}/ratings`); setData(r.data); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); }
  }, [user]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const sendFlag = async (id) => {
    if (!reason.trim()) return Alert.alert(t('note'), t('rt.needReason'));
    setBusy(true);
    try {
      await api.post(`/ratings/${id}/flag`, { reason });
      setOpenId(null); setReason(''); await load();
      Alert.alert(t('jd.done'), t('rt.flagSent'));
    } catch (e) { Alert.alert(t('ik.sendFail'), errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: 12 }}>
        <Card>
          <Txt variant="h2">{t('rt.title')}</Txt>
          <Txt muted size={13} style={{ marginTop: 4 }}>{t('rt.hint')}</Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
            <Stars value={Math.round((data && data.average) || 0)} size={18} />
            <Txt muted size={13}>{data && data.count ? t('rt.avg', { a: fmtNum(data.average), n: fmtNum(data.count) }) : t('rt.none')}</Txt>
          </View>
          {data && data.tier ? <View style={{ marginTop: 8 }}><TierBadge tier={data.tier} /></View> : null}
        </Card>

        {data && data.byCategory && data.byCategory.length ? (
          <Card>
            <Txt bold style={{ marginBottom: 8 }}>{t('rt.byTrade')}</Txt>
            {data.byCategory.map((c) => (
              <View key={c.category} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}>
                <Txt size={14}>{c.nameAr}</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Stars value={Math.round(c.average)} size={14} />
                  <Txt muted size={12}>{fmtNum(c.average)} ({fmtNum(c.count)})</Txt>
                </View>
              </View>
            ))}
          </Card>
        ) : null}

        {data && data.ratings && data.ratings.length ? data.ratings.map((r) => (
          <Card key={r._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Stars value={r.score} size={16} />
              {r.categoryName ? <Txt muted size={12}>{r.categoryName}</Txt> : null}
            </View>
            {r.comment ? <Txt style={{ marginTop: 6 }}>{r.comment}</Txt> : null}
            {r.flagged
              ? <Txt size={12} muted style={{ marginTop: 6 }}>{t('rt.flagged')}</Txt>
              : openId === r._id
                ? <View style={{ marginTop: 6 }}>
                    <Field value={reason} onChangeText={setReason} placeholder={t('rt.reasonPh')} />
                    <Btn title={t('rt.sendFlag')} loading={busy} onPress={() => sendFlag(r._id)} />
                  </View>
                : <Btn title={t('rt.flag')} kind="ghost" onPress={() => { setOpenId(r._id); setReason(''); }} />}
          </Card>
        )) : <Card><Txt muted style={{ textAlign: 'center' }}>{t('rt.empty')}</Txt></Card>}
      </ScrollView>
    </Screen>
  );
}
