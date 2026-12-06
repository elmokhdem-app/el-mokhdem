// screens/SearchScreen.js : تصفح وبحث الطلبات. كل النصوص من i18n.
// بحث فوري أثناء الكتابة، آخر ما بحثت عنه، الأكثر طلبا، فلترة وترتيب، وحالة فراغ واضحة.
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { View, FlatList, ScrollView, TextInput } from 'react-native';
import { getItem, setItem, removeItem } from '../services/storage';
import { useFocusEffect } from '@react-navigation/native';
import api, { errMsg } from '../services/api';
import { useSession } from '../components/Session';
import { getMarket, DEFAULT_MARKET } from '../config/markets';
import { Screen, Txt, Card, Btn, Empty, Chip, Press, Icon, Sheet, SkeletonList } from '../components/ui';
import { theme } from '../theme/theme';
import { useViewport } from '../components/layout';
import { categoryIcon } from '../components/Icon';
import { useCategories } from '../components/Categories';
import { useI18n, dirNow } from '../i18n';
import { searchJobs, popularCategories, SORTS } from '../services/searchRank';

const RECENT_KEY = 'recent-search-v1';
const DISTANCES = [0, 5, 15, 50];

export default function SearchScreen({ navigation, section = 'services' }) {
  const { user } = useSession();
  const { wide, columns } = useViewport();
  const { categories, load: loadCats, nameOf } = useCategories();
  const { t, loc, fmtNum, fmtMoney, lang } = useI18n();
  const [cat, setCat] = useState(null);
  const ikram = section === 'ikram';
  const city = getMarket(DEFAULT_MARKET).defaultCity;
  const [q, setQ] = useState('');
  const [km, setKm] = useState(0);
  const [sort, setSort] = useState(null);
  const [showFilter, setShowFilter] = useState(false);
  const [all, setAll] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [gate, setGate] = useState(null);
  const [recents, setRecents] = useState([]);
  const timer = useRef(null);
  const list = categories.filter((c) => (c.section || 'services') === section);

  const load = useCallback(async (query = q, nearby = km, category = cat, order = sort) => {
    setLoading(true); setError(''); setGate(null);
    try {
      const params = { q: query, lat: city.lat, lng: city.lng, ...(nearby ? { km: nearby } : {}), ...(category ? { category } : {}), ...(order ? { sort: order } : {}), ...(ikram ? { section: 'ikram' } : {}) };
      const { data } = await api.get('/jobs/search', { params });
      setAll(Array.isArray(data) ? data : []);
    } catch (e) {
      const code = e?.response?.data?.code;
      if (code === 'verification_required' || code === 'wallet_required') { setGate(e.response.data); setAll([]); }
      else setError(errMsg(e));
    } finally { setLoading(false); }
  }, [q, km, cat, sort, ikram, city.lat, city.lng]);

  // آخر ما بحثت عنه: محفوظ على الجهاز، آخر 6
  const readRecents = useCallback(async () => {
    try { const raw = await getItem(RECENT_KEY); setRecents(raw ? JSON.parse(raw) : []); } catch (e) { setRecents([]); }
  }, []);
  const remember = useCallback(async (term) => {
    const clean = String(term || '').trim();
    if (clean.length < 2) return;
    const next = [clean, ...recents.filter((r) => r !== clean)].slice(0, 6);
    setRecents(next);
    try { await setItem(RECENT_KEY, JSON.stringify(next)); } catch (e) { /* بلا حفظ */ }
  }, [recents]);
  const forget = useCallback(async (term) => {
    const next = recents.filter((r) => r !== term);
    setRecents(next);
    try { await setItem(RECENT_KEY, JSON.stringify(next)); } catch (e) { /* بلا حفظ */ }
  }, [recents]);

  useFocusEffect(useCallback(() => { loadCats(); readRecents(); }, [loadCats, readRecents]));

  // بحث فوري: كل توقف عن الكتابة 220 مللي ثانية
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { load(q, km, cat, sort); }, 220);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [q, km, cat, sort, load]);

  // البحث يطابق اسم الصنعة بالعربية والإنجليزية معا، فلا يضيع «سباكة» في واجهة إنجليزية
  const catNames = (j) => `${nameOf(j.category, 'ar')} ${nameOf(j.category, 'en')}`;
  const results = searchJobs(all, { q, category: null, km, sort, catName: catNames });
  const searching = q.trim().length > 0;
  const popular = popularCategories(list, all, 6);
  const sortLabel = (s) => t(`search.sort.${s || (km ? 'near' : 'new')}`);

  const row = (job) => (
    <Press key={job._id} onPress={() => navigation.navigate('JobDetail', { id: job._id })} scale={0.99} style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surface, marginHorizontal: wide ? 0 : 16, marginVertical: 5, padding: 14, borderRadius: 18, flex: 1, ...theme.shadow.card }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: theme.colors.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={categoryIcon(job.category, nameOf(job.category, 'ar'))} size={22} color={theme.colors.text} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt bold numberOfLines={2} style={{ lineHeight: 22 }}>{job.title}</Txt>
          <Txt muted size={12} style={{ marginTop: 3 }}>
            {[nameOf(job.category, lang), job.distanceKm != null ? `${fmtNum(job.distanceKm)} ${t('common.km')}` : '', job.hours ? `${fmtNum(job.hours)} ${t('common.hours')}` : ''].filter(Boolean).join(' · ')}
          </Txt>
          {job.ownerName ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
              <Txt muted size={12}>{job.ownerRatingCount ? `★ ${fmtNum(job.ownerRating)} (${fmtNum(job.ownerRatingCount)})` : 'بلا تقييمات بعد'}</Txt>
              {job.ownerVerified ? (
                <View style={{ backgroundColor: theme.colors.accentSoft, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 1 }}>
                  <Txt size={11} bold style={{ color: theme.colors.accent }}>موثّق</Txt>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
        {job.salary != null ? (() => {
          const h = Number(job.hours); const r = Number(job.salary);
          const hourly = !job.priceBasis || job.priceBasis === 'hour';
          const tot = Number.isFinite(h) && Number.isFinite(r) && h > 1 && hourly ? r * h : null;
          return (
            <View style={{ alignItems: 'flex-end' }}>
              <Txt bold size={15} tone="accent">{fmtMoney(tot != null ? tot : r, job.currency)}</Txt>
              {tot != null ? <Txt muted size={11} style={{ marginTop: 2 }}>{`${fmtMoney(r, job.currency)} ${t('basis.hour')}`}</Txt> : null}
            </View>
          );
        })() : null}
      </View>
    </Press>
  );

  return (
    <Screen>
      <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
        <Txt variant="display" style={{ marginTop: 6 }}>{ikram ? t('ikram.title') : t('services.title')}</Txt>
        <Txt muted size={15} style={{ marginTop: 4, marginBottom: 14 }}>{ikram ? t('ikram.subtitle') : t('services.subtitle')}</Txt>

        {/* صندوق البحث الكبير */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.colors.soft, borderRadius: 18, minHeight: 56, paddingHorizontal: 16, borderWidth: 1, borderColor: theme.colors.soft }}>
          <Icon name="search" size={22} color={theme.colors.textMuted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            onSubmitEditing={() => { remember(q); load(q, km, cat); }}
            placeholder={t('services.searchPlaceholder')}
            placeholderTextColor="#9A9AA0"
            returnKeyType="search"
            style={{ flex: 1, fontSize: 16, color: theme.colors.text, paddingVertical: 0, textAlign: dirNow() === 'rtl' ? 'right' : 'left', writingDirection: dirNow() }}
          />
          {q ? (
            <Press onPress={() => setQ('')} scale={0.9} accessibilityLabel="clear">
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#DCDCE0', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="close" size={14} color="#FFFFFF" />
              </View>
            </Press>
          ) : null}
        </View>
      </View>

      {/* فلاتر: التصنيفات + الترتيب. سطح المكتب: شبكة ملتفة بدل الصف المسحوب */}
      {wide ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 20, paddingVertical: 10 }}>
          <Chip label={t('common.all')} on={!cat} onPress={() => { setCat(null); }} />
          {list.map((c) => (
            <Chip key={c.id} label={loc(c.name)} on={cat === c.id} onPress={() => { setCat(cat === c.id ? null : c.id); }} icon={categoryIcon(c.id, c.name.ar)} />
          ))}
        </View>
      ) : (
        <View style={{ height: 118 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16, paddingVertical: 6, flexDirection: 'row', alignItems: 'center' }}>
            <Chip label={t('common.all')} on={!cat} onPress={() => { setCat(null); }} />
            {list.map((c) => (
              <Chip key={c.id} label={loc(c.name)} on={cat === c.id} onPress={() => { setCat(cat === c.id ? null : c.id); }} icon={categoryIcon(c.id, c.name.ar)} />
            ))}
          </ScrollView>
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingBottom: 8 }}>
        <Chip label={sortLabel(sort)} icon="filter" on={!!sort || !!km} onPress={() => setShowFilter(true)} />
        <View style={{ flex: 1 }} />
        <Txt muted size={13}>{searching ? t('search.countFor', { n: fmtNum(results.length) }) : t('common.jobsCount', { n: fmtNum(results.length) })}</Txt>
      </View>

      {error ? <Txt tone="danger" style={{ paddingHorizontal: 20, paddingVertical: 10 }}>{error}</Txt> : null}

      {gate ? (
        <ScrollView style={{ flex: 1, paddingBottom: wide ? 0 : 78 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20 }}>
          <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
            <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: theme.colors.soft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
              <Icon name={gate.code === 'wallet_required' ? 'wallet-outline' : 'shield-checkmark-outline'} size={26} />
            </View>
            <Txt variant="h2" style={{ textAlign: 'center' }}>{gate.code === 'wallet_required' ? t('services.walletGateTitle') : t('services.verifyGateTitle')}</Txt>
            <Txt muted size={14} style={{ marginTop: 6, textAlign: 'center', lineHeight: 22 }}>{gate.code === 'wallet_required' ? t('services.walletGateBody') : t('services.verifyGateBody')}</Txt>
            {(gate.missing || []).map((m) => (
              <Txt key={m.type} size={14} style={{ marginTop: 4, textAlign: 'center' }}>• {loc(m.label)}: {{ missing: t('docs.missing'), pending: t('status.pending'), rejected: t('status.rejected'), years_too_low: t('docs.yearsTooLow') }[m.state]}</Txt>
            ))}
            {gate.code !== 'wallet_required' ? (
              <View style={{ alignSelf: 'stretch', marginTop: 18, gap: 10 }}>
                {[t('services.gateStep1'), t('services.gateStep2'), t('services.gateStep3')].map((step, i) => (
                  <View key={step} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: theme.colors.soft, alignItems: 'center', justifyContent: 'center' }}>
                      <Txt size={12} bold>{i + 1}</Txt>
                    </View>
                    <Txt size={13.5} style={{ flex: 1, lineHeight: 21 }}>{step}</Txt>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={{ height: 18 }} />
            <Btn title={gate.code === 'wallet_required' ? t('services.openWallet') : t('services.uploadDocs')} onPress={() => navigation.navigate(gate.code === 'wallet_required' ? 'Wallet' : 'Documents')} style={{ alignSelf: 'stretch' }} />
            {gate.code !== 'wallet_required' ? (
              <Txt muted size={12.5} style={{ marginTop: 14, textAlign: 'center', lineHeight: 20 }}>{t('services.gateNote')}</Txt>
            ) : null}
          </Card>
        </ScrollView>
      ) : null}

      {gate ? null : loading && !all.length ? <SkeletonList rows={5} /> : (
        <FlatList
          style={{ flex: 1 }}
          key={`cols-${columns}`}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? { gap: 12, paddingHorizontal: 20 } : undefined}
          data={results}
          keyExtractor={(j) => j._id}
          contentContainerStyle={{ paddingTop: 2, paddingBottom: 20 }}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={!searching ? (
            <View>
              {!ikram && user?.role === 'owner' ? (
                <Card onPress={() => navigation.navigate('Assistant')} style={{ backgroundColor: theme.colors.ink, marginTop: 2, marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(58,163,158,0.25)', alignItems: 'center', justifyContent: 'center' }}><Icon name="sparkles-outline" size={22} color="#6FD3CD" /></View>
                    <View style={{ flex: 1 }}>
                      <Txt bold style={{ color: '#fff' }}>{t('ai.entryTitle')}</Txt>
                      <Txt size={12} style={{ color: '#9AA5A8' }}>{t('ai.entrySub')}</Txt>
                    </View>
                    <Txt size={11} bold style={{ color: '#6FD3CD' }}>{t('ai.badge')}</Txt>
                  </View>
                </Card>
              ) : null}

              {recents.length ? (
                <View style={{ marginTop: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 6 }}>
                    <Txt bold size={14}>{t('search.recent')}</Txt>
                    <Press onPress={() => { setRecents([]); removeItem(RECENT_KEY).catch(() => {}); }} scale={0.95}>
                      <Txt muted size={12}>{t('search.clearAll')}</Txt>
                    </Press>
                  </View>
                  {recents.map((term) => (
                    <Press key={term} onPress={() => { setQ(term); remember(term); }} scale={0.99}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 11 }}>
                        <Icon name="clock" size={18} color={theme.colors.textMuted} />
                        <Txt style={{ flex: 1 }} numberOfLines={1}>{term}</Txt>
                        <Press onPress={() => forget(term)} scale={0.9} accessibilityLabel="remove">
                          <Icon name="close" size={16} color={theme.colors.textMuted} />
                        </Press>
                      </View>
                    </Press>
                  ))}
                </View>
              ) : null}

              {popular.length ? (
                <View style={{ paddingTop: 10 }}>
                  <Txt bold size={14} style={{ paddingHorizontal: 20, marginBottom: 8 }}>{t('search.popular')}</Txt>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20, paddingBottom: 10 }}>
                    {popular.map((c) => (
                      <Chip key={c.id} label={loc(c.name)} icon={categoryIcon(c.id, c.name.ar)} on={false} onPress={() => { setCat(c.id); remember(loc(c.name)); }} />
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </View>
          ) : null}
          renderItem={({ item }) => row(item)}
          ListEmptyComponent={gate ? <View /> : searching ? (
            <View style={{ paddingVertical: 40, paddingHorizontal: 28, alignItems: 'center', gap: 12 }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: theme.colors.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="search" size={28} color={theme.colors.textMuted} />
              </View>
              <Txt variant="h2" style={{ textAlign: 'center' }}>{t('search.noneTitle', { q })}</Txt>
              <Txt muted size={14} style={{ textAlign: 'center' }}>{t('search.noneBody')}</Txt>
              {user?.role === 'owner' ? <Btn title={t('search.postCta')} icon="plus" onPress={() => navigation.navigate('PostJob', { section })} style={{ marginTop: 6 }} /> : null}
            </View>
          ) : <Empty text={ikram ? t('ikram.empty') : t('services.empty')} />}
        />
      )}

      {user?.role === 'owner' && (
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, backgroundColor: '#FFFFFF', alignItems: wide ? 'center' : 'stretch' }}>
          <Btn title={ikram ? t('ikram.newRequest') : t('services.newRequest')} icon="plus" onPress={() => navigation.navigate('PostJob', { section })} style={{ minHeight: 56, ...(wide ? { width: '100%', maxWidth: 420 } : null) }} />
        </View>
      )}

      <Sheet open={showFilter} onClose={() => setShowFilter(false)} title={t('search.filters')}
        footer={<Btn title={t('search.apply')} onPress={() => setShowFilter(false)} />}>
        <Txt bold size={14} style={{ marginBottom: 10 }}>{t('search.sortBy')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
          {SORTS.map((s) => (
            <Chip key={s} label={t(`search.sort.${s}`)} on={(sort || (km ? 'near' : 'new')) === s} onPress={() => setSort(s)} />
          ))}
        </View>
        <Txt bold size={14} style={{ marginBottom: 10 }}>{t('search.distance')}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {DISTANCES.map((d) => (
            <Chip key={d} label={d ? t('common.nearbyKm', { km: fmtNum(d) }) : t('search.anywhere')} on={km === d} onPress={() => setKm(d)} />
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}
