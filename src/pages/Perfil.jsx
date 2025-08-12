import { useEffect, useMemo, useState } from 'react'
import { doc, onSnapshot, updateDoc, collection, query, orderBy, limit, onSnapshot as onSnap } from 'firebase/firestore'
import { db } from '@/firebase/config'
import { useAuth } from '@/context/AuthContext.jsx'
import {
  Box, Grid, Stack, Typography, Avatar, Chip, Button,
  Card, CardContent, TextField, Divider, LinearProgress, Paper,
  Snackbar, Alert
} from '@mui/material'
import SaveIcon from '@mui/icons-material/Save'
import RefreshIcon from '@mui/icons-material/Refresh'
import LockResetIcon from '@mui/icons-material/LockReset'
import dayjs from 'dayjs'
import 'dayjs/locale/es'
import { getAuth, sendPasswordResetEmail } from 'firebase/auth'

dayjs.locale('es')

const toDateSafe = (v) => {
  if (!v) return null
  if (v?.toDate) return v.toDate()
  if (v instanceof Date) return v
  if (typeof v === 'string') {
    const d = new Date(v)
    return isNaN(d) ? null : d
  }
  if (typeof v === 'number') return new Date(v)
  return null
}

// Extrae el primer número del string del plan (ej: "Mensual 12 clases" => 12)
const parseTotalFromPlan = (plan) => {
  if (!plan) return null
  const m = String(plan).match(/(\d+)/)
  return m ? parseInt(m[1], 10) : null
}

