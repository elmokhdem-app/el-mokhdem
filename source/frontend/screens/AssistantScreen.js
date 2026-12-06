// screens/AssistantScreen.js : مساعد الطلب الذكي. نص أو صوت بالمصري ثم مراجعة وتعديل ثم المتابعة لنموذج الطلب
import React, { useState, useRef, useEffect } from 'react';
import { View, ScrollView, Platform } from 'react-native';
import { useCategories } from '../components/Categories';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { analyze } from '../services/assistant';
import { getRecognition, createDictation } from '../services/dictation';
import { Screen, Txt, Field, Btn, Chip, Section, Icon, Press, Skeleton } from '../components/ui';

const c = theme.colors;
export const AiBadge = ({ style }) => {
  const { t } = useI18n();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: c.accentSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }, style]}>
      <Icon name="sparkles-outline" size={13} color={c.brandDeep} />
      <Txt size={12} bold style={{ color: c.brandDeep }}>{t('ai.badge')}</Txt>
    </View>
  );
};

const SR = Platform.OS === 'web' ? getRecognition() : null;

export default function AssistantScreen({ navigation }) {
  const { t, lang, loc, fmtNum, fmtMoney } = useI18n();
  const { categories, load } = useCategories();
  useEffect(() => { load(); }, [load]);
  const services = categories.filter((x) => (x.section || 'services') === 'services' && x.enabled !== false);
  const [text, setText] = useState('');
  const [state, setState] = useState('input'); // input | loading | result
  const [res, setRes] = useState(null);
  const [msg, setMsg] = useState('');
  const [answer, setAnswer] = useState('');
  const [listening, setListening] = useState(false);
  const textRef = useRef('');
  const dict = useRef(null);
  useEffect(() => { textRef.current = text; }, [text]);
  useEffect(() => () => { if (dict.current) dict.current.stop(); }, []);

  // الميكروفون: يستمر عبر السكتات (سفاري يوقف عند أول سكتة) ويجمع النص، والمستخدم يوقف بنفسه
  const toggleMic = () => {
    if (!SR) { setMsg(t('ai.noMic')); return; }
    if (listening && dict.current) { dict.current.stop(); setListening(false); return; }
    setMsg('');
    dict.current = createDictation({
      Recognition: SR,
      lang,
      baseText: () => textRef.current,
      onText: (v) => setText(v),
      onState: (st) => setListening(st === 'listening'),
      onError: (code) => {
        setListening(false);
        if (code === 'denied') setMsg(t('ai.micDenied'));
        else if (code === 'unsupported') setMsg(t('ai.noMic'));
        else setMsg(t('ai.micFailed'));
      },
    });
    dict.current.start();
  };

  const run = async (ans) => {
    setMsg(''); setState('loading');
    try {
      const out = await analyze(text, services, ans);
      setRes(out); setAnswer('');
      if (!out.category) setMsg(t('ai.noMatch'));
      setState('result');
    } catch (e) {
      setState('input');
      setMsg(e.code === 'too_short' ? t('ai.tooShort') : e.code === 'busy' ? t('ai.busy') : t('ai.failed'));
    }
  };

  const cat = res && services.find((x) => x.id === res.category);
  const basis = cat ? t(`basis.${cat.priceBasis}`) : '';
  const go = () => navigation.replace('PostJob', { section: 'services', prefill: { category: res && res.category, title: res && res.title, description: text.trim(), urgency: res && res.urgency, ai: true } });
  const manual = () => navigation.replace('PostJob', { section: 'services', prefill: { description: text.trim() } });
  const upd = (k, v) => setRes((r) => ({ ...r, [k]: v }));

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
          <AiBadge style={{ marginBottom: 10 }} />
          <Txt variant="display">{t('ai.prompt')}</Txt>
        </View>

        {state !== 'result' ? (
          <View style={{ paddingHorizontal: 20, paddingTop: 14 }}>
            <Field value={text} onChangeText={setText} multiline placeholder={t('ai.ph')} style={{ minHeight: 120 }} editable={state === 'input'} />
            {SR ? (
              <View style={{ gap: 8, marginBottom: 12 }}>
                <Press onPress={toggleMic} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', backgroundColor: listening ? c.danger : c.soft, borderRadius: 999, paddingHorizontal: 16, minHeight: 46 }}>
                  <Icon name={listening ? 'stop' : 'mic-outline'} size={20} color={listening ? '#fff' : c.text} />
                  <Txt bold size={14} style={{ color: listening ? '#fff' : c.text }}>{listening ? t('ai.stop') : t('ai.mic')}</Txt>
                </Press>
                {listening ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.danger }} />
                    <Txt muted size={12}>{t('ai.listeningHint')}</Txt>
                  </View>
                ) : null}
                {!listening && text.trim() ? <Txt muted size={12}>{t('ai.reviewHint')}</Txt> : null}
              </View>
            ) : <Txt muted size={12} style={{ marginBottom: 12 }}>{t('ai.noMic')}</Txt>}
            {msg ? <Txt tone="danger" size={14} style={{ marginBottom: 10 }}>{msg}</Txt> : null}
            {state === 'loading' ? (
              <View style={{ gap: 10 }}><Txt muted>{t('ai.analyzing')}</Txt><Skeleton h={18} w="80%" /><Skeleton h={18} w="60%" /></View>
            ) : (
              <View style={{ gap: 8 }}>
                <Btn title={t('ai.analyze')} icon="sparkles-outline" kind="accent" disabled={!text.trim()} onPress={() => run('')} />
                <Btn title={t('ai.manual')} kind="ghost" onPress={manual} />
              </View>
            )}
            <Txt muted size={12} style={{ marginTop: 14 }}>{t('ai.privacy')}</Txt>
          </View>
        ) : (
          <View>
            <Section title={t('ai.resultTitle')}>
              {msg ? <Txt tone="warn" size={14} style={{ marginBottom: 10 }}>{msg}</Txt> : null}
              <Txt muted size={13} style={{ marginBottom: 6 }}>{t('ai.service')}</Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
                {services.map((x) => <Chip key={x.id} label={loc(x.name)} on={res.category === x.id} onPress={() => upd('category', x.id)} />)}
              </ScrollView>
              <Field label={t('ai.reqTitle')} value={res.title} onChangeText={(v) => upd('title', v)} />
              <Txt muted size={13} style={{ marginBottom: 6 }}>{t('ai.urgency')}</Txt>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 6 }}>
                {['now', 'today', 'flexible'].map((u) => <Chip key={u} label={t(`ai.urg.${u}`)} on={res.urgency === u} onPress={() => upd('urgency', u)} />)}
              </View>
              {res.issue ? <Txt muted size={13} style={{ marginTop: 8 }}>{res.issue}</Txt> : null}
            </Section>

            {cat ? (
              <Section style={{ backgroundColor: c.accentSoft }}>
                <Txt size={14}>{cat.priceHint ? t('ai.price', { min: fmtNum(cat.priceHint.min), max: fmtMoney(cat.priceHint.max), basis }) : t('ai.noPrice')}</Txt>
              </Section>
            ) : null}

            {res.question ? (
              <Section title={t('ai.question')}>
                <Txt style={{ marginBottom: 8 }}>{res.question}</Txt>
                <Field value={answer} onChangeText={setAnswer} placeholder={t('ai.answerPh')} />
                <Btn title={t('ai.update')} kind="ghost" disabled={!answer.trim()} onPress={() => run(answer)} />
              </Section>
            ) : null}

            <View style={{ paddingHorizontal: 20, paddingTop: 8, gap: 8 }}>
              <Btn title={t('ai.continue')} disabled={!res.category} onPress={go} />
              <Btn title={t('ai.again')} kind="ghost" onPress={() => { setState('input'); setRes(null); setMsg(''); }} />
            </View>
            <Txt muted size={12} style={{ paddingHorizontal: 20, paddingTop: 12 }}>{t('ai.privacy')}</Txt>
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}
