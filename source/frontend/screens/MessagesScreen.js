// screens/MessagesScreen.js : قائمة المحادثات (كل محادثة مرتبطة بطلب)
import React, { useState, useCallback } from 'react';
import { View, FlatList } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { Screen, Txt, Card, Empty, Avatar, SkeletonList } from '../components/ui';
import { useViewport } from '../components/layout';

const c = theme.colors;
export default function MessagesScreen({ navigation }) {
  const { t, fmtNum } = useI18n();
  const { columns } = useViewport();
  const [convs, setConvs] = useState(null);
  const load = useCallback(async () => {
    try { const { data } = await api.get('/conversations'); setConvs(data); } catch (e) { setConvs((p) => p || []); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  if (!convs) return <Screen><SkeletonList rows={5} /></Screen>;
  return (
    <Screen>
      <FlatList data={convs} keyExtractor={(x) => `${x.jobId}:${x.otherId}`} contentContainerStyle={{ paddingVertical: 8 }}
        key={`msgs-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? { gap: 12, paddingHorizontal: 16 } : undefined}
        ListEmptyComponent={<Empty icon="chat" text={t('msgs.empty')} />}
        renderItem={({ item }) => (
          <Card onPress={() => navigation.navigate('Chat', { jobId: item.jobId, otherId: item.otherId, otherName: item.otherName, title: item.jobTitle })} style={{ flex: 1, marginHorizontal: columns > 1 ? 0 : 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Avatar name={item.otherName} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Txt bold>{item.otherName}</Txt>
                  {item.unread > 0 && <View style={{ backgroundColor: c.accent, borderRadius: 11, minWidth: 22, height: 22, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' }}><Txt size={12} bold style={{ color: '#fff', lineHeight: 16 }}>{fmtNum(item.unread)}</Txt></View>}
                </View>
                <Txt muted size={12}>{t('msgs.about', { title: item.jobTitle })}</Txt>
                <Txt numberOfLines={1} size={14} style={{ marginTop: 2 }}>{item.last}</Txt>
              </View>
            </View>
          </Card>
        )} />
    </Screen>
  );
}
