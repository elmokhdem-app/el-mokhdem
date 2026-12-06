// screens/DocumentsScreen.js : مستندات الاعتماد لمقدم الخدمة (تراجعها الإدارة)
import React, { useState, useCallback } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import pickImage from '../services/pickImage';
import { useCategories } from '../components/Categories';
import { useI18n } from '../i18n';
import { Screen, Txt, Card, Btn, Field, Section, Badge, colors } from '../components/ui';

const ST = { pending: colors.accent, approved: colors.ok, rejected: colors.danger };
export default function DocumentsScreen() {
  const { t, lang, fmtNum } = useI18n();
  const { types, load: loadCats } = useCategories();
  const [docs, setDocs] = useState([]); const [years, setYears] = useState({}); const [busy, setBusy] = useState(null);
  const load = useCallback(async () => { await loadCats(); try { setDocs((await api.get('/documents')).data); } catch (e) { /* فارغ */ } }, [loadCats]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const upload = async (type, camera = false) => {
    setBusy(type);
    // الاختيار قد يُلغى أو يفشل: في الحالتين يرجع الزر لحالته الطبيعية فورا
    let img = null;
    try { img = await pickImage({ camera }); } catch (e) { img = null; }
    if (!img) { setBusy(null); return; }
    try {
      await api.post('/documents', { type, years: years[type] ? Number(years[type]) : undefined, imageData: img });
      await load(); Alert.alert(t('jd.done'), t('docs.received'));
    } catch (e) { Alert.alert(t('docs.uploadFail'), errMsg(e)); } finally { setBusy(null); }
  };
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: 10, paddingBottom: 60, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
        <Section style={{ backgroundColor: colors.accent + '1A' }}><Txt size={14}>{t('docs.intro')}</Txt></Section>
        {Object.entries(types || {}).map(([type, def]) => {
          const mine = docs.find((d) => d.type === type); const st = mine && ST[mine.status];
          return (
            <Card key={type}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt bold style={{ flex: 1 }}>{lang === 'en' && def.en ? def.en : def.ar}</Txt>
                {st ? <Txt size={12} bold style={{ color: st }}>{t(`docs.st.${mine.status}`)}</Txt> : <Txt muted size={12}>{t('docs.notUploaded')}</Txt>}
              </View>
              {mine && mine.years != null ? <Txt muted size={13}>{t('docs.yearsN', { n: fmtNum(mine.years) })}</Txt> : null}
              {mine && mine.status === 'rejected' && mine.adminNote ? <Txt size={13} style={{ color: colors.danger }}>{t('docs.rejectedWhy', { note: mine.adminNote })}</Txt> : null}
              {(!mine || mine.status !== 'approved') && (
                <View style={{ marginTop: 6 }}>
                  {def.needsYears ? <Field label={t('docs.years')} value={years[type] || ''} onChangeText={(v) => setYears({ ...years, [type]: v })} keyboardType="numeric" placeholder="5" /> : null}
                  <Btn title={mine ? t('docs.uploadNew') : t('docs.upload')} loading={busy === type} onPress={() => upload(type)} />
                  <Btn title={t('docs.camera')} kind="ghost" icon="camera" loading={busy === type} onPress={() => upload(type, true)} style={{ marginTop: 8 }} />
                </View>
              )}
            </Card>
          );
        })}
      </ScrollView>
    </Screen>
  );
}
