// components/JobCard.js : بطاقة الطلب في القوائم. بلا حدود، بظل خفيف، والسعر هو الشيء اللافت.
import React from 'react';
import { View } from 'react-native';
import { Card, Txt, Badge } from './ui';
import { useCategories } from './Categories';
import { useI18n } from '../i18n';

export default function JobCard({ job, onPress, extra, style }) {
  const { nameOf } = useCategories();
  const { t, lang, fmtMoney, fmtNum } = useI18n();
  const meta = [
    job.category ? nameOf(job.category, lang) : '',
    job.hours ? `${fmtNum(job.hours)} ${t('common.hours')}` : '',
    job.distanceKm != null ? `${fmtNum(job.distanceKm)} ${t('common.km')}` : '',
  ].filter(Boolean).join(' · ');
  const amount = job.section === 'ikram' ? (job.itemsSubtotal != null ? job.itemsSubtotal : job.salary) : job.salary;
  const hN = Number(job.hours); const rN = Number(amount);
  const hourly = !job.priceBasis || job.priceBasis === 'hour';
  const totalAmount = Number.isFinite(hN) && Number.isFinite(rN) && hN > 1 && hourly && job.section !== 'ikram' ? rN * hN : null;
  const price = amount != null ? `${fmtMoney(totalAmount != null ? totalAmount : amount, job.currency)}${totalAmount == null && job.priceBasis ? ` ${t('basis.' + job.priceBasis)}` : ''}` : null;
  const sub = totalAmount != null ? `${fmtMoney(amount, job.currency)} ${t('basis.hour')} × ${fmtNum(job.hours)} ${t('common.hours')}` : null;
  return (
    <Card onPress={onPress} style={style}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Txt variant="h2" numberOfLines={1}>{job.title}</Txt>
          {meta ? <Txt muted size={13} style={{ marginTop: 4 }} numberOfLines={1}>{meta}</Txt> : null}
        </View>
        <Badge status={job.status} />
      </View>
      {price ? <Txt bold size={19} tone="accent" style={{ marginTop: 12 }}>{price}</Txt> : null}
      {sub ? <Txt muted size={12} style={{ marginTop: 2 }}>{sub}</Txt> : null}
      {extra}
    </Card>
  );
}
