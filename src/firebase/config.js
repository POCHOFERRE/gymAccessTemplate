// src/firebase/config.js

// Core
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";

// Analytics (solo si el entorno lo soporta)
import { getAnalytics, isSupported as isAnalyticsSupported } from "firebase/analytics";

// Messaging (opcional)
import { getMessaging, isSupported as isMessagingSupported } from "firebase/messaging";

// ⚠️ Config de tu proyecto
const firebaseConfig = {
  apiKey: "AIzaSyAah_pNrmBvuCzAMJM06IlSSJv0Q02BCoo",
  authDomain: "gimaccesmonkeys.firebaseapp.com",
  projectId: "gimaccesmonkeys",
  storageBucket: "gimaccesmonkeys.appspot.com",
  messagingSenderId: "100169247509",
  appId: "1:100169247509:web:f94958d83d5ebcfb74571c",
  measurementId: "G-QG8NBZNF9K",
};

// Inicialización
export const app = initializeApp(firebaseConfig);

// Firestore con compatibilidad (evita bloqueos por AdBlock / proxies)
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
  useFetchStreams: false,
});

// Auth
export const auth = getAuth(app);

// Functions en la MISMA región que deployeaste (sugerido: southamerica-east1)
export const functions = getFunctions(app, "southamerica-east1");

// Analytics opcional y seguro en navegador
export let analytics = null;
if (typeof window !== "undefined" && firebaseConfig.measurementId) {
  isAnalyticsSupported()
    .then((ok) => {
      if (ok) analytics = getAnalytics(app);
    })
    .catch(() => {});
}

// Helper: Messaging solo si está soportado por el navegador
export async function getMessagingIfSupported() {
  try {
    const ok = await isMessagingSupported();
    return ok ? getMessaging(app) : null;
  } catch {
    return null;
  }
}
