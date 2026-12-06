// screens/MyJobsScreen.js : طلباتي حسب الحالة، للدورين
import React, { useState, useCallback } from 'react';
import { View, FlatList, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { useSession } from '../components/Session';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { Screen, Txt, Empty, Chip, SkeletonList } from '../components/ui';
import JobCard from '../components/JobCard';

const c = theme.colors;
const FILTERS = [null, 'open', 'assigned', 'completed', 'cancelled'];

export default function MyJobsScreen({ navigation }) {
  const { user } = useSession();
  const { t, fmtNum } = useI18n();
  const [status, setStatus] = useState(null);
  const [jobs, setJobs] = useState(null);
  const load = useCallback(async () => {
    try { const { data } = await api.get('/jobs/mine', { params: status ? { status } : {} }); setJobs(data); } catch (e) { setJobs((p) => p || []); }
  }, [status]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen>
      <View style={{ height: 58 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12, alignItems: 'center' }}>
          {FILTERS.map((v) => <Chip key={String(v)} label={v ? t(`status.${v}`) : t('myjobs.all')} on={status === v} onPress={() => { setJobs(null); setStatus(v); }} />)}
        </ScrollView>
      </View>
      {!jobs ? <SkeletonList rows={4} /> : (
        <FlatList data={jobs} keyExtractor={(j) => j._id}
          ListEmptyComponent={<Empty text={user?.role === 'owner' ? t('myjobs.emptyOwner') : t('myjobs.emptyWorker')} />}
          renderItem={({ item }) => (
            <JobCard job={item} onPress={() => navigation.navigate('JobDetail', { id: item._id })}
              extra={item.pendingApplicants ? <Txt size={13} bold style={{ color: c.accent, marginTop: 6 }}>{t('myjobs.pending', { n: fmtNum(item.pendingApplicants) })}</Txt> : item.myApplicationStatus ? <View style={{ marginTop: 6, flexDirection: 'row' }}><Txt muted size={13}>{t('jd.myApp')}: {t(`status.${item.myApplicationStatus}`)}</Txt></View> : null} />
          )} />
      )}
    </Screen>
  );
}
