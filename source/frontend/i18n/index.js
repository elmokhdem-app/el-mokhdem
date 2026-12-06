// i18n/index.js : طبقة الترجمة الوحيدة. لا نصوص عربية أو إنجليزية داخل الشاشات بعد الآن.
// الاستخدام: const { t, lang, setLang, dir, loc, fmtDate, fmtMoney } = useI18n();
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager } from 'react-native';
import { getItem, setItem } from '../services/storage';
import ar from './ar';
import en from './en';
import { FIELD_LABELS, OPTION_LABELS } from './fields.en';

const DICTS = { ar, en };
const LANG_KEY = 'lang';

// اتجاه الواجهة الحالي (يقرأه المكوّنات المشتركة بلا hook)
let currentDir = 'rtl';
export const dirNow = () => currentDir;

const interpolate = (s, vars) => String(s).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m));

const I18nCtx = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState('ar');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const saved = await getItem(LANG_KEY);
        if (saved === 'ar' || saved === 'en') setLangState(saved);
      } catch (e) { /* الافتراضي عربي */ }
      setReady(true);
    })();
  }, []);

  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    currentDir = dir;
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = lang;
      document.documentElement.dir = dir;
    }
  }, [dir, lang]);

  const setLang = useCallback(async (next) => {
    if (next !== 'ar' && next !== 'en') return;
    setLangState(next);
    try { await setItem(LANG_KEY, next); } catch (e) { /* يبقى في الجلسة */ }
  }, []);

  const t = useCallback((key, vars) => {
    const dict = DICTS[lang] || DICTS.ar;
    const raw = dict[key] !== undefined ? dict[key] : (DICTS.ar[key] !== undefined ? DICTS.ar[key] : key);
    return interpolate(raw, vars);
  }, [lang]);

  // نص من قاعدة البيانات: يستخدم الترجمة إن وُجدت وإلا يقع على العربية
  const loc = useCallback((obj, fallback = '') => {
    if (obj === null || obj === undefined) return fallback;
    if (typeof obj === 'string') return obj;
    return obj[lang] || obj.ar || obj.en || fallback;
  }, [lang]);

  const locField = useCallback((field) => {
    const label = loc(field?.label);
    if (lang === 'en') return FIELD_LABELS[field?.key] || label;
    return label;
  }, [lang, loc]);

  const locOption = useCallback((option) => {
    const label = loc(option?.label);
    if (lang === 'en') return OPTION_LABELS[option?.value] || label;
    return label;
  }, [lang, loc]);

  const numberFormat = useMemo(() => new Intl.NumberFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-EG'), [lang]);
  const fmtNum = useCallback((n) => (n === null || n === undefined || n === '' || isNaN(Number(n)) ? '' : numberFormat.format(Number(n))), [numberFormat]);

  const fmtMoney = useCallback((amount, currency = 'EGP') => {
    const v = fmtNum(amount);
    if (v === '') return '';
    return lang === 'ar' ? `${v} ${currency === 'EGP' ? 'ج.م' : currency}` : `${currency} ${v}`;
  }, [fmtNum, lang]);

  const fmtDate = useCallback((value) => {
    if (!value) return '';
    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '';
    const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
    return d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }, [lang]);

  const fmtTime = useCallback((value) => {
    if (!value) return '';
    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '';
    const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
    // في الإنجليزية نُظهر ص/م صريحة (4:00 am) حتى لا يلتبس الصباح بالمساء
    return d.toLocaleTimeString(locale, lang === 'ar' ? { hour: 'numeric', minute: '2-digit' } : { hour: 'numeric', minute: '2-digit', hour12: true });
  }, [lang]);

  const fmtDateTime = useCallback((value) => {
    const d = value instanceof Date ? value : new Date(value);
    if (!value || isNaN(d.getTime())) return '';
    return `${fmtDate(d)}، ${fmtTime(d)}`;
  }, [fmtDate, fmtTime]);

  // منذ كذا: للرسائل والتقييمات
  const fmtRelative = useCallback((value) => {
    if (!value) return '';
    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '';
    const diff = Math.round((d.getTime() - Date.now()) / 1000);
    const rtf = new Intl.RelativeTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { numeric: 'auto' });
    const units = [['day', 86400], ['hour', 3600], ['minute', 60]];
    for (const [unit, sec] of units) {
      if (Math.abs(diff) >= sec) return rtf.format(Math.round(diff / sec), unit);
    }
    return rtf.format(diff, 'second');
  }, [lang]);

  const value = useMemo(() => ({
    lang, setLang, dir, isRTL: dir === 'rtl', t, loc, locField, locOption,
    fmtNum, fmtMoney, fmtDate, fmtTime, fmtDateTime, fmtRelative, ready,
  }), [lang, setLang, dir, t, loc, locField, locOption, fmtNum, fmtMoney, fmtDate, fmtTime, fmtDateTime, fmtRelative, ready]);

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}

export const useI18n = () => {
  const ctx = useContext(I18nCtx);
  if (ctx) return ctx;
  // خارج المزوّد (أو قبل تحميله): العربية بلا كسر
  return {
    lang: 'ar', dir: 'rtl', isRTL: true, setLang: async () => {},
    t: (key, vars) => interpolate(ar[key] !== undefined ? ar[key] : key, vars),
    loc: (o, f = '') => (o === null || o === undefined ? f : (typeof o === 'string' ? o : (o.ar || o.en || f))),
    locField: (f) => (f?.label?.ar || ''),
    locOption: (o) => (o?.label?.ar || ''),
    fmtNum: (n) => (n === null || n === undefined || n === '' ? '' : String(n)),
    fmtMoney: (a, c = 'EGP') => `${a} ${c}`,
    fmtDate: () => '', fmtTime: () => '', fmtDateTime: () => '', fmtRelative: () => '', ready: false,
  };
};

export default useI18n;

// يحوّل الأرقام العربية الهندية إلى لاتينية في أي نص قادم من الخادم
export const latin = (s) => (typeof s === 'string' ? s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))) : s);
