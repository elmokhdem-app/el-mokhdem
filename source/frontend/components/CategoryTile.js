// components/CategoryTile.js : بلاطة تصنيف واحدة (أيقونة + اسم) تُستخدم في الخدمات ونموذج الطلب.
import React from 'react';
import { View } from 'react-native';
import { Txt, Press } from './ui';
import Icon, { categoryIcon } from './Icon';
import { theme } from '../theme/theme';
import { useI18n } from '../i18n';

const c = theme.colors;

export default function CategoryTile({ category, on, onPress, size = 74 }) {
  const { loc } = useI18n();
  return (
    <Press onPress={onPress} scale={0.94} style={{ width: 92, alignItems: 'center', gap: 8, paddingVertical: 4 }}>
      <View style={{
        width: size, height: size, borderRadius: 24,
        backgroundColor: on ? c.text : c.soft,
        alignItems: 'center', justifyContent: 'center',
      }}>
        <Icon name={categoryIcon(category.id, category.name.ar)} size={28} color={on ? '#FFFFFF' : c.text} />
      </View>
      <Txt size={12} numberOfLines={2} style={{ textAlign: 'center', fontWeight: on ? '700' : '500', width: 92, lineHeight: 16, height: 32 }}>{loc(category.name)}</Txt>
    </Press>
  );
}
