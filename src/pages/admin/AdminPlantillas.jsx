import { useEffect, useMemo, useState, useCallback } from 'react'
import {
  collection, addDoc, onSnapshot, orderBy, query, serverTimestamp,
  deleteDoc, doc, updateDoc
} from 'firebase/firestore'
import { db } from '@/firebase/config'
import {
  Box, Grid, Card, CardContent, Typography, TextField, Button, Stack,
  IconButton, Divider, Snackbar, Alert, Chip, Autocomplete, Tooltip,
  ToggleButtonGroup, ToggleButton, Switch, FormControlLabel, Accordion,
  AccordionSummary, AccordionDetails
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { DataGrid } from '@mui/x-data-grid'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import FileCopyIcon from '@mui/icons-material/FileCopy'
import SendIcon from '@mui/icons-material/Send'
import SaveIcon from '@mui/icons-material/Save'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import PrintIcon from '@mui/icons-material/Print'
import CancelIcon from '@mui/icons-material/Cancel'
import dayjs from 'dayjs'
import 'dayjs/locale/es'
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import PlanViewer from '@/components/PlanViewer.jsx'

dayjs.locale('es')

// Presets
const PRESETS = [
  { tag: 'Pecho/Tríceps', ejercicios: [
    { nombre:'Press banca', series:'4', reps:'8-10', carga:'RPE 7-8', notas:'1-2 reps en recámara' },
    { nombre:'Press inclinado mancuernas', series:'3', reps:'10-12', carga:'RPE 7', notas:'' },
    { nombre:'Aperturas', series:'3', reps:'12-15', carga:'Ligero', notas:'Controlar excéntrica' },
    { nombre:'Fondos paralelas', series:'3', reps:'8-10', carga:'Peso corporal', notas:'' },
    { nombre:'Extensión tríceps polea', series:'3', reps:'12-15', carga:'RPE 8', notas:'' },
  ]},
  { tag: 'Espalda/Bíceps', ejercicios: [
    { nombre:'Dominadas', series:'4', reps:'6-10', carga:'Peso corporal', notas:'' },
    { nombre:'Remo con barra', series:'4', reps:'6-8', carga:'RPE 8', notas:'Espalda neutra' },
    { nombre:'Jalón al pecho', series:'3', reps:'10-12', carga:'RPE 7', notas:'' },
    { nombre:'Curl barra', series:'3', reps:'8-10', carga:'RPE 8', notas:'' },
    { nombre:'Curl alterno', series:'3', reps:'12-15', carga:'Ligero', notas:'' },
  ]},
  { tag: 'Piernas/Glúteos', ejercicios: [
    { nombre:'Sentadilla', series:'4', reps:'6-8', carga:'RPE 8', notas:'' },
    { nombre:'Prensa', series:'3', reps:'10-12', carga:'RPE 8', notas:'' },
    { nombre:'Peso muerto rumano', series:'3', reps:'8-10', carga:'RPE 7', notas:'' },
    { nombre:'Extensión de cuádriceps', series:'3', reps:'12-15', carga:'Ligero', notas:'' },
    { nombre:'Elevación de talones', series:'3', reps:'12-15', carga:'—', notas:'Pausa al final' },
  ]},
]

// Día base
const DIA_BASE = (n=1) => ({
  id: crypto.randomUUID(),
  titulo: `Día ${n}`,
  foco: 'general',
  ejercicios: [ { nombre: '', series: '', reps: '', carga: '', notas: '' } ]
})

export default function AdminPlantillas(){
  const [rows,setRows]=useState([])
  const [usuarios, setUsuarios] = useState([])
  const [planesCliente, setPlanesCliente] = useState([])
  const [editingPlanId, setEditingPlanId] = useState(null)

  const [form,setForm]=useState({
    titulo:'Plan Semanal Base',
    detalle:'',                    // solo NOTAS del profe
    dias: [DIA_BASE(1)],
    cliente: null,
    desde: dayjs(),
    estiloVista: 'tabla',
  })
  const [mostrarResumen, setMostrarResumen] = useState(false)
  const [msg, setMsg] = useState('')
  const [openMsg, setOpenMsg] = useState(false)

  // Ctrl/Cmd+S
  const handleKeySave = useCallback((e)=>{
    if((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='s'){
      e.preventDefault()
      editingPlanId ? saveCambios() : savePlantilla()
    }
  },[form, editingPlanId])
  useEffect(()=>{ 
    window.addEventListener('keydown', handleKeySave); 
    return ()=>window.removeEventListener('keydown', handleKeySave) 
  },[handleKeySave])

  // PLANTILLAS
  useEffect(()=>{
    const q = query(collection(db,'plantillas'), orderBy('createdAt','desc'))
    const unsub = onSnapshot(q, s=> setRows(s.docs.map(d=>({id:d.id, ...d.data()}))))
    return ()=>unsub()
  },[])

  // USUARIOS
  useEffect(()=>{
    const q = query(collection(db,'users'), orderBy('displayName','asc'))
    const unsub = onSnapshot(q, s=>{
      const list = s.docs.map(d=>({ id:d.id, ...d.data() }))
        .filter(u => (u.role ?? 'member') !== 'admin')
      setUsuarios(list)
    })
    return ()=>unsub()
  },[])

  // PLANES DEL CLIENTE
  useEffect(()=>{
    if(!form.cliente?.id){
      setPlanesCliente([])
      setEditingPlanId(null)
      return
    }
    const q = query(collection(db, `users/${form.cliente.id}/planes`), orderBy('desde','desc'))
    const unsub = onSnapshot(q, s=>{
      const list = s.docs.map(d=>({ id:d.id, ...d.data() }))
      setPlanesCliente(list)
    })
    return ()=>unsub()
  },[form.cliente?.id])

  // COLS
  const colsPlantillas=[
    { field:'titulo', headerName:'Título', flex:1.1 },
    {
      field:'detalle',
      headerName:'Notas',
      flex:1.6,
      valueGetter:(p)=> (p?.row?.detalle || '').replace(/\n/g,' ').slice(0,120) + ((p?.row?.detalle?.length||0)>120?'…':'')
    },
    {
      field:'diasCount',
      headerName:'Días',
      width:90,
      valueGetter:(p)=> Array.isArray(p?.row?.dias) ? p.row.dias.length : 0
    },
    { field:'acciones', headerName:'', width:260, renderCell:(p)=>(
      <Stack direction="row" spacing={1}>
        <Button size="small" variant="outlined" startIcon={<FileCopyIcon/>} onClick={()=>cargarPlantilla(p.row)}>Usar</Button>
        <Button size="small" variant="outlined" onClick={()=>duplicarPlantilla(p.row)}>Duplicar</Button>
        <Button size="small" color="error" variant="outlined" startIcon={<DeleteIcon/>} onClick={()=>delPlantilla(p.row.id)}>Borrar</Button>
      </Stack>
    )}
  ]

  const colsPlanesCliente = [
    {
      field:'semana',
      headerName:'Semana',
      width:140,
      valueGetter:(params)=> params?.row?.semana ?? ''
    },
    { field:'titulo', headerName:'Título', flex:1 },
    {
      field:'desde',
      headerName:'Desde',
      width:110,
      valueGetter:(params)=>{
        const v = params?.row?.desde
        const date =
          v?.toDate ? v.toDate()
          : (v instanceof Date ? v
          : (typeof v==='number' || typeof v==='string' ? new Date(v) : null))
        return (date && !isNaN(date)) ? dayjs(date).format('DD/MM') : ''
      }
    },
    {
      field:'hasta',
      headerName:'Hasta',
      width:110,
      valueGetter:(params)=>{
        const v = params?.row?.hasta
        const date =
          v?.toDate ? v.toDate()
          : (v instanceof Date ? v
          : (typeof v==='number' || typeof v==='string' ? new Date(v) : null))
        return (date && !isNaN(date)) ? dayjs(date).format('DD/MM') : ''
      }
    },
    {
      field:'acciones',
      headerName:'',
      width:280,
      renderCell:(p)=>(
        <Stack direction="row" spacing={1}>
          <Button size="small" variant="outlined" onClick={()=>editarPlan(p.row)}>Editar</Button>
          <Button size="small" variant="outlined" startIcon={<FileCopyIcon/>} onClick={()=>duplicarPlanCliente(p.row)}>Duplicar</Button>
          <Button size="small" color="error" variant="outlined" startIcon={<DeleteIcon/>} onClick={()=>borrarPlanCliente(p.row.id)}>Borrar</Button>
        </Stack>
      )
    }
  ]

  const notificar = (t) => { setMsg(t); setOpenMsg(true) }

  // CRUD Plantillas
  const delPlantilla = (id)=> deleteDoc(doc(db,'plantillas',id))
  const duplicarPlantilla = async (pl) => {
    const payload = { ...pl, createdAt: serverTimestamp() }
    delete payload.id
    await addDoc(collection(db,'plantillas'), payload)
    notificar('Plantilla duplicada ✅')
  }

  // Editor días/ejercicios
  const addDia = () => setForm(f=> ({ ...f, dias: [...f.dias, DIA_BASE(f.dias.length+1)] }))
  const rmDia = (idx) => setForm(f=> ({ ...f, dias: f.dias.filter((_,i)=>i!==idx) }))
  const updDia = (idx, patch) => setForm(f=>{
    const d=[...f.dias]; d[idx] = { ...d[idx], ...patch }; return { ...f, dias:d }
  })
  const addEj = (idxDia) => setForm(f=>{
    const d=[...f.dias]; d[idxDia].ejercicios = [...d[idxDia].ejercicios, { nombre:'', series:'', reps:'', carga:'', notas:'' }]
    return { ...f, dias:d }
  })
  const rmEj = (idxDia, idxEj) => setForm(f=>{
    const d=[...f.dias]; d[idxDia].ejercicios = d[idxDia].ejercicios.filter((_,i)=>i!==idxEj)
    // 👇 FIX: objeto correcto, sin paréntesis/quote extra
    if(d[idxDia].ejercicios.length===0) d[idxDia].ejercicios = [ { nombre:'', series:'', reps:'', carga:'', notas:'' } ]
    return { ...f, dias:d }
  })
  const updEj = (idxDia, idxEj, field, val) => setForm(f=>{
    const d=[...f.dias]; const ej = { ...d[idxDia].ejercicios[idxEj], [field]: val }; d[idxDia].ejercicios[idxEj]=ej
    return { ...f, dias:d }
  })
  const insertarPreset = (idxDia, ejercicios) => setForm(f=>{
    const d=[...f.dias]; d[idxDia].ejercicios = [...d[idxDia].ejercicios, ...ejercicios]; return { ...f, dias:d }
  })

  // Resumen auto (solo preview)
  const resumenAuto = useMemo(()=>{
    const lines = []
    form.dias.forEach((d)=>{
      const cant = d.ejercicios.filter(e=>e.nombre?.trim()).length
      const foco = d.foco && d.foco!=='general' ? ` · ${d.foco}` : ''
      lines.push(`• ${d.titulo}${foco} — ${cant} ejercicios`)
    })
    return lines.join('\n')
  },[form.dias])

  // Guardar como PLANTILLA
  const savePlantilla = async ()=>{
    const payload = {
      titulo: form.titulo?.trim() || 'Plan semanal',
      detalle: form.detalle?.trim() || '',
      dias: form.dias,
      createdAt: serverTimestamp()
    }
    await addDoc(collection(db,'plantillas'), payload)
    notificar('Plantilla guardada ✅')
  }

  // Cargar PLANTILLA en editor
  const cargarPlantilla = (pl) => {
    setForm(f=> ({
      ...f,
      titulo: pl.titulo || f.titulo,
      detalle: pl.detalle || '',
      dias: Array.isArray(pl.dias) && pl.dias.length ? pl.dias : [DIA_BASE(1)]
    }))
    notificar('Plantilla cargada en el editor')
  }

  // Utils
  function etiquetaSemana(desdeDayjs){
    const d0 = (desdeDayjs||dayjs()).startOf('week') // domingo
    const lunes = d0.add(1,'day')
    const domingo = d0.add(7,'day')
    return `${lunes.format('DD/MM')} - ${domingo.format('DD/MM')}`
  }

  // Asignar NUEVO plan
  const asignarACliente = async ()=>{
    if(!form.cliente?.id){ notificar('Seleccioná un cliente'); return }
    const etiqueta = etiquetaSemana(form.desde)
    const payload = {
      titulo: form.titulo?.trim() || 'Plan semanal',
      detalle: form.detalle?.trim() || '',
      dias: form.dias,
      semana: etiqueta,
      desde: form.desde?.toDate ? form.desde.toDate() : (dayjs.isDayjs(form.desde) ? form.desde.toDate() : new Date()),
      hasta: dayjs(form.desde).add(6,'day').toDate(),
      plantillaId: null,
      createdAt: serverTimestamp()
    }
    await addDoc(collection(db, `users/${form.cliente.id}/planes`), payload)
    notificar(`Plan enviado a ${form.cliente.displayName || form.cliente.email} ✅`)
  }

  // EDITAR plan existente
  const editarPlan = (pl)=>{
    const desde = pl.desde?.toDate ? pl.desde.toDate() : (pl.desde instanceof Date ? pl.desde : new Date())
    setForm(f=>({
      ...f,
      titulo: pl.titulo || 'Plan semanal',
      detalle: pl.detalle || '',
      dias: Array.isArray(pl.dias) && pl.dias.length ? pl.dias : [DIA_BASE(1)],
      desde: dayjs(desde)
    }))
    setEditingPlanId(pl.id)
    notificar('Modo edición activado')
  }

  const saveCambios = async ()=>{
    if(!form.cliente?.id || !editingPlanId){ notificar('No hay plan en edición'); return }
    const etiqueta = etiquetaSemana(form.desde)
    const ref = doc(db, `users/${form.cliente.id}/planes`, editingPlanId)
    const payload = {
      titulo: form.titulo?.trim() || 'Plan semanal',
      detalle: form.detalle?.trim() || '',
      dias: form.dias,
      semana: etiqueta,
      desde: form.desde?.toDate ? form.desde.toDate() : (dayjs.isDayjs(form.desde) ? form.desde.toDate() : new Date()),
      hasta: dayjs(form.desde).add(6,'day').toDate(),
      updatedAt: serverTimestamp()
    }
    await updateDoc(ref, payload)
    notificar('Cambios guardados ✅')
    setEditingPlanId(null)
  }

  const cancelarEdicion = ()=>{
    setEditingPlanId(null)
    notificar('Edición cancelada')
  }

  const duplicarPlanCliente = async (pl)=>{
    if(!form.cliente?.id) return
    const copia = { ...pl }
    delete copia.id
    copia.createdAt = serverTimestamp()
    await addDoc(collection(db, `users/${form.cliente.id}/planes`), copia)
    notificar('Plan duplicado para el cliente ✅')
  }

  const borrarPlanCliente = async (id)=>{
    if(!form.cliente?.id) return
    await deleteDoc(doc(db, `users/${form.cliente.id}/planes`, id))
    if(editingPlanId === id) setEditingPlanId(null)
    notificar('Plan eliminado ❌')
  }

  // UI utils
  const copiarDetalle = async ()=>{
    const txt = form.detalle?.trim() || ''
    try{ await navigator.clipboard.writeText(txt); notificar('Notas copiadas') }
    catch{ notificar('No se pudo copiar (permiso del navegador)') }
  }
  const imprimirPreview = ()=>{
    const n = window.open('', '_blank')
    const etiqueta = etiquetaSemana(form.desde)
    const html = `
      <html><head><title>${form.titulo} — ${etiqueta}</title>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"/>
      <style>body{background:#0f1216;color:#e5e7eb;font-family:Inter,system-ui,Arial;margin:24px}</style>
      </head><body id="print-root"></body></html>`
    n.document.write(html); n.document.close()
    const wrap = n.document.getElementById('print-root')
    const temp = document.getElementById('admin-plan-preview')
    if (wrap && temp) wrap.innerHTML = temp.innerHTML
    n.focus(); n.print(); n.close()
  }

  return (
    <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="es">
      <Box>
        <Grid container spacing={2}>
          {/* Editor (izquierda) */}
          <Grid item xs={12} md={5}>
            <Card>
              <CardContent>
                {/* Toolbar superior */}
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                  <Typography variant="h6" fontWeight={800}>
                    {editingPlanId ? 'Editar plan del socio' : 'Editor de plan'}
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    {!editingPlanId && (
                      <Tooltip title="Guardar como plantilla (Ctrl/Cmd + S)">
                        <span>
                          <Button startIcon={<SaveIcon/>} size="small" onClick={savePlantilla} variant="contained">
                            Guardar
                          </Button>
                        </span>
                      </Tooltip>
                    )}
                    {editingPlanId ? (
                      <>
                        <Tooltip title="Guardar cambios al plan del socio (Ctrl/Cmd + S)">
                          <span>
                            <Button startIcon={<SaveIcon/>} size="small" onClick={saveCambios} variant="contained">
                              Guardar cambios
                            </Button>
                          </span>
                        </Tooltip>
                        <Button startIcon={<CancelIcon/>} size="small" onClick={cancelarEdicion} color="inherit" variant="outlined">
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <Tooltip title="Asignar a cliente seleccionado">
                        <span>
                          <Button startIcon={<SendIcon/>} size="small" onClick={asignarACliente} variant="outlined">
                            Asignar
                          </Button>
                        </span>
                      </Tooltip>
                    )}
                  </Stack>
                </Stack>

                <Divider sx={{ mb: 2 }} />

                <Stack spacing={2}>
                  {/* Título */}
                  <TextField
                    label="Título del plan"
                    fullWidth
                    value={form.titulo}
                    onChange={(e)=>setForm({...form, titulo:e.target.value})}
                  />

                  {/* Cliente + Semana */}
                  <Stack direction={{ xs:'column', sm:'row' }} spacing={2}>
                    <Autocomplete
                      options={usuarios}
                      getOptionLabel={(o)=> o.displayName ? `${o.displayName} — ${o.email}` : (o.email || '')}
                      value={form.cliente}
                      onChange={(_,v)=> { setForm({...form, cliente:v || null}); setEditingPlanId(null) }}
                      renderInput={(p)=><TextField {...p} label="Cliente" placeholder="Elegí a quién asignar/editar..." />}
                      fullWidth
                    />
                    <DatePicker
                      label="Semana (desde)"
                      value={form.desde}
                      onChange={(v)=> setForm({...form, desde: v || dayjs()})}
                      slotProps={{ textField:{ fullWidth:true } }}
                    />
                  </Stack>

                  {/* Notas */}
                  <TextField
                    label="Notas para el plan (se muestran arriba, sin ejercicios)"
                    placeholder="Ej: Enfocar técnica y RPE 7. Evitar dolor lumbar. Hidratación + movilidad cadera."
                    multiline minRows={4} fullWidth
                    value={form.detalle}
                    onChange={(e)=>setForm({...form, detalle:e.target.value})}
                  />

                  <Divider />

                  {/* Días y ejercicios */}
                  {form.dias.map((d,idxDia)=>(
                    <Accordion key={d.id || `${idxDia}-${d.titulo}`} defaultExpanded disableGutters sx={{ bgcolor: 'background.paper', borderRadius: 2 }}>
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <TextField
                          label="Día / Título"
                          value={d.titulo}
                          onChange={(e)=>updDia(idxDia, { titulo:e.target.value })}
                          sx={{ width: { xs:'100%', sm: 260 } }}
                        />
                      </AccordionSummary>

                      <AccordionDetails>
                        {/* Barra de acciones del día (evita button dentro de button) */}
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                          <ToggleButtonGroup
                            exclusive size="small" value={d.foco}
                            onChange={(_,v)=> v && updDia(idxDia, { foco: v })}
                          >
                            <ToggleButton value="general">General</ToggleButton>
                            <ToggleButton value="fuerza">Fuerza</ToggleButton>
                            <ToggleButton value="hipertrofia">Hipertrofia</ToggleButton>
                            <ToggleButton value="resistencia">Resistencia</ToggleButton>
                          </ToggleButtonGroup>
                          <Box sx={{ flexGrow: 1 }} />
                          <IconButton component="div" onClick={()=>rmDia(idxDia)} color="error">
                            <DeleteIcon/>
                          </IconButton>
                        </Stack>

                        {/* Presets */}
                        <Stack direction="row" spacing={1} sx={{ flexWrap:'wrap', mb:1 }}>
                          {PRESETS.map(preset=>(
                            <Chip key={preset.tag} label={preset.tag} variant="outlined"
                              onClick={()=>insertarPreset(idxDia, preset.ejercicios)} />
                          ))}
                        </Stack>

                        {/* Ejercicios */}
                        <Stack spacing={1}>
                          {d.ejercicios.map((e,idxEj)=>(
                            <Stack key={idxEj} direction={{ xs:'column', sm:'row' }} spacing={1}>
                              <TextField label="Ejercicio" value={e.nombre} onChange={(ev)=>updEj(idxDia,idxEj,'nombre',ev.target.value)} fullWidth/>
                              <TextField label="Series"  value={e.series} onChange={(ev)=>updEj(idxDia,idxEj,'series',ev.target.value)} sx={{ width:120 }}/>
                              <TextField label="Reps"    value={e.reps}   onChange={(ev)=>updEj(idxDia,idxEj,'reps',ev.target.value)}   sx={{ width:120 }}/>
                              <TextField label="Carga"   value={e.carga}  onChange={(ev)=>updEj(idxDia,idxEj,'carga',ev.target.value)}  sx={{ width:160 }}/>
                              <TextField label="Notas"   value={e.notas}  onChange={(ev)=>updEj(idxDia,idxEj,'notas',ev.target.value)} fullWidth/>
                              <IconButton component="div" onClick={()=>rmEj(idxDia,idxEj)}><DeleteIcon/></IconButton>
                            </Stack>
                          ))}
                          <Button startIcon={<AddIcon/>} onClick={()=>addEj(idxDia)} size="small">Agregar ejercicio</Button>
                        </Stack>
                      </AccordionDetails>
                    </Accordion>
                  ))}
                  <Button startIcon={<AddIcon/>} variant="outlined" onClick={addDia}>Agregar día</Button>

                  {/* Opciones de preview */}
                  <FormControlLabel
                    control={<Switch checked={mostrarResumen} onChange={(e)=>setMostrarResumen(e.target.checked)} />}
                    label="Mostrar resumen automático en la PREVIEW (no se envía al cliente)"
                  />

                  {/* Acciones detalle */}
                  <Stack direction="row" spacing={1}>
                    <Button startIcon={<ContentCopyIcon/>} onClick={copiarDetalle} size="small">Copiar notas</Button>
                    <Button startIcon={<PrintIcon/>} onClick={imprimirPreview} size="small">Imprimir preview</Button>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Grid>

          {/* Preview + Listados (derecha) */}
          <Grid item xs={12} md={7}>
            <Stack spacing={2}>
              {/* PREVIEW */}
              <Card>
                <CardContent>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
                    <Typography variant="h6" fontWeight={800}>Preview del plan</Typography>
                    <ToggleButtonGroup
                      exclusive size="small" value={form.estiloVista}
                      onChange={(_,v)=> v && setForm(f=>({ ...f, estiloVista:v }))}
                    >
                      <ToggleButton value="tabla">Tabla</ToggleButton>
                    </ToggleButtonGroup>
                  </Stack>

                  <div id="admin-plan-preview">
                    <PlanViewer
                      titulo={form.titulo}
                      semana={etiquetaSemana(form.desde)}
                      detalle={[
                        form.detalle?.trim() || '',
                        mostrarResumen ? resumenAuto : ''
                      ].filter(Boolean).join('\n\n')}
                      dias={form.dias}
                      compact
                    />
                  </div>
                </CardContent>
              </Card>

              {/* PLANES DEL CLIENTE */}
              <Card>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6" fontWeight={800}>
                      Planes de {form.cliente?.displayName || form.cliente?.email || '—'}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">{planesCliente.length} en total</Typography>
                  </Stack>
                  <div style={{ height: 300, marginTop: 12 }}>
                    <DataGrid
                      rows={planesCliente || []}
                      columns={colsPlanesCliente}
                      density="compact"
                      disableRowSelectionOnClick
                      getRowId={(r)=> r?.id ?? r?._id ?? `${r?.semana || 's'}-${r?.titulo || 't'}-${Math.random().toString(36).slice(2,8)}`}
                      localeText={{
                        noRowsLabel: form.cliente ? 'Sin planes para este cliente' : 'Seleccioná un cliente',
                      }}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* PLANTILLAS */}
              <Card>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6" fontWeight={800}>Plantillas</Typography>
                    <Typography variant="body2" color="text.secondary">{rows.length} guardadas</Typography>
                  </Stack>
                  <div style={{ height: 520, marginTop: 12 }}>
                    <DataGrid
                      rows={rows || []}
                      columns={colsPlantillas}
                      density="compact"
                      disableRowSelectionOnClick
                      getRowId={(r)=> r.id}
                    />
                  </div>
                </CardContent>
              </Card>
            </Stack>
          </Grid>
        </Grid>

        <Snackbar open={openMsg} autoHideDuration={2400} onClose={()=>setOpenMsg(false)} anchorOrigin={{ vertical:'bottom', horizontal:'center' }}>
          <Alert severity="success" variant="filled" onClose={()=>setOpenMsg(false)}>{msg}</Alert>
        </Snackbar>
      </Box>
    </LocalizationProvider>
  )
}
