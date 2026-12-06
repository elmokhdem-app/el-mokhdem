// App.js : التنقل (Stack + Tab) بالعربية ومن اليمين لليسار
import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, I18nManager, Platform } from 'react-native';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createStackNavigator, TransitionPresets, CardStyleInterpolators } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import { SessionProvider, useSession } from './components/Session';
import { AlertHost } from './components/Alert';
import { getItem } from './services/storage';
import { requestUserPermission } from './services/NotificationService';
import { colors } from './components/ui';
import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen';
import MapScreen from './screens/MapScreen';
import MessagesScreen from './screens/MessagesScreen';
import ProfileScreen from './screens/ProfileScreen';
import SearchScreen from './screens/SearchScreen';
import MyJobsScreen from './screens/MyJobsScreen';
import JobDetailScreen from './screens/JobDetailScreen';
import PostJobScreen from './screens/PostJobScreen';
import SplashScreen from './screens/SplashScreen';
import WelcomeScreen from './screens/WelcomeScreen';
import PhoneScreen from './screens/PhoneScreen';
import OtpScreen from './screens/OtpScreen';
import ApplicantsScreen from './screens/ApplicantsScreen';
import ChatScreen from './screens/ChatScreen';
import IkramScreen from './screens/IkramScreen';
import AdminScreen from './screens/AdminScreen';
import NegotiationScreen from './screens/NegotiationScreen';
import WalletScreen from './screens/WalletScreen';
import DocumentsScreen from './screens/DocumentsScreen';
import IkramOrderScreen from './screens/IkramOrderScreen';
import InvoiceScreen from './screens/InvoiceScreen';
import AssistantScreen from './screens/AssistantScreen';
import PartnerOrdersScreen from './screens/PartnerOrdersScreen';
import MyRatingsScreen from './screens/MyRatingsScreen';
import MaterialsScreen from './screens/MaterialsScreen';
import ShopScreen from './screens/ShopScreen';
import AreaPickerScreen from './screens/AreaPickerScreen';
import { CategoriesProvider } from './components/Categories';
import BottomBar from './components/BottomBar';
import { useViewport, DesktopShell } from './components/layout';
import { theme, fontFor } from './theme/theme';
import { useFonts, Cairo_400Regular, Cairo_500Medium, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold } from '@expo-google-fonts/cairo';
import { I18nProvider, useI18n, dirNow } from './i18n';

if (Platform.OS !== 'web') { I18nManager.allowRTL(true); I18nManager.forceRTL(true); }

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

function MainApp() {
  const { user } = useSession();
  const { t } = useI18n();
  const { wide } = useViewport();
  const admin = user?.role === 'admin';
  return (
    <Tab.Navigator
      tabBar={(props) => <BottomBar {...props} />}
      screenOptions={{ tabBarPosition: 'bottom', headerStyle: { backgroundColor: theme.colors.surface }, headerShadowVisible: false, headerTitleStyle: { fontFamily: fontFor('700'), fontSize: 17, color: theme.colors.text }, headerTintColor: theme.colors.text, headerTitleAlign: 'center' }}>
      {admin ? <Tab.Screen name="Admin" component={AdminScreen} options={{ title: t('tabs.admin'), tabBarLabel: t('tabs.admin') }} /> : null}
      {!admin ? <Tab.Screen name="Search" component={SearchScreen} options={{ title: t('tabs.services'), tabBarLabel: t('tabs.services'), headerShown: false }} /> : null}
      {!admin ? <Tab.Screen name="Ikram" component={IkramScreen} options={{ title: t('tabs.ikram'), tabBarLabel: t('tabs.ikram') }} /> : null}
      {!admin ? <Tab.Screen name="MyJobs" component={MyJobsScreen} options={{ title: t('tabs.myJobs'), tabBarLabel: t('tabs.myJobs') }} /> : null}
      {!admin ? <Tab.Screen name="Messages" component={MessagesScreen} options={{ title: t('tabs.messages'), tabBarLabel: t('tabs.messages') }} /> : null}
      {!admin ? <Tab.Screen name="Map" component={MapScreen} options={{ title: t('tabs.map'), tabBarLabel: t('tabs.map') }} /> : null}
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: t('tabs.profile'), tabBarLabel: t('tabs.profile') }} />
    </Tab.Navigator>
  );
}

const AUTH_ROUTES = ['Splash', 'Welcome', 'Phone', 'Otp', 'Login', 'Register', 'Forgot'];

