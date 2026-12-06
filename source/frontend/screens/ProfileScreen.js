// screens/ProfileScreen.js : الملف الشخصي والتقييمات وتسجيل الخروج
import React, { useState, useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { Alert } from '../components/Alert';
import api, { errMsg } from '../services/api';
import * as ImagePicker from 'expo-image-picker';
import { useSession } from '../components/Session';
import { Screen, Txt, Card, Field, Btn, Stars, TierBadge, Avatar, LanguageSwitch } from '../components/ui';
import { useI18n } from '../i18n';
import { CONTENT_MAX } from '../components/layout';
import { useCategories } from '../components/Categories';
import { Chip } from './PostJobScreen';

export default function ProfileScreen({ navigation }) {
  const { user, refresh, signOut } = useSession();
  const { t, fmtNum } = useI18n();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const { categories, load } = useCategories();
  const [mine, setMine] = useState([]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (user?.categories) setMine(user.categories); }, [user]);
  const toggleCat = async (id) => { const next = mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id]; setMine(next); try { await api.put('/profile', { categories: next }); await refresh(); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); } };
  useEffect(() => { if (user) { setName(user.name); setEmail(user.email); } }, [user]);

  const save = async () => {
    try { await api.put('/profile', { name, email }); await refresh(); Alert.alert(t('common.done'), t('profile.saved')); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); }
  };
  // الخروج: الجلسة تُمسح، والتطبيق يعيد بناء المكدس على شاشة الترحيب (App.js)
  const logout = async () => { await signOut(); };
  const pickPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm && perm.granted === false) return Alert.alert(t('common.error'), t('profile.photoPermission'));
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions ? ImagePicker.MediaTypeOptions.Images : 'images', allowsEditing: true, aspect: [1, 1], quality: 0.4, base64: true });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      const a = res.assets[0];
      const data = `data:${a.mimeType || 'image/jpeg'};base64,${a.base64}`;
      await api.put('/profile', { photo: data });
      await refresh();
      Alert.alert(t('common.done'), t('profile.photoSaved'));
    } catch (e) { Alert.alert(t('profile.photoFailed'), errMsg(e)); }
  };
  const removePhoto = async () => { try { await api.put('/profile', { photo: '' }); await refresh(); } catch (e) { Alert.alert(t('common.error'), errMsg(e)); } };

  if (!user) return <Screen />;
  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingVertical: 12, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' }}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Avatar name={user.name} photo={user.photo} size={52} />
            <View style={{ flex: 1 }}>
              <Txt bold size={20}>{user.name}</Txt>
              <Txt muted>{t(user.role === 'owner' ? 'profile.owner' : user.role === 'worker' ? 'profile.worker' : 'profile.admin')}</Txt>
            </View>
          </View>
          <View style={{ marginTop: 8 }}><TierBadge tier={user.tier} /></View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <Btn title={user.photo ? t('profile.changePhoto') : t('profile.addPhoto')} kind="ghost" onPress={pickPhoto} style={{ flex: 1 }} />
            {user.photo ? <Btn title={t('profile.removePhoto')} kind="ghost" onPress={removePhoto} style={{ flex: 1 }} /> : null}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <Stars value={Math.round(user.ratingAverage || 0)} size={20} />
            <Txt muted size={13}>{user.ratingCount ? t('profile.ratingsCount', { avg: fmtNum(user.ratingAverage), n: fmtNum(user.ratingCount) }) : t('profile.noRatings')}</Txt>
          </View>
        </Card>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt bold>{t('profile.language')}</Txt>
            <LanguageSwitch />
          </View>
        </Card>
        {user.role !== 'admin' ? (
          <Card>
            <Txt bold>{t('profile.area')}</Txt>
            <Txt muted size={12} style={{ marginTop: 4 }}>{user.areaId ? t('profile.areaSet') : t('profile.areaUnset')}</Txt>
            <Btn title={user.areaId ? t('profile.changeArea') : t('profile.chooseArea')} kind="ghost" onPress={() => navigation.navigate('AreaPicker', { govId: user.governorateId, areaId: user.areaId })} />
          </Card>
        ) : null}
        {user.role === 'owner' ? (
          <Card>
            <Txt bold>مواد ومحلات</Txt>
            <Txt muted size={12} style={{ marginTop: 4 }}>أسمنت، رمل، حديد، وكل ما تبيعه المحلات المعتمدة بسعرها المعلن.</Txt>
            <Btn title="تصفح مواد المحلات" onPress={() => navigation.navigate('Materials')} />
          </Card>
        ) : null}
        {user.role === 'worker' ? (
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Txt bold>محفظتي</Txt><Txt bold size={18} style={{ color: user.walletBalance > 0 ? '#2E8B57' : '#C0392B' }}>{user.walletBalance} ج.م</Txt>
            </View>
            <Btn title="المحفظة وسجل الحركات" kind="ghost" onPress={() => navigation.navigate('Wallet')} />
            <Btn title="مستنداتي والتحقق" kind="ghost" onPress={() => navigation.navigate('Documents')} />
            <Btn title="تقييماتي والصنعات" kind="ghost" onPress={() => navigation.navigate('MyRatings')} />
            <Btn title="محل مواد (بيع موادك)" kind="ghost" onPress={() => navigation.navigate('Shop')} />
          </Card>
        ) : null}
        {user.role === 'worker' ? (
          <Card>
            <Txt bold>الخدمات التي أقدمها</Txt>
            <Txt muted size={12} style={{ marginBottom: 8 }}>تظهر لك الطلبات المطابقة لها أولا</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {categories.filter((c) => (c.section || 'services') === 'services').map((c) => <Chip key={c.id} label={c.name.ar} on={mine.includes(c.id)} onPress={() => toggleCat(c.id)} />)}
            </View>
          </Card>
        ) : null}
        <Card>
          <Field label="الاسم" value={name} onChangeText={setName} />
          <Field label="البريد الإلكتروني" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <Btn title="حفظ" onPress={save} />
          <Btn title="تسجيل الخروج" kind="ghost" onPress={logout} />
        </Card>
      </ScrollView>
    </Screen>
  );
}
