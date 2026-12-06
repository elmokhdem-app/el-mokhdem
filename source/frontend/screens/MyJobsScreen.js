// screens/MyJobsScreen.js : طلباتي حسب الحالة، للدورين
import React, { useState, useCallback } from 'react';
import { View, FlatList, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { useSession } from '../components/Session';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { useViewport } from '../components/layout';
import { Screen, Txt, Empty, Chip, Btn, SkeletonList } from '../components/ui';
import JobCard from '../components/JobCard';

const c = theme.colors;
const FILTERS = [null, 'open', 'assigned', 'completed', 'cancelled'];

export default function MyJobsScreen({ navigation }) {
  const { user } = useSession();
  const { t, fmtNum } = useI18n();
  const { wide, columns } = useViewport();
  const [status, setStatus] = useState(null);
  const [jobs, setJobs] = useState(null);
  const load = useCallback(async () => {
    try { const { data } = await api.get('/jobs/mine', { params: status ? { status } : {} }); setJobs(data); } catch (e) { setJobs((p) => p || []); }
  }, [status]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <Screen>
      {wide ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12 }}>
          {FILTERS.map((v) => <Chip key={String(v)} label={v ? t(`status.${v}`) : t('myjobs.all')} on={status === v} onPress={() => { setJobs(null); setStatus(v); }} />)}
        </View>
      ) : (
        <View style={{ height: 58 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12, alignItems: 'center' }}>
            {FILTERS.map((v) => <Chip key={String(v)} label={v ? t(`status.${v}`) : t('myjobs.all')} on={status === v} onPress={() => { setJobs(null); setStatus(v); }} />)}
          </ScrollView>
        </View>
      )}
      {!jobs ? <SkeletonList rows={4} /> : (
        <FlatList data={jobs} keyExtractor={(j) => j._id}
          key={`mj-${columns}`}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? { gap: 12, paddingHorizontal: 16 } : undefined}
          contentContainerStyle={jobs.length === 0 ? { flexGrow: 1, justifyContent: 'center' } : undefined}
          ListEmptyComponent={(
            <Empty
              title={user?.role === 'owner' ? t('myjobs.emptyOwner') : t('myjobs.emptyWorker')}
              text={user?.role === 'owner' ? t('myjobs.emptyOwnerHint') : t('myjobs.emptyWorkerHint')}
            >
              <Btn
                title={user?.role === 'owner' ? t('myjobs.emptyPost') : t('myjobs.emptyBrowse')}
                icon={user?.role === 'owner' ? 'plus' : 'search'}
                onPress={() => (user?.role === 'owner' ? navigation.navigate('PostJob', {}) : navigation.navigate('Search'))}
                style={{ minHeight: 52, minWidth: 240 }}
              />
            </Empty>
          )}
          renderItem={({ item }) => (
            <View style={{ flex: 1 }}>
              <JobCard job={item} onPress={() => navigation.navigate('JobDetail', { id: item._id })} style={{ flex: 1, marginHorizontal: columns > 1 ? 0 : 16 }}
                extra={item.pendingApplicants ? <Txt size={13} bold style={{ color: c.accent, marginTop: 6 }}>{t('myjobs.pending', { n: fmtNum(item.pendingApplicants) })}</Txt> : item.myApplicationStatus ? <View style={{ marginTop: 6, flexDirection: 'row' }}><Txt muted size={13}>{t('jd.myApp')}: {t(`status.${item.myApplicationStatus}`)}</Txt></View> : null} />
            </View>
          )} />
      )}
    </Screen>
  );
}
