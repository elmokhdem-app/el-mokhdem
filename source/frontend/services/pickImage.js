// الهاتف: expo-image-picker (مثبّت عبر expo install، ولم يُجرَّب على جهاز بعد)
export default async function pickImage() {
  const IP = require('expo-image-picker');
  const r = await IP.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5, base64: true });
  if (r.canceled || !r.assets || !r.assets[0].base64) return null;
  return `data:image/jpeg;base64,${r.assets[0].base64}`;
}
