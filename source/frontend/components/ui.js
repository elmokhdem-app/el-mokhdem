// components/ui.js : مكوّنات الواجهة المشتركة. كل الشاشات تستخدم هذه فقط،
// فتبديل الشكل يتم من theme/theme.js وهذا الملف، لا من داخل الشاشات.
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, Pressable, ActivityIndicator, StyleSheet, Image, Modal, ScrollView, Animated } from 'react-native';
import { theme, fontFor } from '../theme/theme';
import Icon from './Icon';
export { default as Icon } from './Icon';
import { dirNow, useI18n } from '../i18n';

const c = theme.colors;
const R = theme.radius;
const T = theme.type;

// أسماء قديمة مستخدمة في الشاشات: تبقى وتشير إلى الثيم الجديد
export const colors = {
  primary: c.primary,
  primaryDark: c.primary,
  accent: c.accent,
  bg: c.bg,
  card: c.surface,
  text: c.text,
  muted: c.textMuted,
  border: c.line,
  danger: c.danger,
  ok: c.accent,
};

const VARIANTS = {
  display: { fontSize: T.display, fontWeight: '800', letterSpacing: -0.4 },
  h1: { fontSize: T.h1, fontWeight: '800', letterSpacing: -0.3 },
  h2: { fontSize: T.h2, fontWeight: '700' },
  body: { fontSize: T.body, fontWeight: '400' },
  small: { fontSize: T.small, fontWeight: '400' },
  caption: { fontSize: T.caption, fontWeight: '400' },
};

export const Txt = ({ style, bold, muted, size, variant, tone, ...p }) => {
  const flat = StyleSheet.flatten([
    { color: tone === 'accent' ? c.accent : tone === 'danger' ? c.danger : tone === 'warn' ? c.warn : muted ? c.textMuted : c.text, fontSize: T.body, textAlign: dirNow() === 'rtl' ? 'right' : 'left', writingDirection: dirNow() },
    VARIANTS[variant || 'body'],
    bold && { fontWeight: '700' },
    muted && { color: c.textMuted },
    size ? { fontSize: size } : null,
    style,
  ]);
  const { fontWeight, ...rest } = flat;
  return <Text {...p} style={{ ...rest, fontFamily: fontFor(fontWeight), fontWeight: 'normal', lineHeight: Math.round((rest.fontSize || T.body) * 1.45) }} />;
};

// دخول ناعم للصفحة: شفافية وانزلاق بسيط، بلا قفزات في التخطيط
export const FadeIn = ({ children, style, delay = 0 }) => {
  const [v] = useState(new Animated.Value(0));
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: theme.motion.base, delay, useNativeDriver: true }).start(); }, [v, delay]);
  return <Animated.View style={[{ flex: 1, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }, style]}>{children}</Animated.View>;
};
export const Screen = ({ children, style }) => <View style={[{ flex: 1, backgroundColor: c.bg, direction: dirNow() }, style]}><FadeIn>{children}</FadeIn></View>;

// قسم ببطاقة وعنوان
export const Section = ({ title, children, style, tone }) => (
  <Card style={[{ marginHorizontal: 16, marginVertical: 8, padding: 18 }, tone === 'ikram' ? { backgroundColor: c.ikramSoft } : null, style]}>
    {title ? <Txt variant="h2" style={{ marginBottom: 10, fontSize: 17, color: tone === 'ikram' ? c.ikram : c.text }}>{title}</Txt> : null}
    {children}
  </Card>
);

// صف معلومة: أيقونة، عنوان صغير، قيمة
export const InfoRow = ({ icon, label, value, tone }) => (
  value === undefined || value === null || value === '' ? null : (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      {icon ? <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={17} color={c.textMuted} /></View> : null}
      <View style={{ flex: 1 }}>
        {label ? <Txt muted size={T.caption}>{label}</Txt> : null}
        <Txt tone={tone} style={{ marginTop: 1 }}>{String(value)}</Txt>
      </View>
    </View>
  )
);

// شريط إجراء ثابت أسفل الشاشة
export const ActionBar = ({ children }) => (
  <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 22, gap: 8, backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.line }}>{children}</View>
);

// ضغطة بزر واحد: تغذية راجعة سريعة عند اللمس
export const Press = ({ children, onPress, style, disabled, scale = 0.97, hitSlop = 6, ...p }) => {
  const [down, setDown] = useState(false);
  return (
    <Pressable
      {...p}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      onPress={onPress}
      style={[style, down && !disabled ? { opacity: 0.75, transform: [{ scale }] } : null]}
    >
      {children}
    </Pressable>
  );
};

export const Card = ({ children, style, onPress, flat }) => {
  const body = (
    <View style={[s.card, flat ? { shadowOpacity: 0, elevation: 0, backgroundColor: c.soft } : theme.shadow.card, style]}>{children}</View>
  );
  if (!onPress) return body;
  return <Press onPress={onPress} scale={0.99}>{body}</Press>;
};

