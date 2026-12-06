// screens/AdminScreen.js : شاشة المالك والمراقبة (للأدمن فقط): نظرة عامة، الطلبات، المستخدمون، المشاكل، الفئات
import React, { useState, useCallback } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { Alert } from '../components/Alert';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useCategories, BASIS } from '../components/Categories';
import { Screen, Txt, Card, Btn, Field, Badge, colors, Stars } from '../components/ui';
import { Chip } from './PostJobScreen';

const TABS = [['overview', 'نظرة عامة'], ['docs', 'المستندات'], ['jobs', 'الطلبات'], ['problems', 'المشاكل'], ['users', 'المستخدمون'], ['money', 'المالية'], ['ikram', 'أسعار إكرام'], ['shops', 'محلات المواد'], ['flags', 'الاعتراضات'], ['cats', 'الفئات']];
const SEV = { high: ['عاجل', colors.danger], medium: ['متوسط', colors.accent], low: ['منخفض', '#8A8F93'] };
const ROLE = { owner: 'عميل', worker: 'مقدم خدمة', admin: 'مدير' };

const Stat = ({ n, label, color }) => (
  <View style={{ flex: 1, minWidth: 100, backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: colors.border, padding: 12, alignItems: 'center' }}>
    <Txt bold size={26} style={{ color: color || colors.primary, textAlign: 'center' }}>{n}</Txt>
    <Txt muted size={12} style={{ textAlign: 'center' }}>{label}</Txt>
  </View>
);

