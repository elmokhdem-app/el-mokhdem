// screens/PostJobScreen.js : نشر طلب. النموذج يُبنى من تعريف الفئة (بيانات) لا من كود لكل مهنة. كل النصوص من i18n.
import React, { useState, useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '../components/Alert';
import api, { errMsg } from '../services/api';
import { getMarket, DEFAULT_MARKET } from '../config/markets';
import { useCategories } from '../components/Categories';
import { Screen, Txt, Field, Btn, Card, Chip } from '../components/ui';
import CategoryTile from '../components/CategoryTile';
import WhenField from '../components/WhenField';
import PlacePicker from '../components/PlacePicker';
import { defaultWhen, toLocalValue } from '../components/when';
import { whenFromUrgency } from '../services/assistant';
import { AiBadge } from './AssistantScreen';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { CONTENT_MAX } from '../components/layout';
import { useViewport } from '../components/layout';
const c = theme.colors;

export { Chip };

export default function PostJobScreen({ navigation, route }) {
  const section = route.params?.section || 'services';
  const market = getMarket(DEFAULT_MARKET);
  const { categories, load } = useCategories();
  const { t, locField, locOption, fmtNum, fmtMoney } = useI18n();
  const { wide, width } = useViewport();
  // عدد أعمدة شبكة التصنيفات: تملأ العرض كله بلا صف ناقص ولا فراغ تحتها
  const gridCols = width >= 1024 ? 6 : width >= 768 ? 5 : 4;
  useEffect(() => { load(); }, [load]);
  const list = categories.filter((c) => (c.section || 'services') === section);
  const [catId, setCatId] = useState(null);
  const cat = list.find((c) => c.id === catId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hours, setHours] = useState('');
  const [salary, setSalary] = useState('');
  const [startsAt, setStartsAt] = useState(defaultWhen);
  const [details, setDetails] = useState({});
  const [loc, setLoc] = useState(null);
  const [loading, setLoading] = useState(false);
  const setD = (k, v) => setDetails((d) => ({ ...d, [k]: v }));
  const ikram = section === 'ikram';
  const prefill = route.params?.prefill;
  const [aiMade, setAiMade] = useState(false);
  const prefilled = React.useRef(false);
  useEffect(() => {
    if (!prefill || prefilled.current || !categories.length) return;
    prefilled.current = true;
    if (prefill.category) setCatId(prefill.category);
    if (prefill.title) setTitle(prefill.title);
    if (prefill.description) setDescription(prefill.description);
    if (prefill.urgency) setStartsAt(whenFromUrgency(prefill.urgency, toLocalValue));
    if (prefill.ai) setAiMade(true);
  }, [prefill, categories]);

  const submit = async () => {
    if (!cat) return Alert.alert(t('common.error'), t('post.needCategory'));
    if (!title.trim()) return Alert.alert(t('common.error'), t('post.needTitle'));
    const isNum = (v) => /^\d+(\.\d+)?$/.test(String(v).trim());
    if (cat.schedule.hours === 'required' && !String(hours).trim()) return Alert.alert(t('common.error'), t('post.needHours'));
    if (String(hours).trim() && !isNum(hours)) return Alert.alert(t('common.error'), t('post.badHours'));
    if (!ikram && !String(salary).trim()) return Alert.alert(t('common.error'), t('post.needPrice'));
    if (String(salary).trim() && !isNum(salary)) return Alert.alert(t('common.error'), t('post.badPrice'));
    for (const f of cat.fields) {
      const v = details[f.key];
      if (f.type !== 'number') continue;
      if (f.required && (v === undefined || String(v).trim() === '')) return Alert.alert(t('common.error'), t('post.needField', { field: locField(f) }));
      if (v !== undefined && String(v).trim() !== '' && !isNum(v)) return Alert.alert(t('common.error'), t('post.badField', { field: locField(f) }));
    }
    const body = { category: cat.id, title: title.trim(), description, details: {} };
    if (cat.schedule.hours !== 'none' && hours) body.hours = Number(hours);
    if (cat.schedule.startsAt !== 'none' && startsAt) {
      const d = new Date(startsAt.trim().replace(' ', 'T'));
      if (isNaN(d.getTime())) return Alert.alert(t('common.error'), t('post.badDate'));
      body.startsAt = d.toISOString();
    }
    if (salary) body.salary = Number(salary);
    if (loc) body.location = loc;
    cat.fields.forEach((f) => { const v = details[f.key]; if (v !== undefined && v !== '') body.details[f.key] = f.type === 'number' ? Number(v) : v; });
    setLoading(true);
    try {
      const { data } = await api.post('/jobs', body);
      navigation.replace('JobDetail', { id: data.job._id });
    } catch (e) { Alert.alert(t('post.failed'), errMsg(e)); } finally { setLoading(false); }
  };

  const basis = cat ? t(`basis.${cat.priceBasis}`) : '';
  // الرقم الافتراضي يأتي من نطاق السوق الخاص بالفئة، لا من رقم ثابت يخالف النص فوقه
  const hintMin = Number(cat?.priceHint?.min);
  const hintMax = Number(cat?.priceHint?.max);
  const defaultPrice = Number.isFinite(hintMin) && Number.isFinite(hintMax) ? Math.round(((hintMin + hintMax) / 2) / 10) * 10 : 150;
  const liveTotal = salary && Number(salary) > 0 && hours && Number(hours) > 1 && (!cat || !cat.priceBasis || cat.priceBasis === 'hour') ? Number(salary) * Number(hours) : null;
  const range = cat?.priceHint
    ? t('post.basisRange', { min: fmtNum(cat.priceHint.min ?? '؟'), max: fmtNum(cat.priceHint.max ?? '؟'), currency: 'ج.م' })
    : '';

  return (
    <Screen>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 30, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
          <Txt variant="display">{ikram ? t('post.titleIkram') : t('post.title')}</Txt>
          <Txt muted size={15} style={{ marginTop: 4, marginBottom: aiMade ? 8 : 18 }}>{t('post.subtitle')}</Txt>
          {aiMade ? <View style={{ marginBottom: 14, gap: 6 }}><AiBadge /><Txt muted size={13}>{t('ai.postHint')}</Txt></View> : null}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingTop: 4 }}>
          {list.map((c) => (
            <View key={c.id} style={{ width: `${100 / gridCols}%`, alignItems: 'center', paddingVertical: 6 }}>
              <CategoryTile category={c} on={catId === c.id} onPress={() => { setCatId(c.id); setDetails({}); }} size={64} />
            </View>
          ))}
        </View>

        {cat && (
          <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
            <Card flat style={{ marginHorizontal: 0, marginBottom: 18 }}>
              <Txt size={13} muted>{t('post.basisNote', { basis, range })}</Txt>
              {cat.credentialsRequired ? <Txt size={12} muted style={{ marginTop: 6 }}>{t('post.credentialsNote')}</Txt> : null}
            </Card>

            <Field label={t('post.titleLabel')} value={title} onChangeText={setTitle} placeholder={ikram ? t('post.titlePlaceholderIkram') : t('post.titlePlaceholder')} />

            {cat.fields.map((f) => (
              <View key={f.key} style={{ marginBottom: 14 }}>
                {f.type === 'select' || f.type === 'boolean' ? (
                  <View>
                    <Txt muted size={14} style={{ marginBottom: 8, fontWeight: '600' }}>{locField(f)}{f.required ? ` ${t('common.required')}` : ''}</Txt>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {f.type === 'boolean'
                        ? <Chip label={details[f.key] ? t('common.yes') : t('common.no')} on={!!details[f.key]} onPress={() => setD(f.key, !details[f.key])} />
                        : f.options.map((o) => <Chip key={o.value} label={locOption(o)} on={details[f.key] === o.value} onPress={() => setD(f.key, o.value)} />)}
                    </View>
                  </View>
                ) : (
                  <Field label={`${locField(f)}${f.required ? ` ${t('common.required')}` : ''}`} value={String(details[f.key] ?? '')} onChangeText={(v) => setD(f.key, v)} keyboardType={f.type === 'number' ? 'numeric' : 'default'} style={{ marginBottom: 0 }} />
                )}
              </View>
            ))}

            {cat.schedule.startsAt !== 'none' && (
              <WhenField label={cat.schedule.startsAt === 'required' ? t('post.when') : t('post.whenOptional')} value={startsAt} onChange={setStartsAt} />
            )}
            {cat.schedule.hours !== 'none' && (
              <Field label={`${t('post.hoursLabel')}${cat.schedule.hours === 'required' ? ` ${t('common.required')}` : ` ${t('common.optional')}`}`} value={hours} onChangeText={setHours} keyboardType="numeric" placeholder={t('post.hoursPh')} />
            )}
            <Field
              label={t('post.priceLabel', { basis, currency: 'ج.م' })}
              value={salary}
              onChangeText={setSalary}
              keyboardType="numeric"
              placeholder={t('post.pricePh', { v: fmtNum(defaultPrice) })}
            />
            {liveTotal != null ? (
              <View style={{ marginTop: -6, marginBottom: 14, backgroundColor: c.accentSoft, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}>
                <Txt size={13} bold style={{ color: c.brandDeep }}>{t('post.totalEstimate', { amt: fmtMoney(liveTotal, market.currency), n: fmtNum(hours) })}</Txt>
              </View>
            ) : null}
            {cat?.priceHint ? (() => {
              const h = cat.priceHint; const v = Number(salary);
              const p = { min: fmtNum(h.min ?? '؟'), max: fmtNum(h.max ?? '؟'), currency: 'ج.م' };
              const low = salary && h.min != null && v < h.min * 0.5;
              const high = salary && h.max != null && v > h.max * 2;
              return (
                <View style={{ marginTop: -6, marginBottom: 10 }}>
                  <Txt size={12} muted>{t('post.marketHint', p)}</Txt>
                  {low || high ? <Txt size={13} bold style={{ color: '#B45309', marginTop: 4 }}>{t(low ? 'post.priceLow' : 'post.priceHigh', p)}</Txt> : null}
                </View>
              );
            })() : null}

            <PlacePicker label={t('post.place')} value={loc} onChange={setLoc} center={market.defaultCity} />

            <Field label={t('post.details')} value={description} onChangeText={setDescription} multiline placeholder={t('post.detailsPlaceholder')} />
            {ikram ? <Txt muted size={12}>{t('post.ikramPrivacy')}</Txt> : null}
            <View style={{ height: 14 }} />
            <Card flat style={{ marginHorizontal: 0, marginBottom: 16 }}>
              <Txt size={12.5} muted>{t('post.payNote', { p: fmtNum(10) })}</Txt>
              {liveTotal != null ? <Txt size={13} bold style={{ marginTop: 8 }}>{t('post.totalEstimate', { amt: fmtMoney(liveTotal, market.currency), n: fmtNum(hours) })}</Txt> : null}
            </Card>
            <Btn title={t('post.submit')} onPress={submit} loading={loading} style={{ minHeight: 56 }} />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