export const Btn = ({ title, onPress, kind = 'primary', loading, disabled, style, icon }) => {
  const map = {
    primary: { bg: c.primary, fg: c.onPrimary, border: 'transparent' },
    secondary: { bg: c.soft, fg: c.text, border: 'transparent' },
    ghost: { bg: 'transparent', fg: c.text, border: c.line },
    danger: { bg: c.dangerSoft, fg: c.danger, border: 'transparent' },
    accent: { bg: c.accent, fg: '#FFFFFF', border: 'transparent' },
    ok: { bg: c.accent, fg: '#FFFFFF', border: 'transparent' },
  };
  const v = map[kind] || map.primary;
  return (
    <Press onPress={onPress} disabled={disabled || loading} scale={0.98} style={[s.btn, { backgroundColor: v.bg, borderWidth: kind === 'ghost' ? 1 : 0, borderColor: v.border }, disabled && { opacity: 0.4 }, style]}>
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {icon ? <Icon name={icon} size={20} color={v.fg} /> : null}
          <Txt style={{ color: v.fg, fontSize: T.body, fontFamily: fontFor('700') }}>{title}</Txt>
        </View>
      )}
    </Press>
  );
};

export const Field = ({ label, style, multiline, icon, hint, ...p }) => {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Txt muted size={T.small} style={{ marginBottom: 6, fontWeight: '600' }}>{label}</Txt> : null}
      <View style={[s.fieldWrap, focus && { backgroundColor: '#FFFFFF', borderColor: c.text }, multiline && { height: 108, alignItems: 'flex-start' }]}>
        {icon ? <Icon name={icon} size={20} color={c.textMuted} /> : null}
        <TextInput
          {...p}
          multiline={multiline}
          onFocus={(e) => { setFocus(true); p.onFocus && p.onFocus(e); }}
          onBlur={(e) => { setFocus(false); p.onBlur && p.onBlur(e); }}
          placeholderTextColor="#9A9AA0"
          style={[{ flex: 1, textAlign: dirNow() === 'rtl' ? 'right' : 'left', writingDirection: dirNow(), fontSize: T.body, fontFamily: fontFor('400'), color: c.text, paddingVertical: 0 }, multiline && { height: 96, textAlignVertical: 'top', paddingTop: 10 }, style]}
        />
      </View>
      {hint ? <Txt muted size={T.caption} style={{ marginTop: 6 }}>{hint}</Txt> : null}
    </View>
  );
};

const STATUS = {
  open: [c.accent, c.accentSoft],
  assigned: [c.text, c.soft],
  completed: [c.textMuted, c.soft],
  cancelled: [c.textMuted, c.soft],
  pending: [c.warn, c.warnSoft],
  accepted: [c.accent, c.accentSoft],
  rejected: [c.textMuted, c.soft],
};
export const Badge = ({ status }) => {
  const { t } = useI18n();
  const [fg, bg] = STATUS[status] || [c.textMuted, c.soft];
  const label = t(`status.${status}`) !== `status.${status}` ? t(`status.${status}`) : status;
  return (
    <View style={{ backgroundColor: bg, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <Txt style={{ color: fg, fontSize: T.caption, fontFamily: fontFor('700') }}>{label}</Txt>
    </View>
  );
};

export const Chip = ({ label, on, onPress, icon }) => (
  <Press onPress={onPress} scale={0.96}>
    <View style={[s.chip, on ? { backgroundColor: c.text, borderColor: c.text } : { backgroundColor: c.bg, borderColor: c.line }]}>
      {icon ? <Icon name={icon} size={16} color={on ? '#FFFFFF' : c.text} /> : null}
      <Txt style={{ color: on ? '#FFFFFF' : c.text, fontSize: T.small, fontWeight: on ? '700' : '500' }}>{label}</Txt>
    </View>
  </Press>
);

export const SectionTitle = ({ children, action, onAction }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 10 }}>
    <Txt variant="h2">{children}</Txt>
    {action ? <Press onPress={onAction}><Txt size={T.small} bold style={{ color: c.textMuted }}>{action}</Txt></Press> : null}
  </View>
);

export const Divider = ({ style }) => <View style={[{ height: 1, backgroundColor: c.line }, style]} />;

export const Stars = ({ value = 0, onChange, size = 30 }) => (
  <View style={{ flexDirection: 'row', gap: 6 }}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Press key={n} disabled={!onChange} onPress={() => onChange && onChange(n)} scale={0.9}>
        <Icon name="star" size={size} color={n <= value ? '#F2B01E' : '#D8D8DC'} />
      </Press>
    ))}
  </View>
);

// هيكل تحميل للقوائم: نفس شكل البطاقة بلا نص
export const Skeleton = ({ w = '100%', h = 14, r = 8, style }) => {
  const [pulse] = useState(new Animated.Value(0.55));
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0.55, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[{ width: w, height: h, borderRadius: r, backgroundColor: c.soft2, opacity: pulse }, style]} />;
};

export const SkeletonList = ({ rows = 4 }) => (
  <View style={{ paddingTop: 6 }}>
    {Array.from({ length: rows }).map((_, i) => (
      <View key={i} style={{ backgroundColor: c.surface, borderRadius: R.lg, marginHorizontal: 16, marginVertical: 6, padding: 16, ...theme.shadow.card }}>
        <Skeleton w="62%" h={18} />
        <Skeleton w="38%" h={12} style={{ marginTop: 10 }} />
        <Skeleton w="30%" h={18} style={{ marginTop: 14 }} />
      </View>
    ))}
  </View>
);

