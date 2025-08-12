// src/pages/Reservas.jsx
import { useEffect, useMemo, useState } from 'react'
import {
  collection, onSnapshot, orderBy, query, where,
  doc, runTransaction, serverTimestamp,
  getDoc, getDocs, writeBatch
} from 'firebase/firestore'
import { db } from '@/firebase/config'
import { useAuth } from '@/context/AuthContext.jsx'
import {
  Box, Card, CardContent, Typography, Grid, Button, Alert, Chip,
  Dialog, DialogContent, DialogTitle
} from '@mui/material'
import { fmt, toDate } from '@/utils/datetime.js'
import QRCode from 'qrcode'

const mapFsError = (e) => {
  if (e?.code === 'failed-precondition') {
    return 'Falta crear el índice (reservas: userId + fecha desc). Por ahora se ordena en cliente.'
  }
  return e?.message || 'Error cargando datos.'
}

export default function Reservas() {
  const { user } = useAuth()
  const [isAdmin, setIsAdmin] = useState(false)
  const [clases, setClases] = useState([])
  const [mine, setMine] = useState([])
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [qr, setQr] = useState(null)

  // helpers de tiempo
  const now = () => new Date()
  const isPast = (d) => !d || d.getTime() < now().getTime()

  // rol
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        if (!user) { setIsAdmin(false); return }
        const snap = await getDoc(doc(db, 'users', user.uid))
        const role = snap.data()?.role
        if (alive) setIsAdmin(role === 'admin')
      } catch {}
    })()
    return () => { alive = false }
  }, [user])

  // cleanup clases pasadas/finalizadas (solo admin)
  useEffect(() => {
    if (!user || !isAdmin) return
    ;(async () => {
      try {
        const qs = await getDocs(query(collection(db, 'clases'), orderBy('fecha', 'asc')))
        const batch = writeBatch(db)
        let count = 0
        qs.forEach((d) => {
          const data = d.data() || {}
          const f = toDate(data.fecha)
          const finalizada = (data.estado || '').toLowerCase() === 'finalizada'
          if (finalizada || isPast(f)) {
            batch.delete(doc(db, 'clases', d.id))
            count++
          }
        })
        if (count > 0) {
          await batch.commit()
          setMsg(`🧹 Se limpiaron ${count} clases finalizadas/pasadas`)
        }
      } catch (e) {
        console.warn('cleanup clases falló (reglas pueden bloquear):', e?.message || e)
      }
    })()
  }, [user, isAdmin])

  // Clases (solo futuras / no finalizadas) — APILABLES
  useEffect(() => {
    const q = query(collection(db, 'clases'), orderBy('fecha', 'asc'))
    const unsub = onSnapshot(
      q,
      (s) => {
        const list = s.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((c) => {
            const f = toDate(c.fecha)
            const fin = (c.estado || '').toLowerCase() === 'finalizada'
            return !fin && !isPast(f)
          })
        setClases(list)
      },
      (e) => setErr(mapFsError(e))
    )
    return () => unsub()
  }, [])

  // Mis reservas (con fallback si falta índice)
  useEffect(() => {
    if (!user) { setMine([]); return }
    const q1 = query(
      collection(db, 'reservas'),
      where('userId', '==', user.uid),
      orderBy('fecha', 'desc')
    )

    let unsub = onSnapshot(
      q1,
      (s) => setMine(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => {
        if (e?.code === 'failed-precondition') {
          const q2 = query(collection(db, 'reservas'), where('userId', '==', user.uid))
          unsub?.()
          unsub = onSnapshot(
            q2,
            (s2) => {
              const docs = s2.docs.map((d) => ({ id: d.id, ...d.data() }))
              docs.sort((a, b) => {
                const da = toDate(a.fecha)?.getTime() ?? 0
                const dbt = toDate(b.fecha)?.getTime() ?? 0
                return dbt - da
              })
              setMine(docs)
            },
            (e2) => setErr(mapFsError(e2))
          )
          setErr('⚠️ Falta índice (userId + fecha). Se ordena en cliente.')
        } else {
          setErr(mapFsError(e))
        }
      }
    )

    return () => { try { unsub && unsub() } catch {} }
  }, [user])

  // Una sola reserva activa (futura, no cancelada)
  const hasActiveReservation = useMemo(() => {
    const nowMs = now().getTime()
    return mine.some((r) => {
      const fr = toDate(r.fecha)?.getTime() ?? 0
      const est = (r.estado || 'confirmada').toLowerCase()
      return est !== 'cancelada' && fr > nowMs
    })
  }, [mine])

  const yaReserveEsta = useMemo(() => new Set(mine.map((r) => r.claseId)), [mine])

  // Reservar (transacción en cliente) — ID determinista evita duplicados
  const reservar = async (clase) => {
    setMsg(''); setErr('')
    if (!user) { setErr('Tenés que iniciar sesión para reservar.'); return }

    const fecha = toDate(clase.fecha)
    const ocupados = Number(clase.cuposOcupados || 0)
    const cupos = Number(clase.cupos || 0)
    if (!fecha || fecha < now()) { setErr('La clase ya ocurrió o no tiene fecha válida.'); return }
    if (ocupados >= cupos) { setErr('No hay cupos disponibles.'); return }
    if (yaReserveEsta.has(clase.id)) { setErr('Ya tenés reserva en esta clase.'); return }
    if (hasActiveReservation) { setErr('Ya tenés una reserva activa. Cancelá o asistí antes de reservar otra.'); return }

    try {
      setBusyId(clase.id)
      const claseRef = doc(db, 'clases', clase.id)
      const userRef = doc(db, 'users', user.uid)
      const reservaId = `${clase.id}_${user.uid}`
      const reservaRef = doc(db, 'reservas', reservaId)

      await runTransaction(db, async (tx) => {
        const [claseSnap, userSnap, reservaSnap] = await Promise.all([
          tx.get(claseRef), tx.get(userRef), tx.get(reservaRef)
        ])

        if (!claseSnap.exists()) throw new Error('Clase no encontrada')
        if (reservaSnap.exists()) throw new Error('Ya tenés una reserva para esta clase')

        const c = claseSnap.data() || {}
        const cup = Number(c.cupos || 0)
        const ocu = Number(c.cuposOcupados || 0)
        if (cup <= 0) throw new Error('Clase sin cupos configurados')
        if (ocu >= cup) throw new Error('No hay cupos disponibles')

        const u = userSnap.data() || {}
        const mem = u.membresia || {}
        const v = mem?.vence?.toDate ? mem.vence.toDate() : (mem?.vence ? new Date(mem.vence) : null)
        if (!mem || mem.estado !== 'activa' || !v || v.getTime() < now().getTime()) {
          throw new Error('Membresía inactiva o vencida')
        }
        const creditos = Number(mem.creditos || 0)
        if (creditos <= 0) throw new Error('Sin créditos disponibles')

        tx.update(claseRef, { cuposOcupados: ocu + 1 })
        tx.update(userRef,  { membresia: { ...mem, creditos: creditos - 1 } })
        tx.set(reservaRef, {
          id: reservaId,
          userId: user.uid,
          claseId: clase.id,
          fecha: serverTimestamp(),
          estado: 'confirmada',
        })
      })

      setMsg('✅ Reserva confirmada')
    } catch (e) {
      setErr(e?.message || 'Error reservando')
      console.error('reservar (cliente) error', e)
    } finally {
      setBusyId(null)
    }
  }

  const showQR = async (res) => {
    try {
      const payload = JSON.stringify({ t: 'checkin', r: res.id })
      const dataUrl = await QRCode.toDataURL(payload, { width: 260 })
      setQr({ img: dataUrl, res })
    } catch {
      setErr('No se pudo generar el QR.')
    }
  }

  return (
    <Box
      sx={{
        p: 3,
        pb: { xs: 12, md: 14 },   // ← espacio para que NO lo tape el BottomNav (96–112px)
        minHeight: '100vh'
      }}
    >
      {user && (
        <Typography variant="caption" sx={{ display: 'block', mb: 1, opacity: .7 }}>
          uid actual: {user.uid} {isAdmin && '• admin'}
        </Typography>
      )}

      {msg && <Alert severity="success" sx={{ mb: 2 }}>{msg}</Alert>}
      {err && <Alert severity="warning" sx={{ mb: 2 }}>{err}</Alert>}

      <Grid container spacing={2}>
        {/* Clases disponibles — apilables */}
        <Grid item xs={12} md={7}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={800}>Clases disponibles</Typography>
              <Grid
                container
                spacing={2}
                sx={{ mt: 1 }}
                alignItems="stretch"   // ← hace que las cards se estiren igual
              >
                {clases.map((c) => {
                  const fecha = toDate(c.fecha)
                  const ocupados = Number(c.cuposOcupados || 0)
                  const cupos = Number(c.cupos || 0)
                  const sinCupo = ocupados >= cupos
                  const duplicada = yaReserveEsta.has(c.id)
                  const disabled = sinCupo || duplicada || !user || hasActiveReservation

                  return (
                    <Grid item xs={12} sm={6} md={4} key={c.id}>
                      <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, flexGrow: 1 }}>
                          <Typography variant="subtitle2" color="text.secondary">
                            {fecha ? fmt(fecha) : 'Sin fecha'}
                          </Typography>
                          <Typography variant="h6">{c.titulo || c.nombre || 'Clase'}</Typography>
                          {c.coach && <Chip label={`Coach: ${c.coach}`} size="small" sx={{ alignSelf: 'flex-start' }}/>}
                          <Chip label={`Cupos ${ocupados}/${cupos}`} size="small" sx={{ alignSelf: 'flex-start' }}/>
                          <Box sx={{ flexGrow: 1 }} />
                          <Button
                            fullWidth
                            variant="contained"
                            disabled={disabled || busyId === c.id}
                            onClick={() => reservar(c)}
                          >
                            {busyId===c.id ? 'Reservando...' :
                             sinCupo ? 'Sin cupos' :
                             duplicada ? 'Ya reservaste' :
                             hasActiveReservation ? 'Ya tenés 1 activa' :
                             !user ? 'Iniciá sesión' : 'Reservar'}
                          </Button>
                        </CardContent>
                      </Card>
                    </Grid>
                  )
                })}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Mis reservas */}
        <Grid item xs={12} md={5}>
          <Card>
            <CardContent>
              <Typography variant="h6" fontWeight={800}>Mis reservas</Typography>
              <Grid container spacing={1} sx={{ mt: 1 }}>
                {mine.map((r) => (
                  <Grid item xs={12} key={r.id}>
                    <Card variant="outlined">
                      <CardContent>
                        <Typography variant="body2">Clase: {r.claseId}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          Estado: {r.estado || 'confirmada'}
                        </Typography>
                        <br/>
                        <Button size="small" variant="outlined" sx={{ mt: 1 }} onClick={() => showQR(r)}>
                          Mostrar QR
                        </Button>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Dialog open={!!qr} onClose={() => setQr(null)}>
        <DialogTitle>Check-In — mostrale este código al recepcionista</DialogTitle>
        <DialogContent>
          {qr && <img src={qr.img} width="260" height="260" alt="QR" />}
          {qr && <Typography variant="caption" display="block" sx={{ mt: 1 }}>
            Reserva: {qr.res.id}
          </Typography>}
        </DialogContent>
      </Dialog>
    </Box>
  )
}
