// src/pages/admin/AdminCaja.jsx
import { useEffect, useMemo, useState } from 'react'
import {
  collection, onSnapshot, orderBy, query, addDoc,
  serverTimestamp, Timestamp
} from 'firebase/firestore'
import { db } from '@/firebase/config'
import {
  Box, Grid, Card, CardContent, Typography, TextField, Button, MenuItem,
  Stack, Divider, Chip, Alert, Snackbar
} from '@mui/material'
import { DataGrid } from '@mui/x-data-grid'

const fmtMoney = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 }).format(Number(n||0))

const fmtFecha = (v) => {
  let d
  if (!v) return '—'
  if (v?.toDate) d = v.toDate()
  else if (typeof v?.seconds === 'number') d = new Date(v.seconds * 1000)
  else d = new Date(v)
  return isNaN(d?.getTime()) ? '—' : d.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
}

export default function AdminCaja(){
  const [rows,setRows]=useState([])
  const [form,setForm]=useState({ concepto:'Cuota mensual', tipo:'ingreso', monto:'' })
  const [busy,setBusy]=useState(false)
  const [toast,setToast]=useState({open:false,msg:'',type:'success'})

  // 👉 Ordenar por createdAt para que aparezcan al toque
  useEffect(()=>{
    const q = query(collection(db,'caja'), orderBy('createdAt','desc'))
    const unsub = onSnapshot(q, s=> setRows(s.docs.map(d=>({id:d.id, ...d.data()}))))
    return ()=>unsub()
  },[])

  const cols = [
    { field:'fecha', headerName:'Fecha', flex:1.2, valueFormatter: fmtFecha,
      sortComparator:(a,b)=>{
        const ta=(a?.toDate?a.toDate():new Date(a||0))?.getTime?.()??0
        const tb=(b?.toDate?b.toDate():new Date(b||0))?.getTime?.()??0
        return tb - ta
      }
    },
    { field:'concepto', headerName:'Concepto', flex:1.4,
      renderCell: ({value})=> <Typography sx={{overflow:'hidden',textOverflow:'ellipsis'}}>{value}</Typography>
    },
    { field:'tipo', headerName:'Tipo', width:110,
      renderCell: ({value})=> <Chip size="small" label={value==='ingreso'?'Ingreso':'Egreso'} color={value==='ingreso'?'success':'error'} variant="outlined"/>
    },
    { field:'monto', headerName:'Monto', width:140,
      valueFormatter:(v)=> fmtMoney(v),
      cellClassName:(p)=> (p.row.tipo==='ingreso' ? 'monto-ing' : 'monto-egr')
    },
  ]

  const { saldo, ingresos, egresos } = useMemo(()=>{
    const ing = rows.filter(r=>r.tipo==='ingreso').reduce((a,r)=> a + Number(r.monto||0), 0)
    const egr = rows.filter(r=>r.tipo==='egreso').reduce((a,r)=> a + Number(r.monto||0), 0)
    return { ingresos: ing, egresos: egr, saldo: ing - egr }
  },[rows])

  const valid = useMemo(()=>{
    const m = Number(form.monto)
    return form.concepto?.trim() && (form.tipo==='ingreso'||form.tipo==='egreso') && !isNaN(m) && m>0
  },[form])

  const save = async (e)=>{
    e.preventDefault()
    if(!valid) { setToast({open:true,msg:'Completá los datos correctamente',type:'error'}); return }
    try{
      setBusy(true)
      await addDoc(collection(db,'caja'), {
        concepto: form.concepto.trim(),
        tipo: form.tipo,
        monto: Number(form.monto),
        // 👇 visible al instante en el cliente
        fecha: Timestamp.now(),
        // 👇 reloj del servidor para auditoría + ordering estable
        createdAt: serverTimestamp(),
      })
      setForm({ concepto:'Cuota mensual', tipo:'ingreso', monto:'' })
      setToast({open:true,msg:'Movimiento guardado ✅',type:'success'})
    }catch(err){
      setToast({open:true,msg: err?.message || 'Error al guardar',type:'error'})
    }finally{
      setBusy(false)
    }
  }

  return (
    <Box sx={{ p:{ xs:2, md:3 } }}>
      <Grid container spacing={3}>
        {/* Form */}
        <Grid item xs={12} md={4}>
          <Card sx={{ borderRadius:3, overflow:'hidden' }}>
            <CardContent component="form" onSubmit={save}>
              <Stack spacing={2}>
                <Typography variant="h6" fontWeight={800}>Nueva operación de caja</Typography>
                <TextField
                  label="Concepto"
                  fullWidth
                  value={form.concepto}
                  onChange={e=>setForm(f=>({...f, concepto:e.target.value}))}
                  inputProps={{ maxLength: 80 }}
                  required
                />
                <Stack direction={{ xs:'column', sm:'row' }} spacing={2}>
                  <TextField
                    label="Monto"
                    type="number"
                    value={form.monto}
                    onChange={e=>setForm(f=>({...f, monto:e.target.value}))}
                    inputProps={{ min:0, step:'0.01' }}
                    fullWidth
                    required
                  />
                  <TextField
                    select
                    label="Tipo"
                    value={form.tipo}
                    onChange={e=>setForm(f=>({...f, tipo:e.target.value}))}
                    sx={{ minWidth:160 }}
                    fullWidth
                  >
                    <MenuItem value="ingreso">Ingreso</MenuItem>
                    <MenuItem value="egreso">Egreso</MenuItem>
                  </TextField>
                </Stack>

                <Button type="submit" variant="contained" disabled={!valid || busy}>
                  {busy ? 'Guardando…' : 'Guardar'}
                </Button>

                <Divider />

                <Stack direction="row" spacing={2}>
                  <Chip label={`Ingresos: ${fmtMoney(ingresos)}`} color="success" variant="outlined" />
                  <Chip label={`Egresos: ${fmtMoney(egresos)}`} color="error" variant="outlined" />
                </Stack>
                <Typography variant="body2" sx={{ fontWeight:700, color: saldo>=0?'success.main':'error.main' }}>
                  Saldo: {fmtMoney(saldo)}
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Tabla */}
        <Grid item xs={12} md={8}>
          <Card sx={{ borderRadius:3, overflow:'hidden' }}>
            <CardContent sx={{ display:'flex', flexDirection:'column', gap:1 }}>
              <Typography variant="h6" fontWeight={800}>Movimientos</Typography>
              <Box
                sx={{
                  height:{ xs:420, md:560 },
                  width:'100%',
                  '& .monto-ing': { fontWeight:700 },
                  '& .monto-egr': { fontWeight:700 },
                }}
              >
                <DataGrid
                  rows={rows}
                  columns={cols}
                  disableRowSelectionOnClick
                  density="compact"
                  getRowId={(r)=> r.id}
                />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar open={toast.open} autoHideDuration={2400} onClose={()=>setToast(s=>({...s,open:false}))}
        anchorOrigin={{ vertical:'bottom', horizontal:'center' }}>
        <Alert severity={toast.type} variant="filled" onClose={()=>setToast(s=>({...s,open:false}))}>
          {toast.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}