export default function Perfil(){
  const { user, profile } = useAuth()
  const [userDoc, setUserDoc] = useState(null)
  const [asistencias, setAsistencias] = useState([])
  const [saving, setSaving] = useState(false)

  // feedback UI
  const [snack, setSnack] = useState({ open:false, msg:'', severity:'success' })

  // espacio a pantalla completa + safe-area para que no tape el BottomNav en mobile
  const containerPad = {
    px: { xs: 2, sm: 3, md: 4 },
    pt: 2,
    pb: { xs: 'calc(60px + 32px + env(safe-area-inset-bottom))', md: 4 }
  }
  // secciones full-bleed (ocupan laterales)
  const fullBleed = { mx: { xs: -2, sm: -3, md: -4 }, px: { xs: 2, sm: 3, md: 4 } }

  // Cargar doc de usuario (membresía viene como campo anidado)
  useEffect(()=>{
    if(!user) return
    const refUser = doc(db, 'users', user.uid)
    const unsubUser = onSnapshot(refUser, s => setUserDoc({ id: s.id, ...s.data() }))

    // Últimas asistencias (opcional)
    const qAsis = query(collection(db, `users/${user.uid}/asistencias`), orderBy('fecha','desc'), limit(6))
    const unsubA = onSnap(qAsis, snap => setAsistencias(snap.docs.map(d=>({id:d.id, ...d.data()}))))

    return ()=>{ unsubUser(); unsubA() }
  },[user])

  // Derivados de la membresía
  const memo = useMemo(()=>{
    const memb = userDoc?.membresia || {}
    const tipo = memb.plan || 'Sin membresía'
    const estado = (memb.estado || 'sin').toLowerCase()

    const restantes = Math.max(0, Number(memb.creditos ?? 0) || 0)
    const totalInferido = parseTotalFromPlan(memb.plan)
    const total = Math.max(restantes, totalInferido || 0)
    const usadas = total > 0 ? Math.max(0, total - restantes) : 0

    const venceDate = toDateSafe(memb.vence)
    const hoy = dayjs()
    let dias = venceDate ? dayjs(venceDate).diff(hoy, 'day') : null
    if (typeof dias === 'number' && dias < 0) dias = 0

    // Estado visual derivado
    let estadoUI = estado
    if (total > 0 && restantes <= 0) estadoUI = 'agotado'
    if (venceDate && dayjs(venceDate).isBefore(hoy, 'day')) estadoUI = 'vencido'
    if (!memb.plan && !memb.estado) estadoUI = 'sin membresía'

    const progress = total > 0 ? Math.min(100, Math.round((usadas/total)*100)) : 0

    return {
      tipo, estado: estadoUI, total, usadas, restantes, venceDate, dias, progress
    }
  },[userDoc])

  // Form editable (info básica del usuario)
  const [form, setForm] = useState({ phone:'', emergencia:'', objetivos:'' })
  useEffect(()=>{
    if(!userDoc) return
    setForm({
      phone: userDoc.phone || '',
      emergencia: userDoc.emergencia || '',
      objetivos: userDoc.objetivos || ''
    })
  },[userDoc])

  const guardarPerfil = async ()=>{
    if(!user) return
    setSaving(true)
    try{
      const refUser = doc(db,'users', user.uid)
      await updateDoc(refUser, {
        phone: form.phone?.trim() || '',
        emergencia: form.emergencia?.trim() || '',
        objetivos: form.objetivos?.trim() || ''
      })
      setSnack({ open:true, msg:'Cambios guardados ✅', severity:'success' })
    } catch (e) {
      setSnack({ open:true, msg:'No se pudo guardar', severity:'error' })
    } finally{ setSaving(false) }
  }

  const handleResetPassword = async ()=>{
    try{
      if(!user?.email){ setSnack({ open:true, msg:'Tu cuenta no tiene email.', severity:'warning' }); return }
      await sendPasswordResetEmail(getAuth(), user.email)
      setSnack({ open:true, msg:'Te enviamos un email para crear/cambiar tu contraseña.', severity:'info' })
    }catch(e){
      setSnack({ open:true, msg: e?.message || 'No se pudo enviar el email', severity:'error' })
    }
  }

  const colorEstado = (st)=>{
    const s = (st||'').toLowerCase()
    if (s === 'activo' || s === 'activa') return 'success'
    if (s === 'agotado' || s === 'sin_creditos') return 'warning'
    if (s === 'vencido' || s === 'vencida') return 'error'
    return 'default'
  }

  return (
    <Box sx={containerPad}>
      {/* HEADER */}
      <Box sx={{ ...fullBleed, mb: 3 }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <AvatarBig name={userDoc?.displayName || user?.displayName || userDoc?.email || user?.email} photoURL={userDoc?.photoURL || profile?.photoURL} />
          <Stack spacing={0.5} sx={{ minWidth:0 }}>
            <Typography variant="h6" fontWeight={800} noWrap>
              {userDoc?.displayName || user?.displayName || 'Mi perfil'}
            </Typography>
            <Typography variant="body2" color="text.secondary" noWrap title={userDoc?.email || user?.email}>
              {userDoc?.email || user?.email}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip size="small" label={(memo.estado || '').toUpperCase()} color={colorEstado(memo.estado)} />
              {profile?.role === 'admin' && <Chip size="small" label="ADMIN" variant="outlined" />}
            </Stack>
          </Stack>
          <Box sx={{ flexGrow: 1 }} />
          <Stack direction={{ xs:'column', sm:'row' }} spacing={1}>
            <Button variant="outlined" startIcon={<LockResetIcon />} onClick={handleResetPassword}>
              Contraseña
            </Button>
            <Button variant="outlined" startIcon={<RefreshIcon />} onClick={()=>window.location.reload()}>
              Actualizar
            </Button>
          </Stack>
        </Stack>
      </Box>

      {/* KPIs */}
      <Box sx={{ ...fullBleed, mb: 3 }}>
        <Grid container spacing={2}>
          <Grid item xs={12} md={4}>
            <Paper variant="outlined" sx={{ p:2.25, borderRadius:2 }}>
              <Typography variant="overline" sx={{ opacity:.8 }}>Membresía</Typography>
              <Typography variant="h6" fontWeight={800}>{memo.tipo}</Typography>
              <Divider sx={{ my:1.25 }} />
              <Stack spacing={1}>
                <RowPair left="Vence" right={memo.venceDate ? dayjs(memo.venceDate).format('DD/MM/YYYY') : '—'} />
                <RowPair left="Días restantes" right={memo.dias ?? '—'} />
              </Stack>
            </Paper>
          </Grid>

          <Grid item xs={12} md={4}>
            <Paper variant="outlined" sx={{ p:2.25, borderRadius:2 }}>
              <Typography variant="overline" sx={{ opacity:.8 }}>Clases</Typography>
              <Typography variant="h6" fontWeight={800}>
                {memo.usadas}/{memo.total}
                <Typography component="span" variant="body2" color="text.secondary"> usadas</Typography>
              </Typography>
              <LinearProgress variant="determinate" value={memo.progress} sx={{ height: 8, borderRadius: 999, my:1.25 }} />
              <RowPair left="Restantes" right={memo.restantes} />
            </Paper>
          </Grid>

          <Grid item xs={12} md={4}>
            <Paper variant="outlined" sx={{ p:2.25, borderRadius:2 }}>
              <Typography variant="overline" sx={{ opacity:.8 }}>Estado</Typography>
              <Stack direction="row" alignItems="center" spacing={1}>
                <Chip size="small" label={(memo.estado || '').toUpperCase()} color={colorEstado(memo.estado)} />
                <Box sx={{ flexGrow:1 }} />
                <Button size="small" variant="contained">Renovar</Button>
                <Button size="small" variant="outlined">Ver planes</Button>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ mt:1, display:'block' }}>
                Si tu membresía está vencida o sin créditos, renovala para reservar clases y seguir tu plan.
              </Typography>
            </Paper>
          </Grid>
        </Grid>
      </Box>

      {/* Últimas asistencias */}
      <Box sx={{ ...fullBleed, mb: 3 }}>
        <Paper variant="outlined" sx={{ p: { xs:2, sm:3 }, borderRadius:2 }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
            <Typography variant="subtitle1" fontWeight={800}>Últimas asistencias</Typography>
            <Typography variant="body2" color="text.secondary">{asistencias.length} mostradas</Typography>
          </Stack>

          {asistencias.length === 0 ? (
            <Typography variant="body2" color="text.secondary">Sin asistencias cargadas todavía.</Typography>
          ) : (
            <Box sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr 1fr', sm: '150px 1fr 1fr' },
              rowGap: 8, columnGap: 16, mt: 1, fontSize: 14
            }}>
              <Typography variant="caption" sx={{ opacity:.7 }}>Fecha</Typography>
              <Typography variant="caption" sx={{ opacity:.7 }}>Clase</Typography>
              <Typography variant="caption" sx={{ opacity:.7, display:{ xs:'none', sm:'block' } }}>Notas</Typography>

              {asistencias.map(a=>(
                <FragmentRowAsistencia
                  key={a.id}
                  fecha={toDateSafe(a.fecha)}
                  nombre={a.clase || a.nombre || '—'}
                  notas={a.notas}
                />
              ))}
            </Box>
          )}
        </Paper>
      </Box>

      {/* Información personal */}
      <Box sx={{ ...fullBleed }}>
        <Card variant="outlined" sx={{ borderRadius:2 }}>
          <CardContent>
            <Stack direction={{ xs:'column', sm:'row' }} alignItems={{ xs:'flex-start', sm:'center' }} justifyContent="space-between" sx={{ mb: 2 }} spacing={1}>
              <Typography variant="h6" fontWeight={800}>Información personal</Typography>
              <Stack direction="row" spacing={1}>
                <Button startIcon={<LockResetIcon/>} variant="outlined" onClick={handleResetPassword}>
                  Contraseña
                </Button>
                <Button startIcon={<SaveIcon/>} variant="contained" onClick={guardarPerfil} disabled={saving}>
                  Guardar cambios
                </Button>
              </Stack>
            </Stack>
            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <TextField
                  label="Teléfono"
                  value={form.phone}
                  onChange={(e)=>setForm(prev=>({ ...prev, phone: e.target.value }))}
                  placeholder="p. ej., +54 9 351 123 4567"
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField
                  label="Contacto de emergencia"
                  value={form.emergencia}
                  onChange={(e)=>setForm(prev=>({ ...prev, emergencia: e.target.value }))}
                  placeholder="Nombre + teléfono"
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField
                  label="Objetivos"
                  value={form.objetivos}
                  onChange={(e)=>setForm(prev=>({ ...prev, objetivos: e.target.value }))}
                  placeholder="p. ej., fuerza, recomposición, movilidad"
                  fullWidth
                />
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      </Box>

      {/* Snackbar */}
      <Snackbar
        open={snack.open}
        autoHideDuration={2600}
        onClose={()=>setSnack(s=>({ ...s, open:false }))}
        anchorOrigin={{ vertical:'bottom', horizontal:'center' }}
      >
        <Alert severity={snack.severity} variant="filled" onClose={()=>setSnack(s=>({ ...s, open:false }))}>
          {snack.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}

/* ---------- Aux components ---------- */

function AvatarBig({ name, photoURL }){
  const initial = (name || '').slice(0,1).toUpperCase() || 'U'
  return (
    <Avatar
      src={photoURL || ''}
      alt={name || 'Usuario'}
      sx={{ width: 64, height: 64, bgcolor: 'primary.main' }}
    >
      {photoURL ? null : initial}
    </Avatar>
  )
}

function RowPair({ left, right }){
  return (
    <Stack direction="row" justifyContent="space-between">
      <Typography variant="body2" color="text.secondary">{left}</Typography>
      <Typography variant="body2" sx={{ ml: 1, fontWeight: 600 }}>{String(right)}</Typography>
    </Stack>
  )
}

function FragmentRowAsistencia({ fecha, nombre, notas }){
  return (
    <>
      <Typography>{fecha ? dayjs(fecha).format('DD/MM/YYYY') : '—'}</Typography>
      <Typography noWrap title={nombre || '—'}>{nombre || '—'}</Typography>
      <Typography sx={{ display:{ xs:'none', sm:'block' } }} noWrap title={notas || '—'}>
        {notas || '—'}
      </Typography>
    </>
  )
}
