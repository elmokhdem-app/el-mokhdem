// screens/JobDetailScreen.js : تفاصيل الطلب وإجراءات الدورة حسب الدور والحالة
import React, { useState, useCallback } from 'react';
import { View, ScrollView } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import JobMap from '../components/JobMap';
import { useCategories } from '../components/Categories';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';
import { CONTENT_MAX, useViewport } from '../components/layout';
import { Screen, Txt, Card, Btn, Badge, Field, Section, InfoRow, ActionBar, Skeleton, Icon, Press } from '../components/ui';
import RateSheet from '../components/RateSheet';

const c = theme.colors;

export default function JobDetailScreen({ route, navigation }) {
  const { id } = route.params;
  const { t, lang, loc, locField, locOption, fmtMoney, fmtDateTime, fmtNum } = useI18n();
  const { byId, nameOf } = useCategories();
  const { wide } = useViewport();
  const [job, setJob] = useState(null);
  const [applyMsg, setApplyMsg] = useState('');
  const [rateOpen, setRateOpen] = useState(false);
  const [rated, setRated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dReason, setDReason] = useState('');
  const [showDispute, setShowDispute] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { const { data } = await api.get(`/jobs/${id}`); setJob(data); setError(''); } catch (e) { setError(errMsg(e)); }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const act = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); if (okMsg) Alert.alert(t('jd.done'), okMsg); await load(); } catch (e) { Alert.alert(t('jd.errorTitle'), errMsg(e)); } finally { setBusy(false); }
  };

  if (error) return <Screen><Txt tone="danger" style={{ padding: 20 }}>{error}</Txt></Screen>;
  if (!job) return (
    <Screen><View style={{ padding: 16, gap: 12 }}>
      <Skeleton h={28} w="70%" /><Skeleton h={16} w="40%" /><Skeleton h={90} r={20} /><Skeleton h={160} r={20} />
    </View></Screen>
  );

  const isOwner = job.isOwner; const app = job.myApplication;
  const iAmAssigned = !isOwner && app?.status === 'accepted';
  const canRate = job.status === 'completed' && !job.iRated && !rated && (isOwner || iAmAssigned);
  const ikram = job.section === 'ikram';
  const cur = job.currency || 'EGP';
  // عمولة المنصة: نفس النسبة المعلنة في المحفظة (10%)، وتأتي من الخادم إن أرسلها
  const commission = job.commissionPercent != null ? job.commissionPercent : 10;
  const hoursN = Number(job.hours);
  const rateN = Number(job.salary);
  const hourly = !job.priceBasis || job.priceBasis === 'hour';
  const totalAmount = Number.isFinite(hoursN) && Number.isFinite(rateN) && hoursN > 1 && hourly ? rateN * hoursN : null;
  const netAmount = totalAmount != null ? Math.round(totalAmount * (1 - commission / 100)) : null;
  const basis = job.priceBasis ? t(`basis.${job.priceBasis}`) : '';
  const fields = (byId(job.category)?.fields || []).filter((f) => job.details && job.details[f.key] !== undefined);
  const showAction = (isOwner && ['open', 'assigned'].includes(job.status)) || (!isOwner);

  // على الشاشات العريضة: بطاقة السعر (أو بنود الإكرام) وبطاقة عن الطلب جانباً إلى جانب
  const priceBlock = (extra) => (
job.agreedPrice != null ? (
          <Section style={[{ backgroundColor: c.accentSoft }, extra]}>
            <Txt muted size={12}>{t('jd.agreed')}</Txt>
            <Txt style={{ fontSize: 28, color: c.brandDeep }} bold>{fmtMoney(job.agreedPrice, cur)}</Txt>
            <Txt size={13} muted>{t('jd.materialsLabour', { m: fmtMoney(job.agreedMaterials, cur), l: fmtMoney(job.agreedLabour, cur) })}</Txt>
            {!isOwner && job.commissionPercent != null ? <Txt size={13} muted style={{ marginTop: 4 }}>{t('jd.commission', { p: job.commissionPercent, amt: fmtMoney(job.commissionAmount, cur) })}</Txt> : null}
          </Section>
        ) : job.salary != null && !ikram ? (
          <Section style={extra}>
            <Txt muted size={12}>{t('jd.proposed')}</Txt>
            <Txt style={{ fontSize: 28, color: c.accent }} bold>{fmtMoney(job.salary, cur)} <Txt muted size={14}>{basis}</Txt></Txt>
            {totalAmount != null ? (
              <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: c.line, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Txt muted size={13}>{t('jd.totalFor', { n: fmtNum(job.hours) })}</Txt>
                  <Txt bold size={17}>{fmtMoney(totalAmount, cur)}</Txt>
                </View>
                {!isOwner ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Txt muted size={13}>{t('jd.afterCommission', { p: fmtNum(commission) })}</Txt>
                    <Txt bold size={15} style={{ color: c.accent }}>{fmtMoney(netAmount, cur)}</Txt>
                  </View>
                ) : null}
              </View>
            ) : null}
          </Section>
        ) : null
  );
  const itemsBlock = (extra) => (
ikram && job.items && job.items.length ? (
          <Section title={t('jd.items')} tone="ikram" style={extra}>
            {job.items.map((l) => (
              <View key={l.code} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 5 }}>
                <Txt size={14} style={{ flex: 1 }}>{l.nameAr} × {l.qty}{l.unitLabel ? ` (${l.unitLabel})` : ''}</Txt>
                <Txt size={14} bold>{fmtMoney(l.total, cur)}</Txt>
              </View>
            ))}
            <View style={{ height: 1, backgroundColor: '#DDD6EC', marginVertical: 8 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Txt bold>{t('jd.total')}</Txt>
              <Txt bold style={{ color: c.ikram, fontSize: 18 }}>{fmtMoney(job.itemsSubtotal, cur)}</Txt>
            </View>
            {job.invoiceNo ? <Txt muted size={12} style={{ marginTop: 4 }}>{t('jd.invoiceNo', { no: job.invoiceNo })}</Txt> : null}
          </Section>
        ) : null
  );
  const aboutBlock = (extra) => (
<Section title={t('jd.about')} style={extra}>
          <InfoRow icon="calendar" label={t('jd.when')} value={job.startsAt ? fmtDateTime(job.startsAt) : ''} />
          <InfoRow icon="clock" label={t('jd.duration')} value={job.hours ? t('jd.hoursN', { n: job.hours }) : ''} />
          <InfoRow icon="user" label={t('jd.worker')} value={isOwner ? job.assignedWorkerName : ''} />
          {fields.map((f) => {
            const v = job.details[f.key];
            const shown = f.type === 'boolean' ? (v ? t('jd.yes') : t('jd.no')) : f.type === 'select' ? (locOption(f.options.find((o) => o.value === v)) || v) : v;
            return <InfoRow key={f.key} icon="information-circle-outline" label={locField(f)} value={String(shown)} />;
          })}
          {ikram && !job.details ? <Txt muted size={12} style={{ marginTop: 6 }}>{t('jd.ikramHidden')}</Txt> : null}
        </Section>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 6, paddingBottom: 30, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' }}>
        {/* العنوان */}
        <View style={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Badge status={job.status} />
            <View style={{ backgroundColor: ikram ? c.ikramSoft : c.accentSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Txt size={12} bold style={{ color: ikram ? c.ikram : c.accent }}>{nameOf(job.category, lang)}</Txt>
            </View>
          </View>
          <Txt variant="h1">{job.title}</Txt>
          {job.description ? <Txt muted style={{ marginTop: 8 }}>{job.description}</Txt> : null}
        </View>

        {wide ? (
          <View style={{ flexDirection: 'row', alignItems: 'stretch', paddingHorizontal: 0 }}>
            <View style={{ flex: 1, minWidth: 0 }}>{ikram ? itemsBlock({ flexGrow: 1 }) : priceBlock({ flexGrow: 1 })}</View>
            <View style={{ flex: 1, minWidth: 0 }}>{aboutBlock({ flexGrow: 1 })}</View>
          </View>
        ) : null}
        {wide ? null : priceBlock()}

        {wide ? null : itemsBlock()}

        {/* من هو صاحب الطلب: كل رقم هنا قادم من الخادم، وبلا تقييمات نقولها صراحة */}
        {!isOwner && job.ownerName ? (
          <Section title="صاحب الطلب">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Txt bold size={16}>{job.ownerName}</Txt>
              {job.ownerVerified ? (
                <View style={{ backgroundColor: theme.colors.accentSoft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Txt size={12} bold style={{ color: theme.colors.accent }}>موثّق</Txt>
                </View>
              ) : null}
            </View>
            <InfoRow icon="star" label="التقييم" value={job.ownerRatingCount ? `★ ${fmtNum(job.ownerRating)} من ${fmtNum(job.ownerRatingCount)} تقييم` : 'بلا تقييمات بعد'} />
            <InfoRow icon="check" label="طلبات مكتملة" value={job.ownerCompletedJobs ? fmtNum(job.ownerCompletedJobs) : 'لا طلبات مكتملة بعد'} />
            <InfoRow icon="map" label="المنطقة" value={job.ownerArea || ''} />
            <InfoRow icon="shield" label="التوثيق" value={job.ownerVerified ? 'هوية موثّقة' : 'لم يوثّق بعد'} />
          </Section>
        ) : null}

        {wide ? null : aboutBlock()}

        {job.location ? (
          <Section title={t('jd.where')}>
            <JobMap location={job.location} exact={isOwner || iAmAssigned} />
            <Txt muted size={12} style={{ marginTop: 8 }}>{isOwner || iAmAssigned ? t('jd.whereExact') : t('jd.whereApprox')}</Txt>
          </Section>
        ) : null}

        {/* مقدم الخدمة */}
        {!isOwner && job.status === 'open' && !app && job.credentialGaps && job.credentialGaps.length > 0 && (
          <Section title={t('jd.docsNeeded')} style={{ backgroundColor: c.warnSoft }}>
            {job.credentialGaps.map((m) => (
              <Txt key={m.type} size={14} style={{ marginBottom: 3 }}>• {m.label}{m.minYears ? ` (${t('jd.minYears', { n: m.minYears })})` : ''}: {t(`jd.gap.${m.state}`)}</Txt>
            ))}
            <Btn title={t('jd.uploadDocs')} kind="ghost" style={{ marginTop: 10 }} onPress={() => navigation.navigate('Documents')} />
          </Section>
        )}
        {!isOwner && job.status === 'open' && !app && (
          <Section>
            <Field label={t('jd.applyMsg')} value={applyMsg} onChangeText={setApplyMsg} multiline placeholder={t('jd.applyPh')} />
            {netAmount != null ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.accentSoft, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10 }}>
                <Icon name="wallet" size={18} color={c.accent} />
                <Txt size={13} bold style={{ color: c.brandDeep, flex: 1 }}>{t('jd.netNearApply', { amt: fmtMoney(netAmount, cur), p: fmtNum(commission) })}</Txt>
              </View>
            ) : null}
            <Btn title={t('jd.apply')} loading={busy} onPress={() => act(() => api.post(`/jobs/${id}/apply`, { message: applyMsg }), t('jd.applied'))} />
          </Section>
        )}
        {!isOwner && app && (
          <Section title={t('jd.myApp')}>
            <Badge status={app.status} />
            {ikram ? <Txt muted size={12} style={{ marginTop: 8 }}>{t('jd.ikramNoNeg')}</Txt> : null}
            <View style={{ gap: 8, marginTop: 12 }}>
              {job.status === 'open' && app.status === 'pending' && !ikram ? <Btn title={t('jd.negotiate')} kind="accent" onPress={() => navigation.navigate('Negotiation', { jobId: id, workerId: null, workerName: job.ownerName || t('jd.owner'), isOwner: false })} /> : null}
              <Btn title={t('jd.messageOwner')} kind="ghost" icon="chat" onPress={() => navigation.navigate('Chat', { jobId: id, otherId: job.ownerId, otherName: job.ownerName || t('jd.owner'), title: job.title })} />
            </View>
          </Section>
        )}

        {ikram && (isOwner || iAmAssigned) ? (
          <Section><Btn title={t('jd.invoice')} onPress={() => navigation.navigate('Invoice', { id })} /></Section>
        ) : null}

        {/* صاحب الطلب */}
        {isOwner && job.status === 'open' && (
          <Section>
            <View style={{ gap: 8 }}>
              <Btn title={t('jd.applicants', { n: job.pendingApplicants || 0 })} onPress={() => navigation.navigate('Applicants', { jobId: id, title: job.title, ikram })} />
              <Btn title={t('jd.cancel')} kind="danger" loading={busy} onPress={() => act(() => api.post(`/jobs/${id}/cancel`))} />
            </View>
          </Section>
        )}
        {isOwner && job.status === 'assigned' && (
          <Section>
            {job.workerDoneAt ? <Txt size={13} tone="accent" bold style={{ marginBottom: 8 }}>{t('jd.workerDoneOwner')}</Txt> : null}
            <View style={{ gap: 8 }}>
              {job.disputed ? <Txt size={13} tone="danger" bold>{t('jd.disputeOwner', { reason: job.disputeReason })}</Txt> : (
                <Btn title={t('jd.confirmDone')} kind="accent" loading={busy} onPress={() => act(() => api.post(`/jobs/${id}/complete`), t('jd.confirmedMsg'))} />)}
              <Btn title={t('jd.messageWorker')} kind="ghost" icon="chat" onPress={() => navigation.navigate('Chat', { jobId: id, otherId: job.assignedWorkerId, otherName: job.assignedWorkerName || t('jd.worker'), title: job.title })} />
              <Btn title={t('jd.cancel')} kind="danger" loading={busy} onPress={() => act(() => api.post(`/jobs/${id}/cancel`))} />
            </View>
          </Section>
        )}

        {job.status === 'assigned' && (isOwner || iAmAssigned) && !job.disputed && (
          <Section>
            <View style={{ gap: 8 }}>
              {iAmAssigned && !job.workerDoneAt ? <Btn title={t('jd.iFinished')} kind="accent" loading={busy} onPress={() => act(() => api.post(`/jobs/${id}/worker-done`), t('jd.finishedMsg'))} /> : null}
              {iAmAssigned && job.workerDoneAt ? <Txt size={13} tone="accent">{t('jd.waitingConfirm')}</Txt> : null}
              {showDispute ? (
                <View>
                  <Field label={t('jd.problemQ')} value={dReason} onChangeText={setDReason} multiline />
                  <Btn title={t('jd.sendAdmin')} kind="danger" loading={busy} onPress={() => act(() => api.post(`/jobs/${id}/dispute`, { reason: dReason }), t('jd.disputeSent'))} />
                </View>
              ) : <Btn title={t('jd.report')} kind="ghost" onPress={() => setShowDispute(true)} />}
            </View>
          </Section>
        )}
        {job.disputed && iAmAssigned ? <Section><Txt size={13} tone="danger" bold>{t('jd.disputeWorker')}</Txt></Section> : null}

        {canRate && (
          <Press onPress={() => setRateOpen(true)} scale={0.99}>
            <Card style={{ backgroundColor: c.accentSoft }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="star" size={22} color="#F2B01E" />
                </View>
                <View style={{ flex: 1 }}>
                  <Txt bold>{isOwner ? t('rate.cta') : t('rate.ctaOwner')}</Txt>
                  <Txt muted size={12} style={{ marginTop: 2 }}>{t('rate.ctaSub')}</Txt>
                </View>
                <Icon name="chevron" size={18} color={c.textMuted} />
              </View>
            </Card>
          </Press>
        )}
        {job.status === 'completed' && (job.iRated || rated) && <Section><View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center' }}><Icon name="check" size={20} color={c.accent} /><Txt muted>{t('jd.rated')}</Txt></View></Section>}
        <RateSheet
          open={rateOpen}
          onClose={() => setRateOpen(false)}
          ratee={job.ratee || (job.assignedWorkerName ? { name: job.assignedWorkerName } : null)}
          tradeName={job.category ? nameOf(job.category, lang) : ''}
          onSend={async ({ score, tags, comment }) => {
            await api.post(`/jobs/${id}/rate`, { score, tags, comment });
            setRated(true);
          }}
        />
      </ScrollView>
    </Screen>
  );
}
