// src/pages/admin/AdminClases.jsx
import { useEffect, useMemo, useState } from 'react'
import {
  addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query,
  serverTimestamp, Timestamp
} from 'firebase/firestore'
import { db } from '@/firebase/config'
import {
  Box, Grid, Card, CardContent, Typography, TextField, Button, Stack, Snackbar,
  Alert, Switch, FormControlLabel, MenuItem, Divider, Chip
} from '@mui/material'
import { DataGrid } from '@mui/x-data-grid'
import AddCircleIcon from '@mui/icons-material/AddCircle'
import TodayIcon from '@mui/icons-material/Today'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline'

// —— utils
const clamp = (n, min, max) => Math.min(Math.max(Number(n || 0), min), max)
const roundTo5 = (d) => {
  const m = d.getMinutes()
  const r = Math.round(m / 5) * 5
  d.setMinutes(r, 0, 0)
  return d
}
// datetime-local <-> Date
const toLocalInput = (date) => {
  if (!date) return ''
  const pad = (v) => String(v).padStart(2, '0')
  const y = date.getFullYear()
  const m = pad(date.getMonth() + 1)
  const d = pad(date.getDate())
  const hh = pad(date.getHours())
  const mm = pad(date.getMinutes())
  return `${y}-${m}-${d}T${hh}:${mm}`
}
const fromLocalInput = (value) => {
  // value = "YYYY-MM-DDTHH:mm" en tz local
  const d = new Date(value)
  return isNaN(d.getTime()) ? null : d
}
const fmtAR = (dateLike) => {
  let d = null
  const v = dateLike
  if (!v) return 'Sin fecha'
  if (v?.toDate) d = v.toDate()
  else if (typeof v?.seconds === 'number') d = new Date(v.seconds * 1000)
  else if (v instanceof Date) d = v
  else d = new Date(v)
  return isNaN(d?.getTime()) ? 'Fecha inválida' : d.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
}

