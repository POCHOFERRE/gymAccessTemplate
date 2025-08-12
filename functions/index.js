// functions/index.js
import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'

admin.initializeApp()
const db = admin.firestore()
const messaging = admin.messaging()
const TS = admin.firestore.FieldValue

// ——— Helpers
async function assertIsAdmin(uid) {
  if (!uid) throw new functions.https.HttpsError('unauthenticated', 'Debe iniciar sesión.')
  const snap = await db.doc(`users/${uid}`).get()
  const data = snap.exists ? snap.data() : null
  if (!data || data.role !== 'admin') {
    throw new functions.https.HttpsError('permission-denied', 'Solo administradores.')
  }
}

function toDate(v) {
  if (!v) return null
  if (v && typeof v.toDate === 'function') return v.toDate() // Firestore Timestamp
  if (v instanceof Date) return v
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}

// ——— Admin: crear usuario
export const adminCreateUser = functions
  .region('southamerica-east1')
  .https.onCall(async (data, context) => {
    await assertIsAdmin(context.auth?.uid)

    const { email, displayName, role = 'member' } = data || {}
    if (!email) throw new functions.https.HttpsError('invalid-argument', 'Falta email')

    let userRecord
    try {
      userRecord = await admin.auth().createUser({
        email,
        password: Math.random().toString(36).slice(-10) + 'A1!',
        displayName: displayName || email,
      })
    } catch (e) {
      if (e?.code !== 'auth/email-already-exists') {
        throw new functions.https.HttpsError('already-exists', e?.message || 'Email ya existe')
      }
      userRecord = await admin.auth().getUserByEmail(email)
    }

    await db.doc(`users/${userRecord.uid}`).set(
      {
        id: userRecord.uid,
        email,
        displayName: displayName || userRecord.displayName || email,
        role,
        status: 'active',
        createdAt: TS.serverTimestamp(),
        // Si querés dar trial automático, descomentá:
        // membresia: { estado: 'activa', vence: new Date(Date.now()+30*864e5), creditos: 4 }
      },
      { merge: true }
    )

    return { uid: userRecord.uid, email, displayName: displayName || userRecord.displayName || email }
  })

// ——— Reservar clase (onCall, sin CORS)
export const reserveClass = functions
  .region('southamerica-east1')
  .https.onCall(async (data, context) => {
    const uid = context.auth?.uid
    if (!uid) throw new functions.https.HttpsError('unauthenticated', 'Inicie sesión')

    const { claseId } = data || {}
    if (!claseId) throw new functions.https.HttpsError('invalid-argument', 'Falta claseId')

    const claseRef   = db.doc(`clases/${claseId}`)
    const userRef    = db.doc(`users/${uid}`)
    // 👇 ID determinista evita índice y carreras
    const reservaId  = `${claseId}_${uid}`
    const reservaRef = db.doc(`reservas/${reservaId}`)

    try {
      await db.runTransaction(async (tx) => {
        const [claseSnap, userSnap, reservaSnap] = await Promise.all([
          tx.get(claseRef),
          tx.get(userRef),
          tx.get(reservaRef),
        ])

        if (!claseSnap.exists) throw new functions.https.HttpsError('not-found', 'Clase no encontrada')
        if (reservaSnap.exists) throw new functions.https.HttpsError('already-exists', 'Ya tenés una reserva para esta clase')

        const clase = claseSnap.data() || {}
        const cupos = Number(clase.cupos || 0)
        const ocup  = Number(clase.cuposOcupados || 0)
        if (cupos <= 0) throw new functions.https.HttpsError('failed-precondition', 'Clase sin cupos configurados')
        if (ocup >= cupos) throw new functions.https.HttpsError('failed-precondition', 'No hay cupos disponibles')

        const user = userSnap.data() || {}
        const mem  = user.membresia || {}
        const hoy  = new Date()
        const vence = (mem.vence && typeof mem.vence?.toDate === 'function') ? mem.vence.toDate()
                     : (mem.vence ? new Date(mem.vence) : null)

        if (!mem || mem.estado !== 'activa' || !vence || vence.getTime() < hoy.getTime()) {
          throw new functions.https.HttpsError('failed-precondition','Membresía inactiva o vencida')
        }
        const creditos = Number(mem.creditos || 0)
        if (creditos <= 0) throw new functions.https.HttpsError('failed-precondition','Sin créditos disponibles')

        tx.update(claseRef, { cuposOcupados: ocup + 1 })
        tx.update(userRef,  { membresia: { ...mem, creditos: creditos - 1 } })
        tx.set(reservaRef, {
          id: reservaId,
          userId: uid,
          claseId,
          fecha: admin.firestore.FieldValue.serverTimestamp(),
          estado: 'confirmada',
        })
      })
    } catch (e) {
      functions.logger.error('reserveClass tx error', e)
      if (e instanceof functions.https.HttpsError) throw e
      throw new functions.https.HttpsError('internal','Error interno al reservar')
    }

    // Notificación best-effort
    try {
      const tokensSnap = await db.doc(`users/${uid}`).get()
      const tokensMap = tokensSnap.data()?.fcmTokens || {}
      const tokens = Object.keys(tokensMap || {})
      if (tokens.length) {
        await messaging.sendEachForMulticast({
          tokens,
          notification: { title:'Reserva confirmada', body:`Tu reserva para ${claseId} fue confirmada` }
        })
      }
    } catch {}

    return { ok: true, reservaId }
  })

// ——— Check-in por QR (admin)
export const checkInReservation = functions
  .region('southamerica-east1')
  .https.onCall(async (data, context) => {
    await assertIsAdmin(context.auth?.uid)
    const { reservationId } = data || {}
    if (!reservationId) throw new functions.https.HttpsError('invalid-argument', 'Falta reservationId')

    const ref = db.doc(`reservas/${reservationId}`)
    const snap = await ref.get()
    if (!snap.exists) throw new functions.https.HttpsError('not-found', 'Reserva no encontrada')

    await ref.update({ estado: 'asistió', checkinAt: TS.serverTimestamp() })
    return { status: 'asistió', id: reservationId }
  })

// ——— Trigger (opcional, ya se notifica en reserveClass)
export const onReservaCreate = functions
  .region('southamerica-east1')
  .firestore.document('reservas/{id}')
  .onCreate(async (snap) => {
    const r = snap.data()
    try {
      const tokensSnap = await db.doc(`users/${r.userId}`).get()
      const tokensMap = tokensSnap.data()?.fcmTokens || {}
      const tokens = Object.keys(tokensMap || {})
      if (tokens.length) {
        await messaging.sendEachForMulticast({
          tokens,
          notification: { title: 'Nueva reserva', body: `Reserva creada (${r.claseId})` },
        })
      }
    } catch {}
  })

// ——— CRON: expirar membresías diariamente
export const expireMemberships = functions
  .region('southamerica-east1')
  .pubsub.schedule('every 24 hours')
  .onRun(async () => {
    const users = await db.collection('users').get()
    const today0 = new Date().setHours(0, 0, 0, 0)
    const batch = db.batch()

    users.forEach((docu) => {
      const u = docu.data()
      const mem = u?.membresia
      if (mem?.vence) {
        const d = toDate(mem.vence)
        const v = d ? new Date(d).setHours(0, 0, 0, 0) : Number.MAX_SAFE_INTEGER
        if (v < today0) {
          batch.update(docu.ref, { membresia: { ...mem, estado: 'vencida' } })
        }
      }
    })

    await batch.commit()
    return null
  })
