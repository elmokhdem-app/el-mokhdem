// screens/ChatScreen.js : محادثة داخل طلب
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, FlatList, TextInput } from 'react-native';
import api from '../services/api';
import { useSession } from '../components/Session';
import { useI18n } from '../i18n';
import { theme, fontFor } from '../theme/theme';
import { Screen, Txt, Press, Icon, Empty } from '../components/ui';

const c = theme.colors;
export default function ChatScreen({ route }) {
  const { jobId, otherId } = route.params;
  const { user } = useSession();
  const { t, dir } = useI18n();
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const listRef = useRef(null);

  const load = useCallback(async () => {
    try { const { data } = await api.get(`/jobs/${jobId}/messages`, { params: { with: otherId } }); setMsgs(data.messages); } catch (e) { /* يحاول لاحقا */ }
  }, [jobId, otherId]);
  useEffect(() => { load(); const i = setInterval(load, 5000); return () => clearInterval(i); }, [load]);

  const send = async () => {
    const content = text.trim(); if (!content) return;
    setText('');
    try { await api.post('/messages', { receiverId: otherId, jobId, content }); await load(); } catch (e) { setText(content); }
  };

  return (
    <Screen style={{ backgroundColor: c.soft }}>
      <FlatList ref={listRef} data={msgs} keyExtractor={(m) => m._id} contentContainerStyle={{ padding: 14, flexGrow: 1, width: '100%', maxWidth: 860, alignSelf: 'center' }}
        ListEmptyComponent={<Empty text={t('chat.empty')} />}
        renderItem={({ item }) => {
          const mine = item.senderId === String(user?._id);
          return (
            <View style={{ alignSelf: mine ? 'flex-start' : 'flex-end', maxWidth: '80%', marginVertical: 3, backgroundColor: mine ? c.ink : '#fff', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, ...(mine ? {} : theme.shadow.card) }}>
              <Txt style={{ color: mine ? '#fff' : c.text }}>{item.content}</Txt>
            </View>
          );
        }} />
      <View style={{ flexDirection: 'row', padding: 10, paddingBottom: 14, gap: 8, backgroundColor: '#fff', borderTopWidth: 1, borderColor: c.line, alignItems: 'center' }}>
        <TextInput value={text} onChangeText={setText} placeholder={t('chat.ph')} placeholderTextColor={c.textMuted} onSubmitEditing={send}
          style={{ flex: 1, backgroundColor: c.soft, borderRadius: 24, paddingHorizontal: 16, minHeight: 46, fontFamily: fontFor('500'), fontSize: 16, textAlign: dir === 'rtl' ? 'right' : 'left', outlineStyle: 'none' }} />
        <Press onPress={send} disabled={!text.trim()} style={{ backgroundColor: c.accent, width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', opacity: text.trim() ? 1 : 0.4 }}>
          <Icon name="forward" size={20} color="#fff" style={{ transform: [{ scaleX: dir === 'rtl' ? -1 : 1 }] }} />
        </Press>
      </View>
    </Screen>
  );
}
