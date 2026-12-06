// screens/PartnerOrdersScreen.js : كشوف الشريك — الطلبات التي فيها بنود له، وبنوده وحصته من كل كشف
import React, { useState, useCallback } from 'react';
import { View, FlatList, ActivityIndicator } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useI18n, latin } from '../i18n';
import { Screen, Skeleton, Txt, Card, Badge, Empty, colors } from '../components/ui';

export default function PartnerOrdersScreen({ navigation }) {
  const { t, fmtMoney, fmtNum, fmtDate } = useI18n();
  const [rows, setRows] = useState(null);
  const load = useCallback(async () => {
    try { const { data } = await api.get('/ikram/partner/orders'); setRows(data); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); setRows([]); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!rows) return <Screen><View style={{ padding: 16, gap: 12 }}><Skeleton h={100} r={20} /><Skeleton h={100} r={20} /></View></Screen>;
  return (
    <Screen>
      <FlatList data={rows} keyExtractor={(r) => r.jobId} contentContainerStyle={{ paddingVertical: 8 }}
        ListHeaderComponent={<Card style={{ marginHorizontal: 12, backgroundColor: '#F1EEF8' }}><Txt size={13}>{t('po.intro')}</Txt></Card>}
        ListEmptyComponent={<Empty text={t('po.empty')} />}
        renderItem={({ item }) => (
          <Card onPress={() => navigation.navigate('Invoice', { id: item.jobId })}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Txt bold size={15} style={{ flex: 1 }}>{item.title}</Txt>
              <Badge status={item.status} />
            </View>
            <Txt muted size={12}>{item.invoiceNo} · {fmtDate(item.createdAt)}</Txt>
            {item.items.map((l) => (
              <View key={l.code} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 3 }}>
                <Txt size={13} style={{ flex: 1 }}>{latin(l.nameAr)} × {fmtNum(l.qty)}</Txt>
                <Txt size={13}>{fmtMoney(l.total, item.currency)}</Txt>
              </View>
            ))}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
              <Txt size={13} bold>{t('po.share')}</Txt>
              <Txt size={14} bold style={{ color: colors.ok }}>{fmtMoney(item.share, item.currency)}</Txt>
            </View>
          </Card>
        )} />
    </Screen>
  );
}
