// screens/IkramOrderScreen.js : طلب خدمة إكرام من قائمة أسعار ثابتة: بنود وكميات وإجمالي يتجمع
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '../components/Alert';
import api, { errMsg } from '../services/api';
import { getMarket, DEFAULT_MARKET } from '../config/markets';
import { useI18n, latin } from '../i18n';
import { Screen, Txt, Field, Btn, Card, colors } from '../components/ui';
import LocationPicker from '../components/LocationPicker';
import { Chip } from './PostJobScreen';

const Step = ({ value, onMinus, onPlus }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <Btn title="−" kind="ghost" onPress={onMinus} style={{ paddingHorizontal: 14, paddingVertical: 4, marginVertical: 0 }} />
    <Txt bold size={16} style={{ minWidth: 26, textAlign: 'center' }}>{value}</Txt>
    <Btn title="+" kind="ghost" onPress={onPlus} style={{ paddingHorizontal: 14, paddingVertical: 4, marginVertical: 0 }} />
  </View>
);

export default function IkramOrderScreen({ navigation, route }) {
  const { service } = route.params; // خدمة إكرام مع بنودها وأسعارها وحقولها
  const { t, lang, fmtMoney, fmtNum, locField, locOption } = useI18n();
  const iname = (i) => latin(lang === 'en' && i.nameEn ? i.nameEn : i.name);
  const sname = lang === 'en' && service.name && service.name.en ? service.name.en : (service.name && service.name.ar);
  const market = getMarket(DEFAULT_MARKET);
  const [qty, setQty] = useState({});
  const [title, setTitle] = useState(sname || '');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [details, setDetails] = useState({});
  const [loc, setLoc] = useState(null);
  const [loading, setLoading] = useState(false);
  const setD = (k, v) => setDetails((d) => ({ ...d, [k]: v }));
  const bump = (item, delta) => setQty((q) => {
    const max = item.maxQty || 50;
    const n = Math.max(0, Math.min(max, (q[item.code] || 0) + delta));
    return { ...q, [item.code]: n };
  });
  const lines = (service.items || []).map((i) => ({ ...i, q: qty[i.code] || 0 })).filter((i) => i.q > 0);
  const total = lines.reduce((a, i) => a + i.price * i.q, 0);

  const submit = async () => {
    if (!lines.length) return Alert.alert(t('common.error'), t('ik.o.errPick'));
    const missing = (service.fields || []).filter((f) => f.required && (details[f.key] === undefined || details[f.key] === ''));
    if (missing.length) return Alert.alert(t('common.error'), t('ik.o.errReq', { list: missing.map((f) => locField(f)).join(', ') }));
    const body = { service: service.id, title: title.trim() || (service.name && service.name.ar), description, details: {} };
    if (service.schedule && service.schedule.startsAt !== 'none') {
      if (service.schedule.startsAt === 'required' && !startsAt.trim()) return Alert.alert(t('common.error'), t('ik.o.errWhen'));
      if (startsAt.trim()) {
        const d = new Date(startsAt.trim().replace(' ', 'T'));
        if (isNaN(d.getTime())) return Alert.alert(t('common.error'), t('ik.o.errFmt'));
        body.startsAt = d.toISOString();
      }
    }
    (service.fields || []).forEach((f) => { const v = details[f.key]; if (v !== undefined && v !== '') body.details[f.key] = f.type === 'number' ? Number(v) : v; });
    if (loc) body.location = loc;
    body.items = lines.map((l) => ({ code: l.code, qty: l.q }));
    setLoading(true);
    try {
      const { data } = await api.post('/ikram/orders', body);
      navigation.replace('JobDetail', { id: data.job._id });
    } catch (e) { Alert.alert(t('ik.o.errCreate'), errMsg(e)); } finally { setLoading(false); }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 70 }}>
        <Card style={{ marginHorizontal: 0, backgroundColor: '#F1EEF8' }}>
          <Txt bold size={17} style={{ color: '#5B4B8A' }}>{sname}</Txt>
          <Txt size={13} style={{ marginTop: 4 }}>{t('ik.o.hint')}</Txt>
        </Card>

        <Txt bold size={16} style={{ marginTop: 14, marginBottom: 6 }}>{t('ik.o.items')}</Txt>
        {(service.items || []).map((item) => {
          const q = qty[item.code] || 0;
          return (
            <Card key={item.code} style={{ marginHorizontal: 0, paddingVertical: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingEnd: 8 }}>
                  <Txt bold size={14}>{iname(item)}</Txt>
                  <Txt muted size={12}>{fmtMoney(item.price, market.currency)} / {latin(item.unitLabel) || t('ik.o.unit')}{item.note ? ` · ${latin(item.note)}` : ''}</Txt>
                  {item.market ? <Txt size={11} style={{ color: '#5B4A8A' }}>{t('ik.o.market', { a: fmtNum(item.market.min), b: fmtMoney(item.market.max, market.currency) })}</Txt> : null}
                </View>
                <Step value={q} onMinus={() => bump(item, -1)} onPlus={() => bump(item, 1)} />
              </View>
              {q > 0 ? <Txt size={13} bold style={{ color: colors.primary, marginTop: 4 }}>{fmtNum(q)} × {fmtNum(item.price)} = {fmtMoney(q * item.price, market.currency)}</Txt> : null}
            </Card>
          );
        })}

        <Card style={{ marginHorizontal: 0, backgroundColor: '#E4F2F1', borderColor: colors.ok }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt bold size={15}>{t('ik.o.total')}</Txt>
            <Txt bold size={22} style={{ color: colors.ok }}>{fmtMoney(total, market.currency)}</Txt>
          </View>
          <Txt muted size={12} style={{ marginTop: 4 }}>{lines.length ? t('ik.o.selected', { n: fmtNum(lines.length) }) : t('ik.o.none')}</Txt>
        </Card>

        <Txt bold size={16} style={{ marginTop: 14, marginBottom: 6 }}>{t('ik.o.details')}</Txt>
        <Field label={t('ik.o.titleF')} value={title} onChangeText={setTitle} placeholder={t('ik.o.titlePh')} />
        {(service.fields || []).map((f) => (
          <View key={f.key} style={{ marginBottom: 12 }}>
            {f.type === 'select' || f.type === 'boolean' ? (
              <View>
                <Txt muted size={13} style={{ marginBottom: 6 }}>{locField(f)}{f.required ? ' *' : ''}</Txt>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {f.type === 'boolean'
                    ? <Chip label={details[f.key] ? t('ik.o.yes') : t('ik.o.no')} on={!!details[f.key]} onPress={() => setD(f.key, !details[f.key])} />
                    : f.options.map((o) => <Chip key={o.value} label={locOption(o)} on={details[f.key] === o.value} onPress={() => setD(f.key, o.value)} />)}
                </View>
              </View>
            ) : (
              <Field label={`${locField(f)}${f.required ? ' *' : ''}`} value={String(details[f.key] ?? '')} onChangeText={(v) => setD(f.key, v)} keyboardType={f.type === 'number' ? 'numeric' : 'default'} style={{ marginBottom: 0 }} />
            )}
          </View>
        ))}
        {service.schedule && service.schedule.startsAt !== 'none' ? <Field label={`${t('ik.o.when')} ${service.schedule.startsAt === 'required' ? '*' : t('common.optional')}`} value={startsAt} onChangeText={setStartsAt} placeholder="2026-12-20 18:00" /> : null}
        <Field label={t('ik.o.extra')} value={description} onChangeText={setDescription} multiline />
        <Txt muted size={12} style={{ marginBottom: 10 }}>{t('ik.o.privacy')}</Txt>
        <Txt muted size={13} style={{ marginBottom: 6 }}>{t('ik.o.where')}</Txt>
        <LocationPicker center={market.defaultCity} initial={loc} onPick={setLoc} />
        <Txt size={13} style={{ marginVertical: 8, color: loc ? colors.ok : colors.muted }}>{loc ? t('ik.o.locSet') : t('ik.o.locNone')}</Txt>
        <Btn title={t('ik.o.confirm', { total: fmtMoney(total, market.currency) })} kind="primary" onPress={submit} loading={loading} disabled={!lines.length} />
      </ScrollView>
    </Screen>
  );
}
