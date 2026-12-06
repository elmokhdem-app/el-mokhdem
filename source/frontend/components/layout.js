// components/layout.js : قياسات الشاشة وتأطير المحتوى.
// الهاتف كما هو تماما؛ كل ما في هذا الملف يعمل من 1024 بكسل وأعلى فقط.
import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { theme } from '../theme/theme';

export const BREAK = { tablet: 768, wide: 1024, xl: 1360 };
export const CONTENT_MAX = 1180;
export const RAIL_WIDTH = 232;

// wide: سطح المكتب، columns: عدد أعمدة الشبكة
export function useViewport() {
  const { width, height } = useWindowDimensions();
  const wide = width >= BREAK.wide;
  const columns = width >= BREAK.xl ? 3 : wide ? 2 : 1;
  return { width, height, wide, columns };
}

// إطار المحتوى: عمود بعرض مقروء في وسط الشاشة، وخلفية هادئة حوله
export const ContentFrame = ({ children }) => {
  const { wide } = useViewport();
  if (!wide) return children;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.soft, alignItems: 'center' }}>
      <View style={{ flex: 1, width: '100%', maxWidth: CONTENT_MAX, backgroundColor: theme.colors.bg, borderLeftWidth: 1, borderRightWidth: 1, borderColor: theme.colors.line }}>
        {children}
      </View>
    </View>
  );
};
