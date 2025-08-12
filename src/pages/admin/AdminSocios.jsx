// src/pages/admin/AdminSocios.jsx
import { useEffect, useMemo, useState } from 'react'
import {
  collection, onSnapshot, orderBy, query, doc, updateDoc, serverTimestamp, addDoc
} from 'firebase/firestore'
import { db } from '@/firebase/config'
import {
  Box, Grid, Card, CardContent, Typography, TextField, Button, Alert, MenuItem,
  Stack, Chip, Snackbar, Dialog, DialogTitle, DialogContent, DialogActions, Divider,
  Switch, FormControlLabel
} from '@mui/material'
import { DataGrid } from '@mui/x-data-grid'
import { esES as dataGridEsES } from '@mui/x-data-grid/locales'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { getAuth, sendPasswordResetEmail, sendSignInLinkToEmail } from 'firebase/auth'
import dayjs from 'dayjs'
import 'dayjs/locale/es'
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'

dayjs.locale('es')

export default function AdminSocios(){
  const [rows,setRows]=useState([])
  const [msg,setMsg]=useState('')
  const [snackOpen, setSnackOpen] = useState(false)
  const [form,setForm]=useState({
    email:'', displayName:'', role:'member',
    plan:'Mensual 12 clases', creditos:12, vence:''
  })
  const [search, setSearch] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('todos')
  const [mostrarAdmins, setMostrarAdmins] = useState(false)

  // Diálogo de renovación
  const [openRenovar, setOpenRenovar] = useState(false)
  const [selUser, setSelUser] = useState(null)
  const [renovForm, setRenovForm] = useState({ plan:'Mensual 12 clases', creditos:12, vence:dayjs() })

  useEffect(()=>{
    const q = query(collection(db,'users'), orderBy('createdAt','desc'))
    const unsub = onSnapshot(q, s=> setRows(s.docs.map(d=>({id:d.id, ...d.data()}))))
    return ()=>unsub()
  },[])

  const notify = (t)=>{ setMsg(t); setSnackOpen(true) }
  const fmtVence = (v)=>{
    if(!v) return ''
    if(typeof v === 'string') return dayjs(v).isValid()? dayjs(v).format('DD/MM/YYYY') : v
    if(v?.seconds) return dayjs(v.seconds*1000).format('DD/MM/YYYY')
    try { return dayjs(v).format('DD/MM/YYYY') } catch { return '' }
  }
  const estadoMembresia = (m)=>{
    if(!m) return 'sin'
    const vence = m.vence
    if(!vence) return 'sin'
    const isVencida = dayjs(vence).endOf('day').isBefore(dayjs())
    if(isVencida) return 'vencida'
    if((m.creditos ?? 0) <= 0) return 'sin_creditos'
    return (m.estado || 'activa')
  }

  // Para KPIs: SOLO miembros (role !== 'admin')
  const miembros = useMemo(()=> rows.filter(r => (r.role || 'member') !== 'admin'), [rows])
  const adminsCount = useMemo(()=> rows.filter(r => r.role === 'admin').length, [rows])

  const filtered = useMemo(()=>{
    const base = mostrarAdmins ? rows : miembros
    const term = search.trim().toLowerCase()
    return (base || []).filter(r=>{
      const okSearch = !term || [r.displayName, r.email].join(' ').toLowerCase().includes(term)
      if(!okSearch) return false
      if(filtroEstado === 'todos') return true
      return estadoMembresia(r.membresia) === filtroEstado
    })
  },[rows, miembros, mostrarAdmins, search, filtroEstado])

  const cols = [
    {
      field: 'displayName', headerName: 'Nombre', flex: 1.2,
      renderCell: (p)=> (
        <Stack spacing={0.3} sx={{ overflow:'hidden' }}>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth:0 }}>
            <Chip
              size="small"
              label={p.row.role==='admin'?'Admin':'Miembro'}
              color={p.row.role==='admin'?'warning':'default'}
              variant="outlined"
            />
            <Typography variant="body2" sx={{ fontWeight: 600, overflow:'hidden', textOverflow:'ellipsis' }}>
              {p.row.displayName || '—'}
            </Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ overflow:'hidden', textOverflow:'ellipsis' }}>
            {p.row.email}
          </Typography>
        </Stack>
      )
    },
    {
      field: 'membresia',
      headerName: 'Membresía',
      flex: 1.4,
      renderCell: (p)=>{
        const m = p.row.membresia
        if(!m) return <Typography variant="body2" color="text.secondary">Sin datos</Typography>
        const est = estadoMembresia(m)
        const chipMap = {
          activa: { label:'Activa', color:'success' },
          vencida: { label:'Vencida', color:'error' },
          sin_creditos: { label:'Sin créditos', color:'warning' },
          sin: { label:'Sin membresía', color:'default' }
        }
        const cm = chipMap[est] || chipMap.sin
        return (
          <Stack spacing={0.3} sx={{ minWidth:0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, overflow:'hidden', textOverflow:'ellipsis' }}>
              {(m.plan || 'Plan')} — {(m.creditos ?? 0)} créditos
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip size="small" label={cm.label} color={cm.color} variant="outlined" />
              <Typography variant="caption" color="text.secondary">
                Vence: {fmtVence(m.vence) || '—'}
              </Typography>
            </Stack>
          </Stack>
        )
      }
    },
    {
      field: 'acciones', headerName: 'Acciones', width: 360, sortable:false, filterable:false,
      renderCell: (params) => (
        <Stack direction="row" spacing={1.2}>
          <Button size="small" variant="outlined" onClick={()=> abrirRenovar(params.row)} disabled={params.row.role==='admin'}>
            Renovar
          </Button>
          <Button size="small" variant="outlined" onClick={()=> params.row?.email && sendReset(params.row.email)}>
            Enviar reset
          </Button>
          <Button size="small" variant="contained" onClick={()=> toggleRole(params.row)}>
            {params.row?.role==='admin' ? 'Pasar a miembro' : 'Hacer admin'}
          </Button>
        </Stack>
      )
    }
  ]

  /** --------- INVITACIÓN (Magic Link) --------- **/
  const enviarInvitacion = async (e)=>{
    e?.preventDefault?.()
    if(!form.email){ notify('Ingresá un email'); return }
    const emailLower = form.email.trim().toLowerCase()

    // 1) crear invite
    await addDoc(collection(db,'invites'), {
      email: emailLower,
      displayName: form.displayName?.trim() || '',
      role: form.role || 'member',
      membresia: form.role !== 'admin' ? {
        plan: form.plan?.trim() || 'Mensual 12 clases',
        creditos: Number(form.creditos||0),
        vence: form.vence || '',
        estado: 'activa'
      } : null,
      status: 'pending',
      createdAt: serverTimestamp()
    })

    // 2) enviar magic link
    const auth = getAuth()
    const actionCodeSettings = {
      url: `${window.location.origin}/login`,
      handleCodeInApp: true
    }
    await sendSignInLinkToEmail(auth, emailLower, actionCodeSettings)

    setForm({ email:'', displayName:'', role:'member', plan:'Mensual 12 clases', creditos:12, vence:'' })
    notify('Invitación enviada ✅. El socio recibirá un enlace para ingresar.')
  }

  /** --------- LEGACY: crear usuario en Auth + reset --------- **/
  const crearAuth = async ()=>{
    try{
      const fx = getFunctions(); const call = httpsCallable(fx,'adminCreateUser')
      const res = await call({ email: form.email, displayName: form.displayName, role: form.role })
      const auth = getAuth(); await sendPasswordResetEmail(auth, res.data.email)
      notify(`Cuenta creada para ${res.data.email}. Enviamos email para fijar clave.`)
    }catch(e){ notify('Error: '+(e.message||e)) }
  }

  const abrirRenovar = (u)=>{
    setSelUser(u)
    const m = u?.membresia || {}
    setRenovForm({
      plan: m.plan || 'Mensual 12 clases',
      creditos: Number(m.creditos ?? 12),
      vence: m.vence ? dayjs(m.vence) : dayjs()
    })
    setOpenRenovar(true)
  }
  const guardarRenovacion = async ()=>{
    if(!selUser) return
    await updateDoc(doc(db,'users',selUser.id), {
      membresia: {
        ...(selUser.membresia||{}),
        plan: renovForm.plan,
        creditos: Number(renovForm.creditos||0),
        vence: renovForm.vence?.format('YYYY-MM-DD'),
        estado: 'activa'
      }
    })
    setOpenRenovar(false)
    setSelUser(null)
    notify('Membresía renovada ✅')
  }

  const toggleRole = async (u)=>{
    const toAdmin = u.role !== 'admin'
    await updateDoc(doc(db,'users',u.id), { role: toAdmin ? 'admin' : 'member' })
    if (toAdmin) notify('Usuario promovido a admin'); else notify('Usuario pasado a miembro')
  }

  const sendReset = async (email)=>{
    try{
      const auth = getAuth()
      await sendPasswordResetEmail(auth, email)
      notify('Enviamos email para restablecer la contraseña.')
    }catch(e){ notify('Error: '+(e.message||e)) }
  }

  const stats = useMemo(()=>{
    const total = miembros.length
    const activas = miembros.filter(r=> estadoMembresia(r.membresia)==='activa').length
    const vencidas = miembros.filter(r=> estadoMembresia(r.membresia)==='vencida').length
    const sinCred = miembros.filter(r=> estadoMembresia(r.membresia)==='sin_creditos').length
    return { total, activas, vencidas, sinCred }
  },[miembros])

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="es">
      <Box sx={{ p:{ xs:2, md:3 } }}>
        <Grid container spacing={3}>
          {/* ALTA DE SOCIO / ADMIN */}
          <Grid item xs={12} md={5}>
            <Card sx={{ borderRadius:3, overflow:'hidden' }}>
              <CardContent>
                <Stack spacing={0.5} sx={{ mb: 1 }}>
                  <Typography variant="h6" fontWeight={800}>Nuevo usuario</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Invitá por email (recomendado) o creá una cuenta y enviá reset de clave.
                  </Typography>
                </Stack>
                {msg && <Alert severity="info" sx={{ my:1 }}>{msg}</Alert>}

                <Stack spacing={2} sx={{ mt:1 }}>
                  <TextField label="Email" type="email" fullWidth value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required/>
                  <TextField label="Nombre" fullWidth value={form.displayName} onChange={e=>setForm({...form,displayName:e.target.value})}/>

                  <TextField select label="Rol" fullWidth value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>
                    <MenuItem value="member">Miembro</MenuItem>
                    <MenuItem value="admin">Admin</MenuItem>
                  </TextField>

                  {form.role !== 'admin' && (
                    <>
                      <Divider sx={{ my:1 }} />
                      <Typography variant="subtitle2">Membresía inicial</Typography>
                      <Stack direction={{ xs:'column', sm:'row' }} spacing={2}>
                        <TextField label="Plan" fullWidth value={form.plan} onChange={e=>setForm({...form,plan:e.target.value})}/>
                        <TextField label="Créditos" type="number" sx={{ width: 200 }} value={form.creditos} onChange={e=>setForm({...form,creditos:e.target.value})}/>
                        <TextField label="Vence" type="date" InputLabelProps={{shrink:true}} sx={{ width: 220 }} value={form.vence} onChange={e=>setForm({...form,vence:e.target.value})}/>
                      </Stack>
                    </>
                  )}

                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    <Button type="button" variant="outlined" onClick={enviarInvitacion}>
                      Invitar por email (magic link)
                    </Button>
                    <Button type="button" variant="contained" onClick={crearAuth}>
                      Crear cuenta Auth (reset)
                    </Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          {/* LISTADO + ACCIONES */}
          <Grid item xs={12} md={7}>
            <Card sx={{ borderRadius:3, overflow:'hidden' }}>
              <CardContent sx={{ display:'flex', flexDirection:'column', minHeight:{ xs:420, md:560 } }}>
                <Stack spacing={1.5} sx={{ flex:1, minHeight:0 }}>
                  <Stack
                    direction={{ xs:'column', sm:'row' }}
                    alignItems={{ xs:'flex-start', sm:'center' }}
                    justifyContent="space-between"
                    spacing={1}
                  >
                    <Typography variant="h6" fontWeight={800}>Socios</Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap">
                      <Chip label={`Total: ${stats.total}`} variant="outlined" />
                      <Chip label={`Activas: ${stats.activas}`} color="success" variant="outlined" />
                      <Chip label={`Vencidas: ${stats.vencidas}`} color="error" variant="outlined" />
                      <Chip label={`Sin créditos: ${stats.sinCred}`} color="warning" variant="outlined" />
                      <Chip label={`Admins: ${adminsCount}`} color="warning" variant="outlined" />
                    </Stack>
                  </Stack>

                  <Stack
                    direction={{ xs:'column', sm:'row' }}
                    spacing={1.5}
                    alignItems={{ xs:'flex-start', sm:'center' }}
                    sx={{ flexWrap:'wrap' }}
                  >
                    <TextField
                      placeholder="Buscar por nombre o email…"
                      value={search}
                      onChange={(e)=>setSearch(e.target.value)}
                      fullWidth
                    />
                    <TextField
                      select
                      label="Estado"
                      value={filtroEstado}
                      onChange={(e)=>setFiltroEstado(e.target.value)}
                      sx={{ width: 240 }}
                    >
                      <MenuItem value="todos">Todos</MenuItem>
                      <MenuItem value="activa">Activa</MenuItem>
                      <MenuItem value="vencida">Vencida</MenuItem>
                      <MenuItem value="sin_creditos">Sin créditos</MenuItem>
                      <MenuItem value="sin">Sin membresía</MenuItem>
                    </TextField>
                    <FormControlLabel
                      control={<Switch checked={mostrarAdmins} onChange={(e)=>setMostrarAdmins(e.target.checked)} />}
                      label="Mostrar admins"
                      sx={{ ml:{ sm:1 } }}
                    />
                  </Stack>

                  <Box
                    sx={{
                      height:{ xs:420, md:560 },
                      width:'100%',
                      '& .MuiDataGrid-columnHeaders': { fontWeight: 700 },
                    }}
                  >
                    <DataGrid
                      rows={filtered || []}
                      columns={cols}
                      getRowId={(r)=> r.id || r.uid || r.email}
                      rowHeight={60}
                      headerHeight={56}
                      density="standard"
                      disableRowSelectionOnClick
                      pageSizeOptions={[10, 25, 50]}
                      initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
                      localeText={dataGridEsES.components.MuiDataGrid.defaultProps.localeText}
                      sx={{
                        '& .MuiDataGrid-cell': { py: 1.2, overflow:'hidden' },
                      }}
                    />
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Diálogo Renovar */}
        <Dialog open={openRenovar} onClose={()=>setOpenRenovar(false)} fullWidth maxWidth="sm">
          <DialogTitle>Renovar membresía {selUser ? `— ${selUser.displayName || selUser.email}` : ''}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ mt:1 }}>
              <TextField label="Plan" fullWidth value={renovForm.plan} onChange={e=>setRenovForm({...renovForm, plan:e.target.value})}/>
              <TextField label="Créditos" type="number" sx={{ width: 200 }} value={renovForm.creditos} onChange={e=>setRenovForm({...renovForm, creditos:e.target.value})}/>
              <DatePicker
                label="Vence"
                value={renovForm.vence}
                onChange={(v)=> setRenovForm({...renovForm, vence: v || dayjs()})}
                slotProps={{ textField:{ fullWidth:true } }}
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={()=>setOpenRenovar(false)}>Cancelar</Button>
            <Button variant="contained" onClick={guardarRenovacion}>Guardar</Button>
          </DialogActions>
        </Dialog>

        <Snackbar open={snackOpen} autoHideDuration={2400} onClose={()=>setSnackOpen(false)} anchorOrigin={{ vertical:'bottom', horizontal:'center' }}>
          <Alert severity="success" variant="filled" onClose={()=>setSnackOpen(false)}>{msg}</Alert>
        </Snackbar>
      </Box>
    </LocalizationProvider>
  )
}