function Overview({ nav }) {
  const { nameOf } = useCategories();
  const [d, setD] = useState(null);
  useFocusEffect(useCallback(() => { api.get('/admin/overview').then((r) => setD(r.data)).catch(() => {}); }, []));
  if (!d) return null;
  const u = d.users || {}; const j = d.jobsByStatus || {};
  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 60, gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat n={(u.owner || 0)} label="عملاء" /><Stat n={(u.worker || 0)} label="مقدمو خدمة" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat n={j.open || 0} label="طلبات مفتوحة" color={colors.ok} /><Stat n={j.assigned || 0} label="مُسندة" color={colors.accent} /><Stat n={j.completed || 0} label="مكتملة" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat n={d.problemsCount} label="تحتاج انتباها" color={d.problemsCount ? colors.danger : colors.ok} />
        <Stat n={d.ratings.average ?? '-'} label={`متوسط التقييم (${d.ratings.count})`} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat n={`${d.commission.earned}`} label={`عمولة محصّلة (${d.commission.percent}%)`} color={colors.ok} />
        <Stat n={d.pendingDocuments} label="مستندات تنتظر اعتمادك" color={d.pendingDocuments ? colors.accent : colors.ok} />
        <Stat n={d.commission.negativeWallets} label="محافظ سالبة" color={d.commission.negativeWallets ? colors.danger : colors.ok} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Stat n={d.ikram ? d.ikram.orders : 0} label={`طلبات إكرام (مفوتر ${d.ikram ? d.ikram.invoiced : 0})`} />
        <Stat n={d.ikram ? d.ikram.earning : 0} label={`كسب إكرام (${d.ikram && d.ikram.mode === 'per_item' ? 'هامش لكل بند' : `نسبة ${d.ikram ? d.ikram.percent : 0}%`})`} color={colors.ok} />
      </View>
      <Card style={{ marginHorizontal: 0 }}>
        <Txt bold>آخر 7 أيام</Txt>
        <Txt muted>{d.last7Days.newJobs} طلب جديد، {d.last7Days.newUsers} مستخدم جديد، {d.last7Days.messages} رسالة</Txt>
      </Card>
      <Card style={{ marginHorizontal: 0 }}>
        <Txt bold style={{ marginBottom: 6 }}>الطلبات حسب الفئة</Txt>
        {d.jobsByCategory.map((c) => (
          <View key={c.category} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
            <Txt style={{ color: c.section === 'ikram' ? '#5B4B8A' : colors.text }}>{nameOf(c.category)}</Txt>
            <Txt muted>{c.total} ({c.open} مفتوحة)</Txt>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

function Jobs({ nav }) {
  const { nameOf } = useCategories();
  const [section, setSection] = useState(null); const [jobs, setJobs] = useState([]);
  useFocusEffect(useCallback(() => { api.get('/admin/jobs', { params: section ? { section } : {} }).then((r) => setJobs(r.data)).catch(() => {}); }, [section]));
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
      <View style={{ flexDirection: 'row', gap: 8, padding: 12 }}>
        <Chip label="الكل" on={!section} onPress={() => setSection(null)} /><Chip label="الخدمات" on={section === 'services'} onPress={() => setSection('services')} /><Chip label="إكرام" on={section === 'ikram'} onPress={() => setSection('ikram')} />
      </View>
      {jobs.map((j) => (
        <Card key={j._id} onPress={() => nav.navigate('JobDetail', { id: j._id })}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt bold style={{ flex: 1 }}>{j.title}</Txt><Badge status={j.status} /></View>
          <Txt size={13} style={{ color: j.section === 'ikram' ? '#5B4B8A' : colors.accent }}>{nameOf(j.category)}</Txt>
          <Txt muted size={13}>العميل: {j.ownerName}{j.assignedWorkerName ? `، المُسند له: ${j.assignedWorkerName}` : ''}، المتقدمون: {j.applicants}</Txt>
          {j.salary != null ? <Txt size={13} style={{ color: colors.primary }}>{j.salary} {j.currency} {BASIS[j.priceBasis] || ''}</Txt> : null}
        </Card>
      ))}
    </ScrollView>
  );
}

function Problems() {
  const [list, setList] = useState([]);
  const load = useCallback(() => api.get('/admin/problems').then((r) => setList(r.data)).catch(() => {}), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const settle = async (jobId, outcome) => { try { await api.put(`/admin/jobs/${jobId}/dispute`, { outcome }); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  const resolve = async (id) => { try { await api.put(`/admin/reports/${id}/resolve`, { note: 'تمت المعالجة' }); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 60, paddingTop: 8 }}>
      {!list.length ? <Txt muted style={{ textAlign: 'center', padding: 30 }}>لا مشاكل الآن ✓</Txt> : null}
      {list.map((p, i) => {
        const [lab, col] = SEV[p.severity] || SEV.low;
        return (
          <Card key={i}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Txt bold style={{ flex: 1 }}>{p.title || { dispute: 'نزاع', report: 'بلاغ', low_rating: 'تقييم منخفض', repeat_cancel: 'إلغاءات متكررة' }[p.type] || p.type}</Txt>
              <View style={{ backgroundColor: col + '22', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 }}><Txt size={12} style={{ color: col, fontWeight: '700' }}>{lab}</Txt></View>
            </View>
            <Txt muted size={13} style={{ marginTop: 4 }}>{p.text}</Txt>
            {p.type === 'report' ? <Btn title="إغلاق البلاغ" kind="ghost" onPress={() => resolve(p.reportId)} /> : null}
            {p.type === 'dispute' ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn title="نجحت المهمة (تُخصم العمولة)" kind="ok" onPress={() => settle(p.jobId, 'completed')} style={{ flex: 1 }} />
                <Btn title="فشلت (إلغاء بلا خصم)" kind="danger" onPress={() => settle(p.jobId, 'cancelled')} style={{ flex: 1 }} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </ScrollView>
  );
}

function WalletBox({ u, onDone }) {
  const [amount, setAmount] = useState(''); const [note, setNote] = useState(''); const [tx, setTx] = useState([]);
  const load = useCallback(() => api.get(`/admin/users/${u._id}/wallet`).then((r) => setTx(r.data.transactions)).catch(() => {}), [u._id]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const save = async () => { try { await api.put(`/admin/users/${u._id}/wallet`, { amount: Number(amount), note }); setAmount(''); setNote(''); load(); onDone(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  return (
    <View style={{ marginTop: 8, backgroundColor: '#F5F7F8', borderRadius: 10, padding: 10 }}>
      <Field label="مبلغ الشحن بعد استلام التحويل (سالب للتسوية)" value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="300" />
      <Field label="ملاحظة (رقم التحويل)" value={note} onChangeText={setNote} placeholder="فودافون كاش ..." />
      <Btn title="تسجيل الشحن" onPress={save} disabled={!amount} />
      {tx.map((t) => <Txt key={t._id} size={12} muted>{{ topup: 'شحن', commission: 'عمولة', adjustment: 'تسوية' }[t.type]} {t.amount > 0 ? '+' : ''}{t.amount} ← الرصيد {t.balanceAfter} {t.note || ''}</Txt>)}
    </View>
  );
}

function Users() {
  const [users, setUsers] = useState([]); const [open, setOpen] = useState(null);
  const load = useCallback(() => api.get('/admin/users').then((r) => setUsers(r.data)).catch(() => {}), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const act = async (path, body) => { try { await api.put(path, body); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  // إعادة تعيين كلمة المرور: الخادم يصدر كلمة مؤقتة، والأدمن يعطيها للمستخدم بنفسه
  const resetPassword = async (u) => {
    try {
      const { data } = await api.post(`/admin/users/${u._id}/reset-password`);
      Alert.alert('كلمة مرور مؤقتة', `${u.name}\n\n${data.tempPassword}\n\nأعطها له مباشرة، واطلب منه تغييرها. لن تظهر مرة أخرى.`);
    } catch (e) { Alert.alert('تعذّرت إعادة التعيين', errMsg(e)); }
  };
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 60, paddingTop: 8 }}>
      {users.map((u) => (
        <Card key={u._id} style={u.suspended ? { opacity: 0.6 } : null}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt bold>{u.name}</Txt><Txt muted size={13}>{ROLE[u.role]}</Txt>
          </View>
          <Txt muted size={12}>{u.email}</Txt>
          <Txt size={13}>{u.ratingAverage != null ? `★ ${u.ratingAverage} (${u.ratingCount})` : 'بلا تقييم'} · نشر {u.jobsPosted} · أنجز {u.jobsCompleted}</Txt>
          {u.role === 'worker' ? <Txt size={13} style={{ color: u.walletBalance > 0 ? colors.ok : colors.danger }}>المحفظة: {u.walletBalance} ج.م</Txt> : null}
          {u.suspended ? <Txt size={13} style={{ color: colors.danger, fontWeight: '700' }}>موقوف</Txt> : null}
          {u.ikramProvider === 'pending' ? <Txt size={13} style={{ color: '#5B4B8A', fontWeight: '700' }}>طلب اعتماد في إكرام: {u.ikramNote}</Txt> : u.ikramProvider === 'approved' ? <Txt size={13} style={{ color: colors.ok }}>معتمد في إكرام</Txt> : null}
          {u.role !== 'admin' && (
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
              {u.ikramProvider === 'pending' ? <Chip label="اعتماد في إكرام" onPress={() => act(`/admin/users/${u._id}/ikram`, { status: 'approved' })} /> : null}
              {u.partnerStatus === 'pending' ? <Chip label={`اعتماد شريك: ${u.partnerCompany || u.name}`} onPress={() => act(`/admin/users/${u._id}/partner`, { status: 'approved' })} /> : null}
              {u.role === 'worker' ? <Chip label="المحفظة" on={open === u._id} onPress={() => setOpen(open === u._id ? null : u._id)} /> : null}
              <Chip label={u.verified ? 'إلغاء التوثيق' : 'توثيق الحساب'} onPress={() => act(`/admin/users/${u._id}/verify`, { verified: !u.verified })} />
              <Chip label={u.suspended ? 'رفع الإيقاف' : 'إيقاف'} onPress={() => act(`/admin/users/${u._id}/suspend`, { suspended: !u.suspended })} />
              <Chip label="إعادة تعيين كلمة المرور" onPress={() => resetPassword(u)} />
            </View>
          )}
          {open === u._id ? <WalletBox u={u} onDone={load} /> : null}
        </Card>
      ))}
    </ScrollView>
  );
}

function Docs() {
  const { types } = useCategories();
  const [list, setList] = useState([]); const [view, setView] = useState(null); const [note, setNote] = useState('');
  const load = useCallback(() => api.get('/admin/documents').then((r) => setList(r.data)).catch(() => {}), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const open = async (d) => { try { setView((await api.get(`/admin/documents/${d.userId}/${d.docId}`)).data); setNote(''); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  const decide = async (status) => { try { await api.put(`/admin/documents/${view.userId}/${view.docId}`, { status, note }); setView(null); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 60, paddingTop: 8 }}>
      {view ? (
        <Card>
          <Txt bold>{view.userName}: {(types[view.type] || {}).ar || view.type}{view.years != null ? ` (خبرة ${view.years} سنة)` : ''}</Txt>
          <img src={view.imageData} alt="document" style={{ width: '100%', maxHeight: 360, objectFit: 'contain', borderRadius: 8, marginTop: 8 }} />
          <Field label="ملاحظة (سبب الرفض مثلا)" value={note} onChangeText={setNote} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn title="اعتماد" kind="ok" onPress={() => decide('approved')} style={{ flex: 1 }} />
            <Btn title="رفض" kind="danger" onPress={() => decide('rejected')} style={{ flex: 1 }} />
            <Btn title="إغلاق" kind="ghost" onPress={() => setView(null)} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}
      {!list.length ? <Txt muted style={{ textAlign: 'center', padding: 30 }}>لا مستندات تنتظر المراجعة ✓</Txt> : null}
      {list.map((d) => (
        <Card key={d.docId} onPress={() => open(d)}>
          <Txt bold>{d.userName}</Txt>
          <Txt size={13}>{(types[d.type] || {}).ar || d.type}{d.years != null ? ` · خبرة ${d.years} سنة` : ''}</Txt>
          <Txt muted size={12}>اضغط للمعاينة والقرار</Txt>
        </Card>
      ))}
    </ScrollView>
  );
}

function Money() {
  const [st, setSt] = useState(null); const [pct, setPct] = useState(''); const [base, setBase] = useState('labour'); const [sm, setSm] = useState('accrued'); const [spct, setSpct] = useState('10'); const [cnt, setCnt] = useState(''); const [fp, setFp] = useState('');
  const [mode, setMode] = useState('percent'); const [ikp, setIkp] = useState('');
  useFocusEffect(useCallback(() => { api.get('/admin/settings').then((r) => { setSt(r.data); setPct(String(r.data.commissionPercent)); setCnt(String(r.data.firstJobsCount)); setFp(String(r.data.firstJobsPercent)); setMode(r.data.ikramEarningMode || 'percent'); setBase(r.data.commissionBase || 'labour'); setSm(r.data.shopSettlementMode || 'accrued'); setSpct(String(r.data.shopCommissionPercent ?? 10)); setIkp(String(r.data.ikramEarningPercent ?? 10)); }).catch(() => {}); }, []));
  const save = async () => { try { const { data } = await api.put('/admin/settings', { shopSettlementMode: sm, shopCommissionPercent: Number(spct), commissionBase: base, commissionPercent: Number(pct), firstJobsCount: Number(cnt), firstJobsPercent: Number(fp), ikramEarningMode: mode, ikramEarningPercent: Number(ikp) }); setSt(data); Alert.alert('تم', 'حُفظت الإعدادات وتسري على الطلبات الجديدة'); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  if (!st) return null;
  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 60 }}>
      <Card style={{ marginHorizontal: 0 }}>
        <Txt bold size={16}>العمولة</Txt>
        <Txt muted size={13} style={{ marginBottom: 8 }}>تُخصم من محفظة مقدم الخدمة عند إكمال الوظيفة، من السعر المتفق عليه.</Txt>
        <Field label="نسبة العمولة %" value={pct} onChangeText={setPct} keyboardType="numeric" />
        <Txt muted size={13} style={{ marginBottom: 8 }}>قاعدة الحساب: المصنعية فقط افتراضا، لأن المواد تُشترى من محلات الشركاء ولها نسبتها.</Txt>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <Chip label="من المصنعية فقط" on={base === 'labour'} onPress={() => setBase('labour')} />
          <Chip label="من إجمالي السعر" on={base === 'total'} onPress={() => setBase('total')} />
        </View>
        <Txt bold style={{ marginTop: 6 }}>إعفاء الأعمال الأولى</Txt>
        <Field label="عدد الأعمال الأولى لكل مقدم خدمة (0 = بلا إعفاء)" value={cnt} onChangeText={setCnt} keyboardType="numeric" />
        <Field label="عمولة هذه الأعمال % (0 = مجانا)" value={fp} onChangeText={setFp} keyboardType="numeric" />
        <Txt bold style={{ marginTop: 10 }}>محلات المواد</Txt>
        <Txt muted size={13} style={{ marginBottom: 8 }}>نسبة المنصة من طلبات المواد منفصلة عن عمولة المصنعية وعن إكرام. الدفع للمحل عند التسليم نقدا، والنسبة تُستحق على المحل.</Txt>
        <Field label="نسبة المحلات %" value={spct} onChangeText={setSpct} keyboardType="numeric" />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <Chip label="كشف دوري على المحل" on={sm === 'accrued'} onPress={() => setSm('accrued')} />
          <Chip label="خصم من رصيد المحل" on={sm === 'wallet'} onPress={() => setSm('wallet')} />
          <Chip label="فاتورة" on={sm === 'invoice'} onPress={() => setSm('invoice')} />
        </View>
        <Txt bold style={{ marginTop: 10 }}>كسب المنصة من إكرام</Txt>
        <Txt muted size={13} style={{ marginBottom: 8 }}>إكرام ليس عمولة على سعر متفق عليه. اختر كيف تكسب المنصة من كشف الحساب.</Txt>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <Chip label="نسبة من كشف الحساب" on={mode === 'percent'} onPress={() => setMode('percent')} />
          <Chip label="هامش ثابت لكل بند" on={mode === 'per_item'} onPress={() => setMode('per_item')} />
        </View>
        {mode === 'percent' ? <Field label="نسبة كسب إكرام %" value={ikp} onChangeText={setIkp} keyboardType="numeric" /> : <Txt muted size={12}>الهامش يُضبط لكل بند في تبويب «أسعار إكرام».</Txt>}
        <Btn title="حفظ الإعدادات" onPress={save} />
      </Card>
      <Card style={{ marginHorizontal: 0, backgroundColor: '#EEF5F6' }}>
        <Txt size={13}>الشحن يدوي: يحوّل مقدم الخدمة عبر فودافون كاش أو إنستاباي، وتسجل أنت الشحن من تبويب المستخدمين > المحفظة.</Txt>
      </Card>
    </ScrollView>
  );
}

function Cats() {
  const [cats, setCats] = useState([]); const [adding, setAdding] = useState(false);
  const [id, setId] = useState(''); const [nameAr, setNameAr] = useState(''); const [basis, setBasis] = useState('job'); const [section, setSection] = useState('services');
  const [fields, setFields] = useState([]); const [fl, setFl] = useState('');
  const load = useCallback(() => api.get('/admin/categories').then((r) => setCats(r.data.categories)).catch(() => {}), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const toggle = async (c) => { try { await api.put(`/admin/categories/${c.id}`, { enabled: !c.enabled }); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  const addField = () => { if (!fl.trim()) return; setFields([...fields, { key: `f${fields.length + 1}`, type: 'text', label: { ar: fl.trim() } }]); setFl(''); };
  const save = async () => {
    try {
      await api.post('/admin/categories', { id: id.trim(), name: { ar: nameAr.trim() }, priceBasis: basis, section, schedule: { startsAt: 'optional', hours: 'optional' }, fields });
      setAdding(false); setId(''); setNameAr(''); setFields([]); load();
    } catch (e) { Alert.alert('تعذر الحفظ', errMsg(e)); }
  };
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 60, paddingTop: 8 }}>
      <View style={{ paddingHorizontal: 14 }}><Btn title={adding ? 'إلغاء' : '＋ إضافة فئة جديدة'} kind={adding ? 'ghost' : 'primary'} onPress={() => setAdding(!adding)} /></View>
      {adding && (
        <Card>
          <Field label="اسم الفئة بالعربية" value={nameAr} onChangeText={setNameAr} placeholder="مثال: دروس خصوصية" />
          <Field label="معرّف بالإنجليزية (حروف صغيرة)" value={id} onChangeText={setId} autoCapitalize="none" placeholder="tutoring" />
          <Txt muted size={13} style={{ marginBottom: 6 }}>أساس السعر</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{Object.keys(BASIS).map((b) => <Chip key={b} label={BASIS[b]} on={basis === b} onPress={() => setBasis(b)} />)}</View>
          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 10 }}><Chip label="خدمات" on={section === 'services'} onPress={() => setSection('services')} /><Chip label="إكرام" on={section === 'ikram'} onPress={() => setSection('ikram')} /></View>
          <Txt muted size={13}>حقول الطلب الخاصة بها: {fields.map((f) => f.label.ar).join('، ') || 'لا شيء بعد'}</Txt>
          <Field value={fl} onChangeText={setFl} placeholder="اسم حقل جديد" onSubmitEditing={addField} />
          <Btn title="أضف الحقل" kind="ghost" onPress={addField} />
          <Btn title="حفظ الفئة" onPress={save} />
        </Card>
      )}
      {cats.map((c) => (
        <Card key={c.id} style={!c.enabled ? { opacity: 0.55 } : null}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Txt bold style={{ color: c.section === 'ikram' ? '#5B4B8A' : colors.text }}>{c.name.ar}</Txt>
              <Txt muted size={12}>{BASIS[c.priceBasis]} · {c.fields.length} حقول{c.credentialsRequired ? ' · ترخيص' : ''}{c.section === 'ikram' ? ' · إكرام' : ''}</Txt>
            </View>
            <Chip label={c.enabled ? 'مفعّلة' : 'معطّلة'} on={c.enabled} onPress={() => toggle(c)} />
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

function IkramItems() {
  const [items, setItems] = useState([]); const [edit, setEdit] = useState(null); const [price, setPrice] = useState('');
  const [partners, setPartners] = useState([]);
  const load = useCallback(() => {
    api.get('/admin/ikram-items').then((r) => setItems(r.data.items)).catch(() => {});
    api.get('/admin/partners?status=approved').then((r) => setPartners(r.data)).catch(() => {});
  }, []);
  const setOwner = async (code, partnerId) => { try { await api.put(`/admin/ikram-items/${code}`, partnerId ? { partnerId } : { ownerType: 'platform' }); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const save = async (code) => { try { await api.put(`/admin/ikram-items/${code}`, { price: Number(price) }); setEdit(null); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  const toggle = async (it) => { try { await api.put(`/admin/ikram-items/${it.code}`, { enabled: !it.enabled }); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  const groups = items.reduce((m, i) => { (m[i.serviceName] = m[i.serviceName] || []).push(i); return m; }, {});
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 60, paddingTop: 8 }}>
      <Card style={{ marginHorizontal: 12, backgroundColor: '#F3F0FA' }}>
        <Txt size={13}>قائمة أسعار إكرام: لكل بند سعر ثابت ووحدة. تغيير السعر يسري على الطلبات الجديدة فقط، والطلبات القديمة تحتفظ بسعرها.</Txt>
      </Card>
      {Object.entries(groups).map(([svc, list]) => (
        <View key={svc}>
          <Txt bold style={{ marginHorizontal: 16, marginTop: 12, color: '#5B4A8A' }}>{svc}</Txt>
          {list.map((it) => (
            <Card key={it.code} style={{ marginHorizontal: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Txt bold size={14} style={{ flex: 1 }}>{it.name.ar}{it.estimate ? '  (تقدير: لا مصدر للسعر)' : ''}</Txt>
                <Txt bold style={{ color: it.enabled ? colors.primary : colors.muted }}>{it.price} ج.م</Txt>
              </View>
              <Txt muted size={12}>{it.unitLabel && it.unitLabel.ar} · {it.ownerType === 'partner' ? `شريك: ${it.partnerName || 'غير محدد'}` : `منصة (تكلفة ${it.cost})`} · هامش {it.fee} · {it.enabled ? 'مفعّل' : 'معطّل'}</Txt>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                <Chip label="للمنصة" on={it.ownerType === 'platform'} onPress={() => setOwner(it.code, null)} />
                {partners.map((p) => <Chip key={p._id} label={p.company || p.name} on={it.partnerId === p._id} onPress={() => setOwner(it.code, p._id)} />)}
              </View>
              {edit === it.code ? (
                <View>
                  <Field label="السعر الجديد" value={price} onChangeText={setPrice} keyboardType="numeric" />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn title="حفظ" kind="ok" onPress={() => save(it.code)} style={{ flex: 1 }} />
                    <Btn title="إلغاء" kind="ghost" onPress={() => setEdit(null)} style={{ flex: 1 }} />
                  </View>
                </View>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Btn title="تعديل السعر" kind="ghost" onPress={() => { setEdit(it.code); setPrice(String(it.price)); }} style={{ flex: 1 }} />
                  <Btn title={it.enabled ? 'تعطيل' : 'تفعيل'} kind={it.enabled ? 'danger' : 'ghost'} onPress={() => toggle(it)} style={{ flex: 1 }} />
                </View>
              )}
            </Card>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

export default function AdminScreen({ navigation }) {
  const [tab, setTab] = useState('overview');
  const { load } = useCategories();
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: '#fff' }} contentContainerStyle={{ padding: 10, gap: 8, flexDirection: 'row' }}>
        {TABS.map(([k, l]) => <Chip key={k} label={l} on={tab === k} onPress={() => setTab(k)} />)}
      </ScrollView>
      <View style={{ flex: 1 }}>
        {tab === 'overview' && <Overview nav={navigation} />}
        {tab === 'jobs' && <Jobs nav={navigation} />}
        {tab === 'docs' && <Docs />}
        {tab === 'money' && <Money />}
        {tab === 'ikram' && <IkramItems />}
        {tab === 'problems' && <Problems />}
        {tab === 'users' && <Users />}
        {tab === 'shops' && <Shops />}
        {tab === 'flags' && <Flags />}
        {tab === 'cats' && <Cats />}
      </View>
    </Screen>
  );
}

// محلات المواد: اعتماد المحلات وطلبات المواد وأرباحها
function Shops() {
  const [shops, setShops] = useState([]); const [data, setData] = useState(null);
  const load = useCallback(() => {
    api.get('/admin/shops').then((r) => setShops(r.data)).catch(() => {});
    api.get('/admin/material-orders').then((r) => setData(r.data)).catch(() => {});
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const act = async (id, status) => { try { await api.put(`/admin/users/${id}/shop`, { status }); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 60 }}>
      <Card style={{ marginHorizontal: 0 }}>
        <Txt bold size={16}>محلات المواد</Txt>
        <Txt muted size={12} style={{ marginTop: 4 }}>المحل لا يظهر للعملاء قبل اعتماده. نسبة المنصة من طلبات المواد منفصلة عن عمولة المصنعية وعن إكرام.</Txt>
        {data ? <Txt size={13} style={{ marginTop: 8 }}>طلبات المواد: {data.count} · إجمالي {data.total} ج.م · كسب المنصة {data.earning} ج.م (نسبة {data.percent}%)</Txt> : null}
      </Card>
      {shops.length ? shops.map((sh) => (
        <Card key={sh._id} style={{ marginHorizontal: 0 }}>
          <Txt bold>{sh.company || sh.name}</Txt>
          <Txt muted size={12}>{sh.name} · {sh.email} · مواد: {sh.materials} · {sh.status === 'approved' ? 'معتمد' : sh.status === 'pending' ? 'بانتظار الاعتماد' : 'مرفوض'}</Txt>
          {sh.note ? <Txt size={12} style={{ marginTop: 4 }}>{sh.note}</Txt> : null}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {sh.status !== 'approved' ? <Chip label="اعتماد المحل" onPress={() => act(sh._id, 'approved')} /> : null}
            {sh.status !== 'rejected' ? <Chip label="رفض" onPress={() => act(sh._id, 'rejected')} /> : null}
          </View>
        </Card>
      )) : <Card style={{ marginHorizontal: 0 }}><Txt muted style={{ textAlign: 'center' }}>لا محلات مسجلة بعد</Txt></Card>}
    </ScrollView>
  );
}

// الاعتراضات على التقييمات: التقييم نهائي، والأدمن يقرر يبقى أو يُحذف
function Flags() {
  const [rows, setRows] = useState([]);
  const load = useCallback(() => { api.get('/admin/reviews/flagged').then((r) => setRows(r.data)).catch(() => {}); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const decide = async (id, action) => { try { await api.put(`/admin/reviews/${id}/flag`, { action }); load(); } catch (e) { Alert.alert('خطأ', errMsg(e)); } };
  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 60 }}>
      <Card style={{ marginHorizontal: 0 }}>
        <Txt bold size={16}>الاعتراضات على التقييمات</Txt>
        <Txt muted size={12} style={{ marginTop: 4 }}>التقييم يُكتب مرة واحدة ولا يُعدَّل. من يعترض عليه يصل اعتراضه هنا، وتقرر أنت: يبقى التقييم كما هو، أو يُحذف من سجل العامل.</Txt>
      </Card>
      {rows.length ? rows.map((r) => (
        <Card key={r._id} style={{ marginHorizontal: 0 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Txt bold>{r.rateeName || 'عامل'}</Txt>
            <Stars value={r.score} size={14} />
          </View>
          {r.comment ? <Txt size={13} style={{ marginTop: 4 }}>{r.comment}</Txt> : null}
          <Txt muted size={12} style={{ marginTop: 6 }}>سبب الاعتراض: {r.reason}</Txt>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Chip label="يبقى التقييم" onPress={() => decide(r._id, 'keep')} />
            <Chip label="احذف التقييم" onPress={() => decide(r._id, 'remove')} />
          </View>
        </Card>
      )) : <Card style={{ marginHorizontal: 0 }}><Txt muted style={{ textAlign: 'center' }}>لا اعتراضات</Txt></Card>}
    </ScrollView>
  );
}
