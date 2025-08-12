import { useEffect, useMemo, useState } from 'react'
import {
  collection, onSnapshot, orderBy, query, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, limit
} from 'firebase/firestore'
import { db } from '@/firebase/config'
import { useAuth } from '@/context/AuthContext.jsx'
import {
  Box, Typography, Stack, Button, TextField, Autocomplete, Paper,
  Dialog, DialogTitle, DialogContent, DialogActions, Divider
} from '@mui/material'
import { DataGrid } from '@mui/x-data-grid'
import dayjs from 'dayjs'
import { DatePicker, LocalizationProvider } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import 'dayjs/locale/es'

dayjs.locale('es')

const toDateSafe = (v) =>
  v?.toDate ? v.toDate()
  : (v instanceof Date ? v
  : (typeof v === 'number' || typeof v === 'string' ? new Date(v) : null))

export default function Progreso(){
  const { user } = useAuth()
  const [rows,setRows] = useState([])

  // --- carga progreso ---
  useEffect(()=>{
    if(!user) return
    const q = query(collection(db,`users/${user.uid}/progreso`), orderBy('fecha','desc'))
    const unsub = onSnapshot(q, s=> setRows(s.docs.map(d=>({id:d.id, ...d.data()}))))
    return ()=>unsub()
  },[user])

  // --- sugerencias desde planes (últimos 6) + lo ya registrado ---
  const [sugerencias, setSugerencias] = useState([])
  useEffect(()=>{
    if(!user) return
    const q = query(collection(db,`users/${user.uid}/planes`), orderBy('desde','desc'), limit(6))
    const unsub = onSnapshot(q, snap=>{
      const set = new Set()
      snap.docs.forEach(d=>{
        const dias = d.data()?.dias || []
        dias.forEach(day=>{
          (day?.ejercicios || []).forEach(ej=>{
            const n = (ej?.nombre || '').trim()
            if(n) set.add(n)
          })
        })
      })
      rows.forEach(r=>{ if(r?.ejercicio) set.add((r.ejercicio||'').trim()) })
      setSugerencias(Array.from(set).filter(Boolean).sort())
    })
    return ()=>unsub()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[user, rows.length])

  // --- modal agregar (como te gustaba) ---
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fecha, setFecha] = useState(dayjs())
  const [ejercicio, setEjercicio] = useState('')
  const [series, setSeries] = useState('')
  const [reps, setReps] = useState('')
  const [peso, setPeso] = useState('')
  const [notas, setNotas] = useState('')

  const resetForm = ()=>{
    setFecha(dayjs()); setEjercicio(''); setSeries(''); setReps(''); setPeso(''); setNotas('')
  }
  const guardarRegistro = async ()=>{
    if(!user) return
    if(!ejercicio.trim()) return
    setSaving(true)
    try{
      await addDoc(collection(db, `users/${user.uid}/progreso`), {
        fecha: fecha?.toDate ? fecha.toDate() : new Date(),
        ejercicio: ejercicio.trim(),
        series: series?.toString().trim() || '',
        reps: reps?.toString().trim() || '',
        peso: peso?.toString().trim() || '',
        notas: notas?.trim() || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      })
      resetForm()
      setOpen(false)
    } finally {
      setSaving(false)
    }
  }

  // --- edición inline / borrar ---
  const processRowUpdate = async (newRow, oldRow)=>{
    if(!user) return oldRow
    const ref = doc(db, `users/${user.uid}/progreso`, newRow.id)
    const payload = { ...newRow, updatedAt: serverTimestamp() }
    delete payload.id
    await updateDoc(ref, payload)
    return newRow
  }
  const borrar = async (id)=>{
    if(!user) return
    await deleteDoc(doc(db, `users/${user.uid}/progreso`, id))
  }

  // --- columnas (legibles) ---
  const cols = [
    {
      field:'fecha',
      headerName:'Fecha',
      width:120,
      valueGetter:(p)=> {
        const v = p?.row?.fecha
        const dt = toDateSafe(v)
        return dt ? dayjs(dt).format('DD/MM/YYYY') : ''
      }
    },
    {
      field:'ejercicio', headerName:'Ejercicio', flex:1.1, minWidth:180, editable:true,
      renderCell: (p)=> <Box sx={{ whiteSpace:'normal', lineHeight:1.4 }}>{p.value}</Box>
    },
    { field:'series', headerName:'Series', width:100, editable:true },
    { field:'reps', headerName:'Reps', width:100, editable:true },
    { field:'peso', headerName:'Peso (kg)', width:120, editable:true },
    {
      field:'notas', headerName:'Notas', flex:1.4, minWidth:220, editable:true,
      renderCell: (p)=> <Box sx={{ whiteSpace:'normal', lineHeight:1.4 }}>{p.value}</Box>
    },
    {
      field:'acciones',
      headerName:'',
      width:110,
      sortable:false,
      filterable:false,
      renderCell:(p)=>(
        <Button size="small" color="error" onClick={()=>borrar(p.row.id)}>Borrar</Button>
      )
    }
  ]

  // --- tendencia simple por ejercicio (sin RPE) ---
  const [filtroEjercicio, setFiltroEjercicio] = useState('')
  const ejerciciosDisponibles = useMemo(()=>{
    const set = new Set(rows.map(r => (r.ejercicio||'').trim()).filter(Boolean))
    return Array.from(set).sort()
  },[rows])
  const ultimasSesiones = useMemo(()=>{
    if(!filtroEjercicio) return []
    return rows
      .filter(r => (r.ejercicio||'').trim().toLowerCase() === filtroEjercicio.trim().toLowerCase())
      .slice(0, 8) // ya vienen desc por fecha
  },[rows, filtroEjercicio])

  // full-bleed
  const fullBleed = { mx: { xs: -2, sm: -3, md: -4 }, px: { xs: 2, sm: 3, md: 4 } }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="es">
      <Box sx={{ py: 2 }}>
        {/* Header */}
        <Box sx={{ ...fullBleed, mb: 2 }}>
          <Stack direction={{ xs:'column', sm:'row' }} spacing={1} alignItems={{ xs:'stretch', sm:'center' }} justifyContent="space-between">
            <Stack spacing={0.5}>
              <Typography variant="h5" fontWeight={800}>Mi progreso</Typography>
              <Typography variant="body2" color="text.secondary">
                Registrá tus entrenos (fecha, ejercicio, peso, reps). Editá directo en la tabla.
              </Typography>
            </Stack>
            <Button variant="contained" onClick={()=>setOpen(true)}>Agregar registro</Button>
          </Stack>
        </Box>

        {/* Tendencia muy simple */}
        <Box sx={{ ...fullBleed, mb: 2 }}>
          <Paper variant="outlined" sx={{ p: { xs:2, sm:3 }, borderRadius: 2 }}>
            <Stack spacing={2}>
              <Typography variant="subtitle1" fontWeight={700}>Ver tendencia por ejercicio</Typography>
              <Autocomplete
                options={ejerciciosDisponibles}
                value={filtroEjercicio}
                onChange={(_,v)=> setFiltroEjercicio(v || '')}
                renderInput={(p)=><TextField {...p} label="Elegí un ejercicio" placeholder="p. ej., Press banca" />}
              />
              {!!filtroEjercicio && (
                <>
                  <Divider />
                  <Stack spacing={0.75}>
                    {ultimasSesiones.length === 0 ? (
                      <Typography variant="body2" color="text.secondary">Sin registros para “{filtroEjercicio}”.</Typography>
                    ) : (
                      <>
                        <Typography variant="body2" color="text.secondary">
                          Últimas {ultimasSesiones.length} sesiones de <b>{filtroEjercicio}</b>
                        </Typography>
                        <Box sx={{ display:'grid', gridTemplateColumns:'120px 1fr 1fr 1fr', gap: 8, fontSize: 14 }}>
                          <Typography variant="caption" sx={{ opacity:.7 }}>Fecha</Typography>
                          <Typography variant="caption" sx={{ opacity:.7 }}>Peso (kg)</Typography>
                          <Typography variant="caption" sx={{ opacity:.7 }}>Reps</Typography>
                          <Typography variant="caption" sx={{ opacity:.7 }}>Series</Typography>
                          {ultimasSesiones.map((r)=>(
                            <FragmentRow key={r.id}
                              fecha={toDateSafe(r.fecha)}
                              peso={r.peso}
                              reps={r.reps}
                              series={r.series}
                            />
                          ))}
                        </Box>
                      </>
                    )}
                  </Stack>
                </>
              )}
            </Stack>
          </Paper>
        </Box>

        {/* Tabla legible */}
        <Box sx={{ ...fullBleed }}>
          <div style={{ height: 560 }}>
            <DataGrid
              rows={rows || []}
              columns={cols}
              density="standard"
              disableRowSelectionOnClick
              processRowUpdate={processRowUpdate}
              experimentalFeatures={{ newEditingApi: true }}
              getRowId={(r)=> r.id}
              getRowHeight={()=> 'auto'}                // alto automático para celdas con texto
              columnHeaderHeight={44}
              sx={{
                '& .MuiDataGrid-cell': { alignItems:'flex-start', py: 1.25, fontSize: 14 },
                '& .MuiDataGrid-columnHeaders': { fontWeight: 700 }
              }}
            />
          </div>
        </Box>

        {/* Modal Agregar registro */}
        <Dialog open={open} onClose={()=>setOpen(false)} fullWidth maxWidth="sm">
          <DialogTitle>Agregar registro</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <DatePicker
                label="Fecha"
                value={fecha}
                onChange={(v)=> setFecha(v || dayjs())}
                slotProps={{ textField:{ fullWidth:true } }}
              />
              <Autocomplete
                freeSolo
                options={sugerencias}
                value={ejercicio}
                onInputChange={(_,v)=> setEjercicio(v || '')}
                renderInput={(p)=><TextField {...p} label="Ejercicio" placeholder="p. ej., Sentadilla con barra" fullWidth />}
              />
              <Stack direction={{ xs:'column', sm:'row' }} spacing={2}>
                <TextField label="Series" value={series} onChange={(e)=>setSeries(e.target.value)} placeholder="p. ej., 4" fullWidth />
                <TextField label="Reps" value={reps} onChange={(e)=>setReps(e.target.value)} placeholder="p. ej., 8" fullWidth />
                <TextField label="Peso (kg)" value={peso} onChange={(e)=>setPeso(e.target.value)} placeholder="p. ej., 80" fullWidth />
              </Stack>
              <TextField
                label="Notas"
                value={notas}
                onChange={(e)=>setNotas(e.target.value)}
                placeholder="p. ej., cuidar técnica, pausa 1s abajo"
                multiline minRows={2}
                fullWidth
              />
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={()=>setOpen(false)} color="inherit">Cancelar</Button>
            <Button onClick={guardarRegistro} disabled={saving} variant="contained">Guardar</Button>
          </DialogActions>
        </Dialog>
      </Box>
    </LocalizationProvider>
  )
}

/** Fila compacta para la vista de tendencia */
function FragmentRow({ fecha, peso, reps, series }){
  return (
    <>
      <Typography>{fecha ? dayjs(fecha).format('DD/MM/YYYY') : '—'}</Typography>
      <Typography>{peso || '—'}</Typography>
      <Typography>{reps || '—'}</Typography>
      <Typography>{series || '—'}</Typography>
    </>
  )
}
