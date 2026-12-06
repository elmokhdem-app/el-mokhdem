// screens/NegotiationScreen.js : التفاوض على السعر بين صاحب الطلب والمتقدم: مواد وأجر منفصلان
import React, { useState, useCallback } from 'react';
import { View, ScrollView } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useI18n } from '../i18n';
import { Screen, Txt, Card, Btn, Field, colors } from '../components/ui';

const ST = { open: colors.ok, accepted: colors.primary, declined: colors.danger, superseded: '#8A8F93' };

export default function NegotiationScreen({ route, navigation }) {
  const { jobId, workerId, workerName, isOwner } = route.params;
  const { t, fmtMoney, fmtNum } = useI18n();
  const [data, setData] = useState({ offers: [], commissionPercent: null });
  const [materials, setMaterials] = useState(''); const [labour, setLabour] = useState(''); const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const { data: d } = await api.get(`/jobs/${jobId}/offers`, { params: isOwner ? { workerId } : {} }); setData(d); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); }
  }, [jobId, workerId, isOwner]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const send = async () => {
    setBusy(true);
    try { await api.post(`/jobs/${jobId}/offers`, { workerId, materials: Number(materials || 0), labour: Number(labour || 0), note }); setMaterials(''); setLabour(''); setNote(''); await load(); }
    catch (e) { Alert.alert(t('neg.sendFail'), errMsg(e)); } finally { setBusy(false); }
  };
  const respond = async (id, action) => {
    setBusy(true);
    try { await api.post(`/jobs/${jobId}/offers/${id}/${action}`); if (action === 'accept') { Alert.alert(t('neg.agreedTitle'), t('neg.agreedMsg')); navigation.navigate('JobDetail', { id: jobId }); } else await load(); }
    catch (e) { Alert.alert(t('jd.errorTitle'), errMsg(e)); } finally { setBusy(false); }
  };
  const open = data.offers.filter((o) => o.status === 'open').slice(-1)[0];
  const total = Number(materials || 0) + Number(labour || 0);
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: 10, paddingBottom: 60 }}>
        <Card style={{ backgroundColor: colors.accent + '1A' }}>
          <Txt size={14}>{t('neg.intro', { name: workerName })}{data.commissionPercent != null ? t('neg.commission', { p: fmtNum(data.commissionPercent) }) : ''}</Txt>
        </Card>
        {!data.offers.length ? <Txt muted style={{ textAlign: 'center', padding: 20 }}>{t('neg.noOffers')}</Txt> : null}
        {data.offers.map((o) => {
          const col = ST[o.status];
          return (
            <Card key={o._id} style={{ borderColor: o.mine ? colors.primary : colors.border, marginRight: o.mine ? 14 : 40, marginLeft: o.mine ? 40 : 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt bold size={13}>{o.mine ? t('neg.mine') : (o.authorRole === 'owner' ? t('neg.ownerOffer') : t('neg.workerOffer', { name: o.workerName }))}</Txt>
                <Txt size={12} style={{ color: col, fontWeight: '700' }}>{t(`neg.st.${o.status}`)}</Txt>
              </View>
              <Txt size={14} style={{ marginTop: 4 }}>{t('neg.materials')}: {fmtMoney(o.materials)}   {t('neg.labour')}: {fmtMoney(o.labour)}</Txt>
              <Txt bold style={{ color: colors.primary }}>{t('neg.total')}: {fmtMoney(o.total)}</Txt>
              {o.note ? <Txt muted size={13}>{o.note}</Txt> : null}
              {o.status === 'open' && !o.mine && (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  <Btn title={t('neg.accept')} kind="ok" loading={busy} onPress={() => respond(o._id, 'accept')} style={{ flex: 1 }} />
                  <Btn title={t('neg.decline')} kind="ghost" onPress={() => respond(o._id, 'decline')} style={{ flex: 1 }} />
                </View>
              )}
            </Card>
          );
        })}
        <Card>
          <Txt bold style={{ marginBottom: 8 }}>{open && !open.mine ? t('neg.counter') : t('neg.new')}</Txt>
          <Field label={t('neg.fMaterials')} value={materials} onChangeText={setMaterials} keyboardType="numeric" placeholder="100" />
          <Field label={t('neg.fLabour')} value={labour} onChangeText={setLabour} keyboardType="numeric" placeholder="150" />
          <Field label={t('neg.fNote')} value={note} onChangeText={setNote} placeholder={t('neg.notePh')} />
          <Txt muted size={13} style={{ marginBottom: 6 }}>{t('neg.total')}: {fmtMoney(total)}</Txt>
          <Btn title={t('neg.send')} loading={busy} disabled={!(total > 0)} onPress={send} />
        </Card>
      </ScrollView>
    </Screen>
  );
}
