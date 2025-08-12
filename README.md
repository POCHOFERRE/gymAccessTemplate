# GymApp Pro Plus — MUI + Firebase (con QR, membresías y notifs)

### Novedades (sin perder lo anterior)
- **Reservas** con verificación de **membresía activa** y **créditos** (Cloud Function `reserveClass`).
- **QR de Check‑In**: el socio muestra un QR en *Mis reservas*; admin escanea en **Admin → Check‑In** y marca asistencia.
- **Membresías**: plan/creditos/vencimiento por usuario. Admin puede **renovar** y ver estado.
- **Notificaciones Push (FCM)**: se guarda el token del usuario y se notifica en reservas.
- **Plantillas de planes**: CRUD de plantillas en **Admin → Plantillas**.
- **Reservas con filtros por fecha** (asistencia/rango).
- Mantiene: Dashboard, Clases, Socios (crear Auth por email), Caja, Planes, Progreso.

## Arranque
1. `npm i`
2. Copiá `.env.example` → `.env` y completá Firebase + `VITE_VAPID_KEY` para FCM (opcional).
3. `npm run dev` (http://localhost:3008)

### Firebase
- **Reglas/Índices**: `firebase deploy --only firestore`
- **Functions**: 
  ```bash
  cd functions && npm i && cd ..
  firebase deploy --only functions
  ```
- Para el schedule de `expireMemberships`, activá Cloud Scheduler en tu proyecto.

## Flujo de membresía
- En `users/{uid}.membresia` → `{ plan, creditos, vence (YYYY-MM-DD), estado }`.
- La función `reserveClass` valida:
  - que `estado === 'activa'`,
  - que `vence >= hoy`,
  - que `creditos > 0`,
  - y descuenta 1 crédito + incrementa cupos de la clase en transacción.

## Check‑In por QR
- El socio abre **Reservas → Mis reservas → Mostrar QR**.
- El admin abre **Admin → Check‑In** y escanea; la callable `checkInReservation` marca `asistió`.

## Notificaciones Push
- En login se intenta registrar el FCM token (si el browser soporta). 
- Functions envía push al crear reserva.

> Nota: para notificaciones en producción, configurá `VITE_VAPID_KEY` y `firebase-messaging-sw.js` bajo `public/` (ya incluido).
# gymAccessTemplate