function Root() {
  const { refresh, user } = useSession();
  const { t, dir } = useI18n();
  const navRef = useNavigationContainerRef();
  const [routeName, setRouteName] = useState(null);
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    (async () => {
      try { if (await getItem('token')) { await refresh(); setLoggedIn(true); requestUserPermission(); } } catch (e) { /* التوكن منتهٍ: يعيد لشاشة الدخول */ }
      setReady(true);
    })();
  }, [refresh]);
  // تغيّر الجلسة يعيد ضبط الشاشة الحالية: دخول -> التطبيق، خروج -> الترحيب
  useEffect(() => { setRouteName(user ? 'MainApp' : 'Splash'); }, [user]);
  if (!ready) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator size="large" color={colors.primary} /></View>;
  const here = routeName || (loggedIn ? 'MainApp' : 'Splash');
  const showRail = !!user && !AUTH_ROUTES.includes(here);
  const goTab = (name) => {
    const nav = navRef.current;
    if (nav && nav.isReady && nav.isReady()) nav.navigate('MainApp', { screen: name });
  };
  return (
    <View style={{ flex: 1, direction: dir }}>
      <NavigationContainer
        key={user ? 'in' : 'out'}
        direction={dir}
        ref={navRef}
        onStateChange={(state) => { const top = state && state.routes[state.index]; if (top && top.name !== routeName) setRouteName(top.name); }}
      >
        <DesktopShell signedIn={showRail} onSelect={goTab}>
        <Stack.Navigator initialRouteName={user ? 'MainApp' : 'Welcome'} screenOptions={{ headerTitleAlign: 'center', headerStyle: { backgroundColor: theme.colors.surface }, headerShadowVisible: false, headerTitleStyle: { fontFamily: fontFor('700'), fontSize: 17 }, headerTintColor: theme.colors.text, cardStyle: { backgroundColor: theme.colors.bg, flex: 1 }, animationEnabled: true, ...TransitionPresets.SlideFromRightIOS }}>
          <Stack.Screen name="Splash" component={SplashScreen} options={{ headerShown: false, cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter, transitionSpec: { open: { animation: 'timing', config: { duration: 320 } }, close: { animation: 'timing', config: { duration: 220 } } } }} />
          <Stack.Screen name="Welcome" component={WelcomeScreen} options={{ headerShown: false, cardStyleInterpolator: CardStyleInterpolators.forFadeFromCenter, transitionSpec: { open: { animation: 'timing', config: { duration: 320 } }, close: { animation: 'timing', config: { duration: 220 } } } }} />
          <Stack.Screen name="Phone" component={PhoneScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Otp" component={OtpScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Login" component={LoginScreen} options={{ title: t('nav.login'), headerShown: false }} />
          <Stack.Screen name="Register" component={RegisterScreen} options={{ title: t('nav.register') }} />
          <Stack.Screen name="Forgot" component={ForgotPasswordScreen} options={{ title: t('forgot.nav') }} />
          <Stack.Screen name="MainApp" component={MainApp} options={{ headerShown: false }} />
          <Stack.Screen name="JobDetail" component={JobDetailScreen} options={{ title: t('detail.title') }} />
          <Stack.Screen name="PostJob" component={PostJobScreen} options={{ title: t('post.title'), headerShown: false, ...TransitionPresets.ModalSlideFromBottomIOS }} />
          <Stack.Screen name="Assistant" component={AssistantScreen} options={{ title: t('ai.title'), ...TransitionPresets.ModalSlideFromBottomIOS }} />
          <Stack.Screen name="Applicants" component={ApplicantsScreen} options={{ title: t('nav.applicants') }} />
          <Stack.Screen name="Negotiation" component={NegotiationScreen} options={{ title: t('nav.negotiation') }} />
          <Stack.Screen name="Wallet" component={WalletScreen} options={{ title: t('nav.wallet') }} />
          <Stack.Screen name="Documents" component={DocumentsScreen} options={{ title: t('nav.documents') }} />
          <Stack.Screen name="IkramOrder" component={IkramOrderScreen} options={{ title: t('nav.ikramOrder') }} />
          <Stack.Screen name="Invoice" component={InvoiceScreen} options={{ title: t('nav.invoice') }} />
          <Stack.Screen name="PartnerOrders" component={PartnerOrdersScreen} options={{ title: t('nav.partner') }} />
          <Stack.Screen name="MyRatings" component={MyRatingsScreen} options={{ title: t('nav.ratings') }} />
          <Stack.Screen name="Materials" component={MaterialsScreen} options={{ title: t('nav.materials') }} />
          <Stack.Screen name="Shop" component={ShopScreen} options={{ title: t('nav.shop') }} />
          <Stack.Screen name="AreaPicker" component={AreaPickerScreen} options={{ title: t('nav.area') }} />
          <Stack.Screen name="Chat" component={ChatScreen} options={({ route }) => ({ title: route.params.otherName })} />
        </Stack.Navigator>
        </DesktopShell>
      </NavigationContainer>
    </View>
  );
}

export default function App() {
  const [fontsReady] = useFonts({ Cairo_400Regular, Cairo_500Medium, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold });
  if (!fontsReady) return <View style={{ flex: 1, backgroundColor: theme.colors.ink }} />;
  return (
    <I18nProvider>
      <SessionProvider><CategoriesProvider><Root /><AlertHost /></CategoriesProvider></SessionProvider>
    </I18nProvider>
  );
}
