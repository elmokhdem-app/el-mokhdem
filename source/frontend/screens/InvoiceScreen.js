// screens/InvoiceScreen.js : كشف حساب إكرام (فاتورة مفصّلة) — عرض وطباعة
import React, { useState, useCallback } from 'react';
import { ScrollView, View, ActivityIndicator, Platform } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useI18n, latin } from '../i18n';
import { Screen, Txt, Card, Btn, Badge, Skeleton, colors } from '../components/ui';

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// نسخة للطباعة على الويب: صفحة مستقلة بترويسة وجدول بنود وإجمالي
const printWeb = (inv) => {
  const rows = inv.items.map((l) => `<tr><td>${esc(l.nameAr)}${l.ownerType === 'partner' && l.partnerName ? `<div class="muted">شريك: ${esc(l.partnerName)}</div>` : ''}</td><td>${esc(l.unitLabel || '')}</td><td>${l.qty}</td><td>${l.price}</td><td>${l.total}</td></tr>`).join('');
  const html = `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>كشف حساب ${esc(inv.invoiceNo || '')}</title>
<style>
  body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #1c2b2d; padding: 28px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .muted { color: #6b7378; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 14px; }
  th, td { border: 1px solid #cfd6d8; padding: 8px 10px; text-align: right; }
  th { background: #eef5f6; }
  tfoot td { font-weight: 700; background: #f7fafb; }
  .tot { font-size: 18px; font-weight: 700; margin-top: 14px; }
  .foot { margin-top: 26px; font-size: 12px; color: #6b7378; }
  @media print { body { padding: 0; } }
</style></head><body>
  <h1>كشف حساب — إكرام</h1>
  <div class="muted">رقم الكشف: ${esc(inv.invoiceNo || '—')} · التاريخ: ${new Date(inv.issuedAt).toLocaleString('ar-EG')}</div>
  <div class="muted">الخدمة: ${esc(inv.service)} · الطلب: ${esc(inv.title)}</div>
  <div class="muted">صاحب الطلب: ${esc(inv.clientName)}${inv.clientPhone ? ' · ' + esc(inv.clientPhone) : ''}</div>
  <div class="muted">مقدم الخدمة: ${esc(inv.providerName || 'لم يُسند بعد')}${inv.providerPhone ? ' · ' + esc(inv.providerPhone) : ''}</div>
  <table><thead><tr><th>البند</th><th>الوحدة</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>
  <tbody>${rows}</tbody>
  <tfoot><tr><td colspan="4">الإجمالي</td><td>${inv.total} ج.م</td></tr></tfoot></table>
  ${inv.partnerShare != null ? `<div class="tot">حصتك بعد نسبة المنصة: ${inv.partnerShare} ج.م</div>` : ''}
  <div class="foot">الأسعار ثابتة من قائمة أسعار إكرام، وكشف الحساب مبني على البنود التي اختارها صاحب الطلب.</div>
  <script>window.onload = function () { window.print(); };</script>
</body></html>`;
  // على آيفون سفاري قد تُحجب النافذة الجديدة: نطبع من إطار مخفي بدلا منها
  const w = window.open('', '_blank');
  if (w) { w.document.write(html); w.document.close(); w.focus(); return true; }
  const f = document.createElement('iframe');
  f.style.position = 'fixed'; f.style.right = '-10000px'; f.style.width = '0'; f.style.height = '0';
  document.body.appendChild(f);
  const d = f.contentWindow.document;
  d.open(); d.write(html); d.close();
  setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} }, 400);
  return true;
};

export default function InvoiceScreen({ route }) {
  const { id } = route.params;
  const { t, fmtMoney, fmtNum, fmtDateTime } = useI18n();
  const [inv, setInv] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { const { data } = await api.get(`/ikram/orders/${id}/invoice`); setInv(data); setError(''); } catch (e) { setError(errMsg(e)); }
  }, [id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const print = () => {
    if (Platform.OS !== 'web') return Alert.alert(t('inv.webOnlyT'), t('inv.webOnly'));
    if (!printWeb(inv)) Alert.alert(t('inv.popupT'), t('inv.popup'));
  };

  if (error) return <Screen><Txt style={{ color: colors.danger, padding: 20 }}>{error}</Txt></Screen>;
  if (!inv) return <Screen><View style={{ padding: 16, gap: 12 }}><Skeleton h={150} r={20} /><Skeleton h={220} r={20} /></View></Screen>;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 40, width: '100%', maxWidth: 760, alignSelf: 'center' }}>
        <Card style={{ marginHorizontal: 0, backgroundColor: '#F1EEF8' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt variant="h2" style={{ color: '#5B4B8A' }}>{t('inv.title')}</Txt>
            <Badge status={inv.status} />
          </View>
          <Txt bold size={15} style={{ marginTop: 8 }}>{inv.invoiceNo || '—'}</Txt>
          <Txt muted size={13}>{fmtDateTime(inv.issuedAt)}</Txt>
          <Txt size={14} style={{ marginTop: 6 }}>{latin(inv.service)} · {latin(inv.title)}</Txt>
          <Txt size={13} muted style={{ marginTop: 2 }}>{t('inv.client', { n: inv.clientName })}</Txt>
          <Txt size={13} muted>{t('inv.provider', { n: inv.providerName || t('inv.unassigned') })}</Txt>
        </Card>

        <Card style={{ marginHorizontal: 0 }}>
          <Txt bold style={{ marginBottom: 8 }}>{t('inv.items')}</Txt>
          {inv.items.map((l) => (
            <View key={l.code} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderColor: colors.border }}>
              <View style={{ flex: 1, paddingEnd: 8 }}>
                <Txt size={14}>{latin(l.nameAr)}</Txt>
                <Txt muted size={12}>{fmtNum(l.qty)} × {fmtMoney(l.price, inv.currency)} {l.unitLabel ? `· ${latin(l.unitLabel)}` : ''}</Txt>
                {l.ownerType === 'partner' ? <Txt muted size={11}>{t('inv.byPartner', { n: l.partnerName })}</Txt> : null}
                {inv.platformEarning != null ? <Txt muted size={11}>{l.ownerType === 'partner' ? `نسبة المنصة من البند ${l.earning} · حصة الشريك ${l.partnerShare}` : `هامش المنصة من البند ${l.earning}`}</Txt> : null}
              </View>
              <Txt bold size={14}>{fmtMoney(l.total, inv.currency)}</Txt>
            </View>
          ))}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
            <Txt bold size={16}>{t('inv.total')}</Txt>
            <Txt bold size={20} style={{ color: colors.primary }}>{fmtMoney(inv.total, inv.currency)}</Txt>
          </View>
          {inv.partnerShare != null ? <Txt size={13} bold style={{ marginTop: 6, color: colors.ok }}>{t('inv.myShare', { v: fmtMoney(inv.partnerShare, inv.currency) })}</Txt> : null}
          {inv.platformEarning != null ? <Txt size={13} muted style={{ marginTop: 6 }}>كسب المنصة من هذا الكشف: {inv.platformEarning} {inv.currency} · حصص الشركاء: {inv.partnerTotal} {inv.currency} ({inv.earningMode === 'per_item' ? 'هامش ثابت لكل بند' : 'نسبة من سعر بند الشريك'}) — يظهر للإدارة فقط</Txt> : null}
        </Card>

        <Btn title={t('inv.print')} kind="primary" onPress={print} />
        <Txt muted size={12} style={{ textAlign: 'center', marginTop: 8 }}>{t('inv.fixed')}</Txt>
      </ScrollView>
    </Screen>
  );
}
