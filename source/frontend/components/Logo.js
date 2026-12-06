// components/Logo.js : علامة المخدَم. الصور من assets/brand (SVG أصلها + PNGs).
// variant: 'mark' | 'full' | 'mono'
// الشعار النصي متغيّر من i18n (brand.latin) فتصحيح الإملاء سطر واحد.
import React from 'react';
import { View, Image, Text } from 'react-native';
import { theme } from '../theme/theme';
import { useI18n, dirNow } from '../i18n';

const MARK = require('../assets/brand/mark-512.png');
const MONO = require('../assets/brand/mark-mono-black-512.png');

// كلمة العلامة: الجزء الأول بلون النص، والجزء الأخير بتيل العلامة
export const Wordmark = ({ size = 30, inverted = false, color }) => {
  const { t } = useI18n();
  const word = t('brand.latin');
  const base = color || (inverted ? '#FFFFFF' : theme.colors.text);
  const arabic = /[؀-ۿ]/.test(word);
  // الاسم العربي يُكتب كلمة واحدة بلون واحد؛ تقسيم الحروف على لونين خاص باللاتيني فقط
  if (arabic) {
    return <Text style={{ fontSize: size, fontWeight: '800', color: base, writingDirection: 'rtl', textAlign: 'center' }}>{word}</Text>;
  }
  const head = word.slice(0, 3);
  const tail = word.slice(3);
  return (
    <Text style={{ fontSize: size, fontWeight: '800', letterSpacing: -0.5, color: base, writingDirection: 'ltr', textAlign: 'center' }}>
      {head}<Text style={{ color: theme.colors.brandTeal }}>{tail}</Text>
    </Text>
  );
};

export default function Logo({ size = 72, variant = 'mark', inverted = false, mono = false, style }) {
  if (variant === 'full') {
    return (
      <View style={[{ alignItems: 'center', gap: size * 0.16 }, style]}>
        <Logo size={size} inverted={inverted} mono={mono} />
        <Wordmark size={size * 0.34} inverted={inverted} />
      </View>
    );
  }
  const useMono = mono || variant === 'mono';
  return (
    <Image
      source={useMono ? MONO : MARK}
      style={[{ width: size, height: size }, useMono && { tintColor: inverted ? '#FFFFFF' : theme.colors.text }, style]}
      resizeMode="contain"
    />
  );
}