export default function AdminClases(){
  const [rows, setRows] = useState([])
  const [hidePast, setHidePast] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState({ open:false, type:'success', msg:'' })

  // —— form state
  const [form, setForm] = useState({
    titulo: 'Funcional',
    coach: '',
    cupos: 12,
    fecha: toLocalInput(roundTo5(new Date(Date.now() + 60*60*1000))), // default: +1h redondeado
  })

  // —— live query
  useEffect(()=>{
    const q = query(collection(db,'clases'), orderBy('fecha','asc'))
    const unsub = onSnapshot(q, s => setRows(s.docs.map(d => ({ id: d.id, ...d.data() }))))
    return () => unsub()
  },[])

  // —— derived
  const visibleRows = useMemo(()=>{
    if (!hidePast) return rows
    const now = Date.now()
    return rows.filter(r=>{
      const t = r.fecha?.toDate ? r.fecha.toDate().getTime() : (r.fecha?.seconds ? r.fecha.seconds * 1000 : new Date(r.fecha || 0).getTime())
      return t >= now - 60*1000 // tolerancia 1 min
    })
  },[rows, hidePast])

  // —— columns (DataGrid v7)
  const cols = [
    {
      field: 'fecha',
      headerName: 'Fecha',
      flex: 1.2,
      valueFormatter: (value) => fmtAR(value),
      sortComparator: (a,b) => {
        const ta = (a?.toDate ? a.toDate() : new Date(a || 0))?.getTime?.() ?? 0
        const tb = (b?.toDate ? b.toDate() : new Date(b || 0))?.getTime?.() ?? 0
        return ta - tb
      }
    },
    { field: 'titulo', headerName: 'Título', flex: 1 },
    { field: 'coach', headerName: 'Coach', flex: 1,
      renderCell: ({ value }) => value ? value : <Chip size="small" label="Sin asignar" variant="outlined" />
    },
    { field: 'cupos', headerName: 'Cupos', width: 90,
      valueFormatter: v => Number(v ?? 0)
    },
    { field: 'cuposOcupados', headerName: 'Ocupados', width: 110,
      valueFormatter: v => Number(v ?? 0)
    },
    {
      field: 'acciones',
      headerName: '',
      width: 110,
      sortable: false,
      renderCell: ({ row }) => (
        <Button
          size="small"
          variant="outlined"
          color="error"
          startIcon={<DeleteOutlineIcon/>}
          onClick={() => row?.id && del(row.id)}
        >
          Borrar
        </Button>
      )
    }
  ]

  // —— quick helpers
  const setNowPlus1h = () => {
    const d = roundTo5(new Date(Date.now() + 60*60*1000))
    setForm(f => ({ ...f, fecha: toLocalInput(d) }))
  }

  // —— actions
  const save = async (e) => {
    e?.preventDefault?.()
    try {
      setSaving(true)
      if (!form.titulo?.trim()) throw new Error('Completá el título')
      const cupos = clamp(form.cupos, 1, 1000)
      if (!form.fecha) throw new Error('Seleccioná fecha y hora')
      const localDate = fromLocalInput(form.fecha)
      if (!localDate) throw new Error('Fecha inválida')
      if (localDate.getTime() < Date.now()) throw new Error('La fecha no puede ser en el pasado')

      await addDoc(collection(db, 'clases'), {
        titulo: form.titulo.trim(),
        coach: (form.coach || '').trim(),
        cupos,
        cuposOcupados: 0,
        fecha: Timestamp.fromDate(localDate),   // fecha real de la clase
        createdAt: serverTimestamp(),           // audit
      })

      setForm({
        titulo: 'Funcional',
        coach: '',
        cupos: 12,
        fecha: toLocalInput(roundTo5(new Date(Date.now() + 60*60*1000))),
      })
      setToast({ open:true, type:'success', msg:'Clase creada ✅' })
    } catch (err) {
      setToast({ open:true, type:'error', msg: err?.message || 'Error al guardar' })
    } finally {
      setSaving(false)
    }
  }

  const del = async (id) => {
    try {
      await deleteDoc(doc(db,'clases', id))
      setToast({ open:true, type:'success', msg:'Clase eliminada' })
    } catch (err) {
      setToast({ open:true, type:'error', msg: err?.message || 'No se pudo eliminar' })
    }
  }

  return (
    <Box sx={{ p:{ xs:2, md:3 } }}>
      <Grid container spacing={2}>
        {/* Formulario */}
        <Grid item xs={12} md={4}>
          <Card sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <CardContent component="form" onSubmit={save}>
              <Stack spacing={1}>
                <Typography variant="h6" fontWeight={800}>Nueva clase</Typography>
                <TextField
                  label="Título"
                  fullWidth
                  value={form.titulo}
                  onChange={e=>setForm(f=>({...f, titulo:e.target.value}))}
                  inputProps={{ maxLength: 60 }}
                />
                <TextField
                  label="Coach"
                  fullWidth
                  placeholder="Nombre del coach"
                  value={form.coach}
                  onChange={e=>setForm(f=>({...f, coach:e.target.value}))}
                  inputProps={{ maxLength: 60 }}
                />
                <TextField
                  label="Cupos"
                  type="number"
                  value={form.cupos}
                  onChange={e=>setForm(f=>({...f, cupos: e.target.value }))}
                  inputProps={{ min:1, max:1000 }}
                />
                <TextField
                  label="Fecha"
                  type="datetime-local"
                  value={form.fecha}
                  onChange={e=>setForm(f=>({...f, fecha:e.target.value}))}
                  InputLabelProps={{ shrink:true }}
                />
                <Stack direction="row" spacing={1}>
                  <Button
                    type="button"
                    variant="outlined"
                    startIcon={<TodayIcon/>}
                    onClick={setNowPlus1h}
                  >
                    Hoy +1h
                  </Button>
                  <Button
                    type="submit"
                    variant="contained"
                    startIcon={<AddCircleIcon/>}
                    disabled={saving}
                  >
                    {saving ? 'Guardando…' : 'Guardar'}
                  </Button>
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Listado */}
        <Grid item xs={12} md={8}>
          <Card sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <CardContent sx={{ display:'flex', flexDirection:'column', minHeight: 420 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                <Typography variant="h6" fontWeight={800}>Clases</Typography>
                <FormControlLabel
                  control={<Switch checked={hidePast} onChange={(e)=>setHidePast(e.target.checked)} />}
                  label="Ocultar pasadas"
                />
              </Stack>
              <Divider sx={{ my:1 }} />
              <Box
                sx={{
                  // Contención de altura para evitar desbordes y saltos
                  height: { xs: 420, md: 520 },
                  width: '100%',
                  '& .MuiDataGrid-columnHeaders': { fontWeight: 700 }
                }}
              >
                <DataGrid
                  rows={visibleRows}
                  columns={cols}
                  density="compact"
                  disableRowSelectionOnClick
                  getRowId={(r)=> r.id}
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={()=>setToast(t=>({ ...t, open:false }))}
        anchorOrigin={{ vertical:'bottom', horizontal:'center' }}
      >
        <Alert severity={toast.type} onClose={()=>setToast(t=>({ ...t, open:false }))} variant="filled">
          {toast.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}
