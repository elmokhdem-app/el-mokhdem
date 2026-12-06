// screens/SplashScreen.js : شاشة البداية. شعار + اسم + سطر تعريفي + تحميل حقيقي، ثم نمضي.
import React, { useEffect, useRef, useState } from 'react';
import { View, Animated, Easing } from 'react-native';
import { Txt, colors } from '../components/ui';
import Logo, { Wordmark } from '../components/Logo';
import { useI18n } from '../i18n';
import { theme } from '../theme/theme';

export default function SplashScreen({ navigation }) {
  const { t } = useI18n();
  const [progress] = useState(new Animated.Value(0));
  const done = useRef(false);

  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 1300, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    const timer = setTimeout(() => {
      if (done.current) return;
      done.current = true;
      navigation.replace('Welcome');
    }, 1450);
    return () => clearTimeout(timer);
  }, [navigation, progress]);

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['8%', '100%'] });

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.ink, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <Logo size={120} />
      <View style={{ marginTop: 18 }}><Wordmark size={38} inverted /></View>
      <Txt size={14} style={{ color: '#9A9AA0', marginTop: 8, textAlign: 'center' }}>{t('entry.tagline')}</Txt>
      <View style={{ position: 'absolute', bottom: 90, width: '56%', height: 4, borderRadius: 2, backgroundColor: '#1B2224', overflow: 'hidden' }}>
        <Animated.View style={{ width, height: 4, borderRadius: 2, backgroundColor: theme.colors.brandTeal }} />
      </View>
      <Txt size={12} style={{ position: 'absolute', bottom: 60, color: '#6E6E73' }}>{t('entry.loading')}</Txt>
    </View>
  );
}
