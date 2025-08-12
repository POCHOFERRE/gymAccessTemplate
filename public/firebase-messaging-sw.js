/* global importScripts, firebase */
self.addEventListener('install', ()=> self.skipWaiting())
self.addEventListener('activate', ()=> self.clients.claim())
// Messaging handled by Firebase SDK v9 modular via build tools; keep sw minimal.
self.addEventListener('push', (e)=>{
  const data = e.data?.json() || {}
  const title = data.notification?.title || 'Notificación'
  const options = { body: data.notification?.body, icon: data.notification?.icon }
  e.waitUntil(self.registration.showNotification(title, options))
})
