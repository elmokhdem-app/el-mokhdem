// components/Alert.js : تنبيه يظهر فعلاً على الويب.
// Alert.alert في react-native-web لا يعرض شيئًا، فكانت أخطاء التحقق ورسائل الفشل تبدو كزر معطّل.
// هنا نافذة داخل التطبيق على الويب، ونُبقي Alert.alert الأصلي على أندرويد/آيفون.
import React, { useEffect, useState } from 'react';
import { Alert as RNAlert, Modal, Platform, StyleSheet, View } from 'react-native';
import { Btn, Txt } from './ui';
import { theme } from '../theme/theme';
import { dirNow } from '../i18n';

const OK = 'حسناً';

let current = null;
let backlog = [];
const subs = new Set();

function publish() {
  subs.forEach((fn) => { try { fn(current); } catch (e) { /* التنبيه لا يكسر الشاشة */ } });
}

function normalize(title, message, buttons) {
  const list = Array.isArray(buttons) && buttons.length ? buttons.filter(Boolean) : [{ text: OK }];
  return {
    title: title == null ? '' : String(title),
    message: message == null ? '' : String(message),
    buttons: list.map((b) => ({ text: b.text || OK, style: b.style || 'default', onPress: b.onPress })),
  };
}

// نفس توقيع Alert.alert: (العنوان، الرسالة، أزرار اختيارية)
export function showAlert(title, message, buttons) {
  if (Platform.OS !== 'web') { RNAlert.alert(title, message, buttons); return; }
  const next = normalize(title, message, buttons);
  if (current) { backlog.push(next); return; } // لا نستبدل تنبيهًا معروضًا
  current = next;
  publish();
}

export const Alert = { alert: showAlert };

function dismiss(btn) {
  current = backlog.shift() || null;
  publish();
  if (btn && typeof btn.onPress === 'function') { try { btn.onPress(); } catch (e) { /* لا شيء */ } }
}

export function AlertHost() {
  const [state, setState] = useState(current);
  useEffect(() => {
    const fn = (s) => setState(s);
    subs.add(fn);
    setState(current);
    return () => { subs.delete(fn); };
  }, []);
  if (Platform.OS !== 'web' || !state) return null;
  const rtl = dirNow() === 'rtl';
  const align = { textAlign: rtl ? 'right' : 'left', writingDirection: rtl ? 'rtl' : 'ltr' };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => dismiss(state.buttons[0])}>
      <View style={s.backdrop}>
        <View style={[s.card, { direction: rtl ? 'rtl' : 'ltr' }]}>
          {state.title ? <Txt variant="h2" style={[{ fontSize: 18, marginBottom: 8 }, align]}>{state.title}</Txt> : null}
          {state.message ? <Txt muted style={[{ fontSize: 15, lineHeight: 24, marginBottom: 18 }, align]}>{state.message}</Txt> : null}
          <View style={{ gap: 8 }}>
            {state.buttons.map((b, i) => (
              <Btn
                key={i}
                title={b.text}
                kind={b.style === 'cancel' ? 'secondary' : b.style === 'destructive' ? 'danger' : 'primary'}
                onPress={() => dismiss(b)}
              />
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: theme.colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, backgroundColor: theme.colors.surface, borderRadius: theme.radius.lg, padding: 22, ...theme.shadow.float },
});

export default Alert;
