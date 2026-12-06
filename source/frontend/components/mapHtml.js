// صفحة خريطة Leaflet/OpenStreetMap واحدة للويب والهاتف: اضغط على الخريطة لتحديد موقع العمل
export const mapHtml = (lat, lng, zoom = 12, opts = {}) => `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0}</style></head><body><div id="m"></div><script>
var map=L.map('m').setView([${lat},${lng}],${zoom});
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
var RO=${opts.readonly ? 'true' : 'false'};
var mk=L.marker([${lat},${lng}],{draggable:!RO}).addTo(map);
${opts.approx ? `L.circle([${lat},${lng}],{radius:600,color:'#2E9C98',fillOpacity:0.15}).addTo(map);` : ''}
if(RO){map.dragging.disable();map.scrollWheelZoom.disable();map.doubleClickZoom.disable();map.touchZoom.disable();map.boxZoom.disable();map.keyboard.disable();}
mk.on('dragend',function(){send(mk.getLatLng());});
function send(p){var s=JSON.stringify({type:'pick',lat:p.lat,lng:p.lng});if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else window.parent.postMessage(s,'*');}
if(!RO)map.on('click',function(e){mk.setLatLng(e.latlng);send(e.latlng);});
// موقع يُرسل من الصفحة الأم (تحديد تلقائي من المتصفح) فيحرك الدبوس والخريطة
window.addEventListener('message',function(ev){var m=ev.data;try{if(typeof m==='string')m=JSON.parse(m);}catch(e){return;}
if(m&&m.type==='set'&&typeof m.lat==='number'&&typeof m.lng==='number'){mk.setLatLng([m.lat,m.lng]);map.setView([m.lat,m.lng],Math.max(map.getZoom(),15));}});
</script></body></html>`;
