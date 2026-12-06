// screens/WalletScreen.js : محفظة مقدم الخدمة (مسبقة الدفع) وسجل الحركات
import React, { useState, useCallback } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import api from '../services/api';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { Screen, Txt, Card, Section, Skeleton, Empty } from '../components/ui';

const c = theme.colors;
export default function WalletScreen() {
  const { t, fmtMoney, fmtNum, fmtDate } = useI18n();
  const [w, setW] = useState(null);
  useFocusEffect(useCallback(() => { api.get('/wallet').then((r) => setW(r.data)).catch(() => {}); }, []));
  if (!w) return <Screen><View style={{ padding: 16, gap: 12 }}><Skeleton h={130} r={20} /><Skeleton h={90} r={20} /><Skeleton h={60} r={16} /></View></Screen>;
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: 40, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
        <Section style={{ backgroundColor: c.ink, padding: 22 }}>
          <Txt size={13} style={{ color: '#9AA5A8' }}>{t('wallet.balance')}</Txt>
          <Txt style={{ fontSize: 38, color: w.balance > 0 ? '#6FD3CD' : '#FF8A7D', marginVertical: 2 }} bold>{fmtMoney(w.balance)}</Txt>
          {w.blocked ? <Txt size={13} bold style={{ color: '#FF8A7D', marginTop: 6 }}>{t('wallet.blocked')}</Txt> : null}
          {w.firstJobsLeft > 0 ? <Txt size={13} style={{ color: '#6FD3CD', marginTop: 6 }}>{t('wallet.firstJobs', { n: fmtNum(w.firstJobsLeft), p: fmtNum(w.firstJobsPercent) })}</Txt> : null}
          <Txt size={12} style={{ color: '#9AA5A8', marginTop: 10 }}>{t('wallet.commissionNote', { p: fmtNum(w.commissionPercent) })}</Txt>
        </Section>
        <Section title={t('wallet.howTitle')} style={{ backgroundColor: c.accentSoft }}>
          <Txt size={14}>{t('wallet.how')}</Txt>
        </Section>
        <Txt variant="h2" style={{ marginHorizontal: 20, marginTop: 14, marginBottom: 4 }}>{t('wallet.history')}</Txt>
        {!w.transactions.length ? <Empty text={t('wallet.none')} /> : null}
        {w.transactions.map((x) => (
          <Card key={x._id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt bold>{t(`wallet.type.${x.type}`)}</Txt>
              <Txt bold style={{ color: x.amount > 0 ? c.accent : c.danger }}>{x.amount > 0 ? '+' : ''}{fmtMoney(x.amount)}</Txt>
            </View>
            {x.note ? <Txt muted size={13}>{x.note}</Txt> : null}
            <Txt muted size={12}>{t('wallet.after', { b: fmtMoney(x.balanceAfter) })} · {fmtDate(x.createdAt)}</Txt>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}
