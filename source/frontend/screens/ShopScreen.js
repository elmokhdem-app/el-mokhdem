// screens/ShopScreen.js : محل مواد. التسجيل وانتظار اعتماد الإدارة، ثم إدارة المواد والأسعار
// واستقبال طلبات العملاء وتأكيدها وتسليمها.
import React, { useState, useCallback } from 'react';
import { View, ScrollView } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useSession } from '../components/Session';
import { useI18n, latin } from '../i18n';
import { Screen, Txt, Card, Field, Btn, colors } from '../components/ui';

const ST = { requested: ['بانتظار تأكيدك', '#E8833A'], confirmed: ['أكدت الطلب', colors.accent], delivered: ['تم التسليم', '#2E8B57'], cancelled: ['ملغي', '#8A8F93'] };

export default function ShopScreen() {
  const { user, refresh } = useSession();
  const { fmtMoney, fmtNum } = useI18n();
  const [company, setCompany] = useState(''); const [note, setNote] = useState('');
  const [items, setItems] = useState([]); const [orders, setOrders] = useState([]);
  const [nameAr, setNameAr] = useState(''); const [unitLabel, setUnitLabel] = useState(''); const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false); const [st, setSt] = useState(null);
  const approved = user && user.shopStatus === 'approved';

  const load = useCallback(async () => {
    if (!approved) return;
    try {
      const [a, b, c] = await Promise.all([api.get('/shops/materials'), api.get('/material-orders'), api.get('/shops/statement')]);
      setItems(a.data); setOrders(b.data); setSt(c.data);
    } catch (e) { Alert.alert('خطأ', errMsg(e)); }
  }, [approved]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!user) return <Screen />;

  const register = async () => {
    setBusy(true);
    try { await api.post('/shops/register', { company, note }); await refresh(); Alert.alert('تم', 'وصل طلب المحل للإدارة'); }
    catch (e) { Alert.alert('تعذر الإرسال', errMsg(e)); } finally { setBusy(false); }
  };
  const add = async () => {
    setBusy(true);
    try {
      await api.post('/shops/materials', { nameAr, unitLabel, price: Number(price) });
      setNameAr(''); setUnitLabel(''); setPrice(''); await load();
    } catch (e) { Alert.alert('تعذر الإضافة', errMsg(e)); } finally { setBusy(false); }
  };
  const toggle = async (m) => { try { await api.put(`/shops/materials/${m._id}`, { enabled: !m.enabled }); await load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  const setStatus = async (o, status) => { try { await api.put(`/material-orders/${o._id}/status`, { status }); await load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };

  if (user.shopStatus !== 'approved') {
    return (
      <Screen>
        <Card style={{ marginTop: 20 }}>
          <Txt bold size={18}>محل مواد</Txt>
          <Txt muted style={{ marginTop: 6 }}>سجّل محلك، وبعد اعتماد الإدارة تعرض موادك بأسعارها، ويطلبها العملاء من التطبيق وتوصّلها أنت. المنصة تأخذ نسبتها من كل طلب.</Txt>
          {user.shopStatus === 'pending'
            ? <Txt style={{ color: '#E8833A', fontWeight: '700', marginTop: 12 }}>طلب محلك قيد مراجعة الإدارة</Txt>
            : <View style={{ marginTop: 12 }}>
                <Field label="اسم المحل" value={company} onChangeText={setCompany} />
                <Field label="نبذة عن المواد (أسمنت، رمل، حديد...)" value={note} onChangeText={setNote} multiline />
                <Btn title="سجّل المحل" loading={busy} onPress={register} />
              </View>}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: 12 }}>
        {st ? (
          <Card>
            <Txt bold size={16}>كشف حساب المحل</Txt>
            <Txt muted size={12} style={{ marginTop: 4 }}>
              {st.settlementMode === 'accrued' ? 'نسبة المنصة تُستحق عليك في كشف دوري' : st.settlementMode === 'wallet' ? 'نسبة المنصة تُخصم من رصيد المحل' : 'نسبة المنصة تُحصَّل بفاتورة'}
            </Txt>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
              <Txt size={13}>مبيعاتك: {fmtMoney(st.sales)}</Txt>
              <Txt size={13}>المستحق للمنصة ({fmtNum(st.commissionPercent)}%): {fmtMoney(st.due)}</Txt>
            </View>
            <Txt bold size={15} style={{ color: '#2E8B57', marginTop: 6 }}>حصتك: {fmtMoney(st.share)}</Txt>
            <Txt muted size={11} style={{ marginTop: 4 }}>عدد الطلبات {fmtNum(st.count)} · ملغاة {fmtNum(st.cancelled)}</Txt>
          </Card>
        ) : null}
        <Card>
          <Txt bold size={17}>مواد محلي</Txt>
          <Txt muted size={12} style={{ marginTop: 4 }}>أسعارك كما تكتبها. السعر الظاهر للعميل هو نفسه، ونسبة المنصة تُخصم من حصتك ولا تُضاف عليه.</Txt>
          <Field label="اسم المادة" value={nameAr} onChangeText={setNameAr} />
          <Field label="الوحدة (شيكارة 50 كجم، متر، قطعة)" value={unitLabel} onChangeText={setUnitLabel} />
          <Field label="السعر" value={price} onChangeText={setPrice} keyboardType="numeric" />
          <Btn title="أضف المادة" loading={busy} onPress={add} />
        </Card>
        {items.map((m) => (
          <Card key={m._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt bold>{latin(m.nameAr)}</Txt><Txt bold style={{ color: colors.primary }}>{fmtMoney(m.price)}</Txt>
            </View>
            <Txt muted size={12}>{m.unitLabel || '—'} · {m.enabled ? 'معروضة' : 'مخفية'}</Txt>
            <Btn title={m.enabled ? 'إخفاء' : 'إظهار'} kind="ghost" onPress={() => toggle(m)} />
          </Card>
        ))}
        <Card><Txt bold>طلبات العملاء</Txt></Card>
        {orders.length ? orders.map((o) => (
          <Card key={o._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt bold>{latin(o.nameAr)} × {fmtNum(o.qty)}</Txt><Txt bold style={{ color: colors.primary }}>{fmtMoney(o.total)}</Txt>
            </View>
            <Txt muted size={12}>{o.orderNo} · حصتك {fmtMoney(o.shopShare)}</Txt>
            <Txt size={12} style={{ color: (ST[o.status] || [])[1], fontWeight: '700', marginTop: 4 }}>{(ST[o.status] || [o.status])[0]}</Txt>
            {o.status === 'requested' ? <Btn title="تأكيد الطلب" kind="ok" onPress={() => setStatus(o, 'confirmed')} /> : null}
            {o.status === 'confirmed' ? <Btn title="تم التسليم" onPress={() => setStatus(o, 'delivered')} /> : null}
          </Card>
        )) : <Card><Txt muted style={{ textAlign: 'center' }}>لا طلبات بعد</Txt></Card>}
      </ScrollView>
    </Screen>
  );
}
