// src/pages/admin/AdminReservas.jsx
import { useEffect, useMemo, useState } from 'react'
import { collection, onSnapshot, orderBy, query, updateDoc, doc } from 'firebase/firestore'
import { db } from '@/firebase/config'
import { Box, Card, CardContent, Typography, Button, Stack, TextField, Chip } from '@mui/material'
import { DataGrid } from '@mui/x-data-grid'

// —— Helpers
const toDate = (v) => {
  if (!v) return null
  if (v?.toDate) return v.toDate()
  if (typeof v?.seconds === 'number') return new Date(v.seconds * 1000)
  if (v instanceof Date) return v
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : d
}
const fmtAR = (d) => (d ? d.toLocaleString('es-AR') : 'Sin fecha')

export default function AdminReservas(){
  const [rows,setRows]=useState([])
  const [filter,setFilter]=useState({ from:'', to:'' })
  const [usersMap, setUsersMap] = useState({})
  const [clasesMap, setClasesMap] = useState({})

  // —— Suscripciones
  useEffect(()=>{
    const qRes = query(collection(db,'reservas'), orderBy('fecha','desc'))
    const uRes = onSnapshot(qRes, s=> setRows(s.docs.map(d=>({id:d.id, ...d.data()}))))

    const uUsers = onSnapshot(collection(db,'users'), s=>{
      const map = {}; s.forEach(d => { map[d.id] = { id:d.id, ...d.data() } })
      setUsersMap(map)
    })

    const uClases = onSnapshot(collection(db,'clases'), s=>{
      const map = {}; s.forEach(d => { map[d.id] = { id:d.id, ...d.data() } })
      setClasesMap(map)
    })

    return ()=>{ uRes(); uUsers(); uClases() }
  },[])

  // —— Join helpers
  const getSocioNombre = (uid) => {
    const u = usersMap[uid]
    if(!u) return uid || '—'
    return (
      u.displayName ||
      [u.nombre, u.apellido].filter(Boolean).join(' ') ||
      u.alias || u.email || u.id
    )
  }
  const getClaseNombre = (claseId, fallback) => {
    const c = clasesMap[claseId]
    if(!c) return fallback || claseId || '—'
    return c.nombre || c.titulo || c.id
  }

  // —— Columnas (v7)
  const cols = [
    {
      field: 'fecha',
      headerName: 'Fecha',
      flex: 1,
      valueFormatter: (value) => fmtAR(toDate(value)),
      sortComparator: (v1, v2) => {
        const a = toDate(v1)?.getTime() ?? 0
        const b = toDate(v2)?.getTime() ?? 0
        return b - a
      },
    },
    {
      field: 'userId',
      headerName: 'Socio',
      flex: 1,
      valueGetter: (_v, row) => getSocioNombre(row?.userId || row?.uid),
    },
    {
      field: 'clase',
      headerName: 'Clase',
      flex: 1,
      valueGetter: (_v, row) => getClaseNombre(row?.claseId, row?.claseNombre),
    },
    {
      field: 'estado',
      headerName: 'Estado',
      width: 140,
      renderCell: ({ row }) => (
        <Chip
          size="small"
          label={row?.estado || 'confirmada'}
          color={
            row?.estado === 'cancelada'
              ? 'default'
              : row?.estado === 'faltó'
              ? 'warning'
              : 'success'
          }
          variant="outlined"
        />
      ),
    },
    {
      field: 'acciones',
      headerName: '',
      width: 220,
      sortable: false,
      renderCell: ({ row }) => (
        <>
          <Button
            size="small"
            variant="contained"
            onClick={() => row?.id && mark(row, 'asistió')}
            sx={{ mr: 1 }}
          >
            Asistió
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={() => row?.id && mark(row, 'faltó')}
          >
            Faltó
          </Button>
        </>
      ),
    },
  ];

  // —— Acciones
  const mark = async (r, estado) => {
    if (!r?.id) return
    try {
      await updateDoc(doc(db, 'reservas', r.id), { estado })
    } catch (err) {
      console.error('Error actualizando estado:', err)
    }
  };

  // —— Filtro por fechas (incluye todo el día en "Hasta")
  const filtered = useMemo(()=>{
    const fromTs = filter.from ? new Date(filter.from).getTime() : 0
    const toTs = filter.to ? new Date(filter.to).setHours(23,59,59,999) : Number.MAX_SAFE_INTEGER
    return rows.filter(r=>{
      const t = toDate(r.fecha)?.getTime() ?? 0
      return t>=fromTs && t<=toTs
    })
  },[rows, filter])

  return (
    <Box>
      <Card>
        <CardContent>
          <Typography variant="h6" fontWeight={800}>Reservas</Typography>
          <Stack direction="row" spacing={2} sx={{ mt:1, flexWrap:'wrap' }}>
            <TextField
              type="date" label="Desde" size="small"
              InputLabelProps={{shrink:true}}
              value={filter.from}
              onChange={e=>setFilter(f=>({...f,from:e.target.value}))}
            />
            <TextField
              type="date" label="Hasta" size="small"
              InputLabelProps={{shrink:true}}
              value={filter.to}
              onChange={e=>setFilter(f=>({...f,to:e.target.value}))}
            />
          </Stack>
          <div style={{ height: 560, marginTop: 12 }}>
            <DataGrid
              rows={filtered}
              columns={cols}
              density="compact"
              disableRowSelectionOnClick
              getRowId={(r)=> r.id}
            />
          </div>
        </CardContent>
      </Card>
    </Box>
  )
}
