// تخزين التوكن: مخزن آمن على الهاتف، وlocalStorage على الويب (للتجربة فقط)
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export const getItem = async (k) => (Platform.OS === 'web' ? window.localStorage.getItem(k) : SecureStore.getItemAsync(k));
export const setItem = async (k, v) => (Platform.OS === 'web' ? window.localStorage.setItem(k, v) : SecureStore.setItemAsync(k, v));
export const removeItem = async (k) => (Platform.OS === 'web' ? window.localStorage.removeItem(k) : SecureStore.deleteItemAsync(k));
