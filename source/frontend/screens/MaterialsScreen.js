// screens/MaterialsScreen.js : مواد المحلات للعميل. يرى المادة وسعرها واسم المحل، يطلب كمية،
// والطلب يذهب للمحل ليؤكده ويوصّله. السعر والنسبة يُحسبان في السيرفر.
import React, { useState, useCallback } from 'react';
import { View, ScrollView } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useI18n, latin } from '../i18n';
import { Screen, Txt, Card, Btn, Section, Skeleton, colors } from '../components/ui';

const ST = { requested: '#B26A00', confirmed: colors.accent, delivered: '#2E8B57', cancelled: '#8A8F93' };

export default function MaterialsScreen() {
  const { t, fmtMoney, fmtNum } = useI18n();
  const [items, setItems] = useState([]);
  const [orders, setOrders] = useState([]);
  const [qty, setQty] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [a, b] = await Promise.all([api.get('/materials'), api.get('/material-orders')]);
      setItems(a.data); setOrders(b.data);
    } catch (e) { Alert.alert(t('common.error'), errMsg(e)); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const order = async (m) => {
    setBusy(true);
    try {
      await api.post('/material-orders', { materialId: m._id, qty: qty[m._id] || 1 });
      setQty((q) => ({ ...q, [m._id]: 1 }));
      await load();
      Alert.alert(t('jd.done'), t('mat.sent'));
    } catch (e) { Alert.alert(t('mat.orderFail'), errMsg(e)); } finally { setBusy(false); }
  };
  const cancel = async (o) => {
    try { await api.put(`/material-orders/${o._id}/status`, { status: 'cancelled' }); await load(); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: 12 }}>
        <Card>
          <Txt variant="h2">{t('mat.title')}</Txt>
          <Txt muted size={13} style={{ marginTop: 4 }}>{t('mat.intro')}</Txt>
        </Card>
        {items.length ? items.map((m) => (
          <Card key={m._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt bold size={16} style={{ flex: 1 }}>{latin(m.nameAr)}</Txt>
              <Txt bold size={16} style={{ color: colors.primary }}>{fmtMoney(m.price)}</Txt>
            </View>
            <Txt muted size={12}>{m.shopName}{m.unitLabel ? ` · ${latin(m.unitLabel)}` : ''}</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 }}>
              <Btn title="−" kind="ghost" onPress={() => setQty((q) => ({ ...q, [m._id]: Math.max(1, (q[m._id] || 1) - 1) }))} style={{ width: 54 }} />
              <Txt bold size={16}>{fmtNum(qty[m._id] || 1)}</Txt>
              <Btn title="+" kind="ghost" onPress={() => setQty((q) => ({ ...q, [m._id]: Math.min(99, (q[m._id] || 1) + 1) }))} style={{ width: 54 }} />
              <Txt muted size={12}>{t('mat.total', { v: fmtMoney(Math.round(m.price * (qty[m._id] || 1) * 100) / 100) })}</Txt>
            </View>
            <Btn title={t('mat.order')} kind="ok" loading={busy} onPress={() => order(m)} />
          </Card>
        )) : <Card><Txt muted style={{ textAlign: 'center' }}>{t('mat.none')}</Txt></Card>}

        <Txt variant="h2" style={{ marginHorizontal: 20, marginTop: 14 }}>{t('mat.mine')}</Txt>
        {orders.length ? orders.map((o) => (
          <Card key={o._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt bold>{latin(o.nameAr)} × {fmtNum(o.qty)}</Txt>
              <Txt bold style={{ color: colors.primary }}>{fmtMoney(o.total)}</Txt>
            </View>
            <Txt muted size={12}>{o.shopName} · {o.orderNo}</Txt>
            <Txt size={12} style={{ color: ST[o.status], marginTop: 4 }} bold>{t(`mat.st.${o.status}`)}</Txt>
            {o.status === 'requested' ? <Btn title={t('mat.cancel')} kind="ghost" onPress={() => cancel(o)} /> : null}
          </Card>
        )) : <Card><Txt muted style={{ textAlign: 'center' }}>{t('mat.noOrders')}</Txt></Card>}
      </ScrollView>
    </Screen>
  );
}
