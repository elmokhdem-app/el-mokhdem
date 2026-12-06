// screens/DashboardScreen.js
import React, { useState } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';
 
export default function DashboardScreen() {
 const [loading, setLoading] = useState(true);
 
 return (
   <View style={styles.container}>
     {loading && <ActivityIndicator style={styles.loading} size="large" color="tomato" />}
     <WebView
       source={{ uri: 'https://your-analytics-dashboard-url.com' }} // ضع هنا رابط لوحة التحليلات الخارجية
       onLoadEnd={() => setLoading(false)}
     />
   </View>
 );
}
 
const styles = StyleSheet.create({
 container: { flex: 1 },
 loading: { position: 'absolute', top: '50%', left: '50%', transform: [{ translateX: -25 }, { translateY: -25 }] },
});
