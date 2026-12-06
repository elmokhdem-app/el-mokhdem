// components/RateSheet.js : شيت التقييم بعد انتهاء المهمة.
// صورة مقدم الخدمة واسمه ووسامه، نجوم كبيرة ووصف يتغير مع كل نجمة،
// وسوم سريعة تتغير مع النجوم (إيجابية 4-5 / سلبية 1-3)، تعليق اختياري، ثم شاشة شكر.
import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import { Sheet, Btn, Txt, Field, Press, Icon, Avatar, TierBadge, Chip } from './ui';
import { theme } from '../theme/theme';
import { useI18n } from '../i18n';
import { tagsFor, labelKey, cleanTags } from '../services/ratingTags';

export default function RateSheet({ open, onClose, ratee = null, tradeName = '', onSend }) {
  const { t, fmtNum } = useI18n();
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open) { setScore(0); setPicked([]); setComment(''); setError(''); setBusy(false); setDone(false); }
  }, [open]);

  const toggle = (tag) => setPicked((p) => (p.includes(tag) ? p.filter((x) => x !== tag) : [...p, tag]));
  const tags = score ? tagsFor(score) : [];
  const label = score ? t(labelKey(score)) : t('rate.tapStars');
  const avg = ratee && ratee.ratingAverage != null ? fmtNum(ratee.ratingAverage) : null;
  const count = ratee && ratee.ratingCount ? fmtNum(ratee.ratingCount) : null;

  const send = async () => {
    if (!score) return;
    setBusy(true); setError('');
    try {
      await onSend({ score, tags: cleanTags(picked, score), comment: comment.trim() });
      setDone(true);
    } catch (e) {
      setError(t('rate.failed'));
    } finally { setBusy(false); }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={done ? t('rate.thanksTitle') : t('rate.title')}
      footer={done
        ? <Btn title={t('rate.close')} onPress={onClose} />
        : <Btn title={t('rate.send')} disabled={!score} loading={busy} onPress={send} />}
    >
      {done ? (
        <View style={{ alignItems: 'center', paddingVertical: 18, gap: 10 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: theme.colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={36} color={theme.colors.brandDeep} />
          </View>
          <Txt variant="h2" style={{ textAlign: 'center' }}>{t('rate.thanks')}</Txt>
          <Txt muted size={14} style={{ textAlign: 'center' }}>{t('rate.thanksBody')}</Txt>
          <Txt muted size={12} style={{ textAlign: 'center', marginTop: 6 }}>{t('rate.final')}</Txt>
        </View>
      ) : (
        <View>
          {ratee ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.soft, borderRadius: 18, padding: 14, marginBottom: 18 }}>
              <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
                <Avatar name={ratee.name} photo={ratee.photo} size={50} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Txt bold size={16} numberOfLines={1}>{ratee.name || '—'}</Txt>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon name="star" size={13} color="#F2B01E" />
                  <Txt size={12} muted>{avg ? `${avg}${count ? ` (${count})` : ''}` : t('rate.newProvider')}</Txt>
                  {tradeName ? <Txt size={12} muted numberOfLines={1}>· {tradeName}</Txt> : null}
                </View>
                {ratee.tier ? <TierBadge tier={ratee.tier} /> : null}
              </View>
            </View>
          ) : null}

          <View style={{ alignItems: 'center', gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Press key={n} onPress={() => setScore(n)} scale={0.85} accessibilityLabel={`${n}`}>
                  <Icon name="star" size={44} color={n <= score ? '#F2B01E' : '#DCDCE0'} />
                </Press>
              ))}
            </View>
            <Txt bold size={15} style={{ color: score ? theme.colors.brandDeep : theme.colors.textMuted }}>{label}</Txt>
          </View>

          {score ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 18, justifyContent: 'center' }}>
              {tags.map((tag) => (
                <Chip key={tag} label={t(`rate.tag.${tag}`)} on={picked.includes(tag)} onPress={() => toggle(tag)} />
              ))}
            </View>
          ) : null}

          <View style={{ marginTop: 18 }}>
            <Field value={comment} onChangeText={setComment} placeholder={t('rate.commentPh')} multiline style={{ minHeight: 84 }} />
          </View>
          {error ? <Txt tone="danger" size={13} style={{ marginTop: 8 }}>{error}</Txt> : null}
          <Txt muted size={11} style={{ marginTop: 10, lineHeight: 17 }}>{t('rate.final')}</Txt>
        </View>
      )}
    </Sheet>
  );
}