export const Empty = ({ text, title, icon = 'briefcase', mascot = 'patient', children, style }) => (
  <View style={[{ paddingVertical: 48, paddingHorizontal: 32, alignItems: 'center', gap: 10 }, style]}>
    {mascot
      ? <Image source={{ uri: `/mascot/${mascot}.svg` }} style={{ width: 84, height: 84 }} resizeMode="contain" />
      : <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={26} color={c.textMuted} />
        </View>}
    {title ? <Txt variant="h2" style={{ textAlign: 'center' }}>{title}</Txt> : null}
    {text ? <Txt muted style={{ textAlign: 'center', maxWidth: 420 }}>{text}</Txt> : null}
    {children ? <View style={{ marginTop: 8, alignItems: 'center', gap: 8, width: '100%' }}>{children}</View> : null}
  </View>
);

export const Avatar = ({ name = '', photo = '', size = 44 }) => (
  photo
    ? <Image source={{ uri: photo }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.soft }} />
    : <View accessibilityLabel={name || ''} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="user" size={Math.round(size * 0.52)} color={c.textMuted} />
      </View>
);

// شيت من الأسفل: كل الاختيارات (تاريخ، وقت، مكان، كمية) تُفتح هكذا
export const Sheet = ({ open, onClose, title, children, footer }) => (
  <Modal visible={!!open} transparent animationType="slide" onRequestClose={onClose}>
    <Press onPress={onClose} scale={1} style={{ flex: 1, backgroundColor: c.overlay, justifyContent: 'flex-end' }}>
      <Press onPress={() => {}} scale={1} style={{ backgroundColor: c.surface, borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl, paddingTop: 10, maxHeight: '88%' }}>
        <View style={{ alignItems: 'center', paddingVertical: 6 }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: c.soft2 }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 8 }}>
          <Txt variant="h2">{title}</Txt>
          <Press onPress={onClose} scale={0.9} accessibilityLabel="close" style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={18} />
          </Press>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
        {footer ? <View style={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 26, borderTopWidth: 1, borderTopColor: c.line }}>{footer}</View> : null}
      </Press>
    </Press>
  </Modal>
);

// صف اختيار: عنوان، قيمة، سهم، ويفتح شيت
export const PickerRow = ({ label, value, placeholder, onPress, icon }) => (
  <Press onPress={onPress} scale={0.99} style={{ marginBottom: 14 }}>
    {label ? <Txt muted size={T.small} style={{ marginBottom: 6, fontWeight: '600' }}>{label}</Txt> : null}
    <View style={[s.fieldWrap, { justifyContent: 'space-between' }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        {icon ? <Icon name={icon} size={20} color={c.text} /> : null}
        <Txt style={{ flex: 1 }} tone={value ? undefined : 'muted'} numberOfLines={1}>{value || placeholder}</Txt>
      </View>
      <Icon name="chevron" size={18} color={c.textMuted} />
    </View>
  </Press>
);

const TIER_STYLE = { bronze: ['tier.bronze', '#B07A3E'], gold: ['tier.gold', '#C9A227'], cup: ['tier.cup', '#8E6BD1'] };
export const TierBadge = ({ tier }) => {
  const { t } = useI18n();
  if (!tier || !tier.tier) return null;
  const st = TIER_STYLE[tier.tier] || [];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.soft, borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: st[1] }} />
      <Txt bold size={T.caption}>{st[0] ? t(st[0]) : ''} · {tier.label}</Txt>
    </View>
  );
};

const s = StyleSheet.create({
  card: { backgroundColor: c.surface, borderRadius: R.lg, padding: 16, marginHorizontal: 16, marginVertical: 6, borderWidth: 1, borderColor: c.line },
  btn: { borderRadius: R.md, minHeight: 52, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  fieldWrap: { backgroundColor: c.soft, borderRadius: R.md, borderWidth: 1, borderColor: c.soft, minHeight: 52, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, minHeight: 38, borderRadius: R.pill, borderWidth: 1 },
});


// مبدّل اللغة: شريحة واحدة في شاشة الدخول وحسابي
export const LanguageSwitch = ({ style }) => {
  const { lang, setLang, t } = useI18n();
  return (
    <View style={[{ flexDirection: dirNow() === 'rtl' ? 'row' : 'row-reverse', gap: 8 }, style]}>
      {[['ar', t('lang.arabic')], ['en', t('lang.english')]].map(([code, label]) => (
        <Press key={code} onPress={() => setLang(code)} scale={0.96}>
          <View style={[s.chip, { borderColor: lang === code ? c.text : c.line, backgroundColor: lang === code ? c.text : c.bg }]}>
            <Txt style={{ color: lang === code ? '#FFFFFF' : c.text, fontSize: T.small, fontWeight: '600' }}>{label}</Txt>
          </View>
        </Press>
      ))}
    </View>
  );
};
