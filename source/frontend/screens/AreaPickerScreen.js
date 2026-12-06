// screens/AreaPickerScreen.js : اختيار المحافظة ثم المنطقة
import React, { useState, useEffect, useCallback } from 'react';
import { View, ScrollView } from 'react-native';
import { Alert } from '../components/Alert';
import api, { errMsg } from '../services/api';
import { useSession } from '../components/Session';
import { useI18n } from '../i18n';
import { Screen, Txt, Section, Btn, Chip } from '../components/ui';

export default function AreaPickerScreen({ navigation, route }) {
  const { refresh } = useSession();
  const { t } = useI18n();
  const [groups, setGroups] = useState([]);
  const [gov, setGov] = useState((route.params && route.params.govId) || null);
  const [area, setArea] = useState((route.params && route.params.areaId) || null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get('/areas').then((r) => setGroups(r.data)).catch((e) => Alert.alert(t('common.error'), errMsg(e))); }, []); // eslint-disable-line

  const save = useCallback(async () => {
    if (!area) return Alert.alert(t('note'), t('area.pickFirst'));
    setBusy(true);
    try { await api.put('/profile', { areaId: area }); await refresh(); navigation.goBack(); }
    catch (e) { Alert.alert(t('area.saveFail'), errMsg(e)); } finally { setBusy(false); }
  }, [area, navigation, refresh, t]);

  const g = groups.find((x) => x.govId === gov);
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: 8, paddingBottom: 40 }}>
        <Section title={t('area.title')}>
          <Txt muted size={13}>{t('area.hint')}</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {groups.map((x) => <Chip key={x.govId} label={x.govNameAr} on={gov === x.govId} onPress={() => { setGov(x.govId); setArea(null); }} />)}
          </View>
        </Section>
        {g ? (
          <Section title={g.govNameAr}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {g.areas.map((a) => <Chip key={a.id} label={a.nameAr} on={area === a.id} onPress={() => setArea(a.id)} />)}
            </View>
            <View style={{ marginTop: 14 }}><Btn title={t('area.save')} loading={busy} onPress={save} /></View>
          </Section>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
