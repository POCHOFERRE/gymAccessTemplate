// src/pages/admin/AdminDashboard.jsx
import { useEffect, useMemo, useState } from 'react'
import {
  collection, onSnapshot, query, orderBy, where, limit, getDocs, writeBatch, doc
} from 'firebase/firestore'
import { db } from '@/firebase/config'

// MUI
import {
  Box, Grid, Card, CardContent, Typography, Chip, Stack,
  IconButton, Button, MenuItem, Select, Tooltip as MuiTooltip, Divider
} from '@mui/material'
import DownloadIcon from '@mui/icons-material/Download'
import EventIcon from '@mui/icons-material/Event'
import PeopleIcon from '@mui/icons-material/People'
import BookmarkAddedIcon from '@mui/icons-material/BookmarkAdded'
import PieChartIcon from '@mui/icons-material/PieChart'
import RefreshIcon from '@mui/icons-material/Refresh'

// Recharts
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RTooltip,
  AreaChart, Area, XAxis, YAxis, CartesianGrid, BarChart, Bar, Legend
} from 'recharts'

// —— Utils
const toDate = (v) => {
  if (!v) return null
  if (v?.toDate) return v.toDate() // Firestore Timestamp
  if (v instanceof Date) return v
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}
const fmtDate = (d) =>
  new Intl.DateTimeFormat('es-AR',{ dateStyle:'short', timeStyle:'short'}).format(d)
const startOfDay = (d=new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const addDays = (d, n) => new Date(d.getTime() + n*86400000)

// —— Small components
function KpiCard({ icon, title, value, chip }) {
  return (
    <Card sx={{
      borderRadius: 3,
      background: 'linear-gradient(135deg,#0f1216,#151a24)',
      color: 'white',
      boxShadow: '0 10px 30px rgba(0,0,0,.25)',
    }}>
      <CardContent>
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
          <Stack direction="row" spacing={1} alignItems="center">
            {icon}
            <Typography variant="subtitle2" sx={{ opacity:.8 }}>{title}</Typography>
          </Stack>
          {chip}
        </Stack>
        <Typography variant="h3" fontWeight={800} lineHeight={1.1}>{value}</Typography>
      </CardContent>
    </Card>
  )
}

export default function AdminDashboard(){
  // —— State
  const [clases,setClases]=useState([])
  const [reservas,setReservas]=useState([])
  const [socios,setSocios]=useState([])
  const [range, setRange] = useState('7') // 7 | 30 | 90 | all
  const [refreshTick, setRefreshTick] = useState(0)

  const now = new Date()
  const hoy = startOfDay(now)

  // —— Limpieza automática: borrar clases pasadas
  useEffect(()=>{
    (async ()=>{
      try {
        const pastQ = query(
          collection(db,'clases'),
          where('fecha','<', hoy),
          limit(200)
        )
        const snap = await getDocs(pastQ)
        if (snap.empty) return
        const batch = writeBatch(db)
        snap.docs.forEach(d=> batch.delete(doc(db,'clases', d.id)))
        await batch.commit()
        // Nota: si tenés muchas, repetiría en páginas; para ahora, 200 por corrida.
      } catch (e) {
        console.warn('No se pudieron borrar clases pasadas:', e)
      }
    })()
  // solo al montar o cuando cambie el día
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoy.toDateString()])

  // —— Subscriptions (en tiempo real)
  useEffect(()=>{
    const unsubClases = onSnapshot(
      // Traigo asc y ya vienen sin pasadas (porque arriba se limpian).
      query(collection(db,'clases'), orderBy('fecha','asc')),
      s=> setClases(s.docs.map(d=>({id:d.id, ...d.data()})))
    )
    const unsubReservas = onSnapshot(
      query(collection(db,'reservas'), orderBy('fecha','desc')),
      s=> setReservas(s.docs.map(d=>({id:d.id, ...d.data()})))
    )
    const unsubSocios = onSnapshot(collection(db,'users'),
      s=> setSocios(s.docs.map(d=>({id:d.id, ...d.data()}))))
    return ()=>{unsubClases();unsubReservas();unsubSocios()}
  },[refreshTick])

  // Mapa de usuarios (para enriquecer reservas con nombre)
  const sociosMap = useMemo(()=>{
    const m = new Map()
    socios.forEach(s=>{
      const name = s.displayName || s.nombre || s.alias || s.email || s.id
      m.set(s.id, name)
    })
    return m
  },[socios])

  // Mapa de clases (para mostrar nombre aunque la reserva no lo tenga)
  const clasesMap = useMemo(()=>{
    const m = new Map()
    clases.forEach(c=>{
      m.set(c.id, c.nombre || c.titulo || 'Clase')
    })
    return m
  },[clases])

  // —— Filtros por rango
  const fromDate = useMemo(()=>{
    if (range === 'all') return null
    const days = parseInt(range,10)
    return addDays(startOfDay(now), -days+1) // incluye hoy
  },[range, now])

  // Reservas enriquecidas + filtro vigentes (desde hoy)
  const reservasVigentes = useMemo(()=>{
    const base = fromDate || hoy
    return reservas
      .map(r=>{
        const f = toDate(r.fecha) || toDate(r.createdAt) || toDate(r.ts)
        const uid = r.userId || r.uid
        return {
          ...r,
          _fechaObj: f,
          _userName: r.userName || (uid ? sociosMap.get(uid) : null) || 'socio',
          _claseNombre: r.claseNombre || (r.claseId ? clasesMap.get(r.claseId) : null) || 'Clase'
        }
      })
      .filter(r=> r._fechaObj && r._fechaObj >= base)
      .sort((a,b)=> (b._fechaObj - a._fechaObj))
  },[reservas, fromDate, hoy, sociosMap, clasesMap])

  // —— Próximas clases (vigentes y futuras)
  const clasesProximas = useMemo(()=>{
    return clases
      .map(c=>({...c, fechaObj: toDate(c.fecha)}))
      .filter(c=> c.fechaObj && c.fechaObj >= hoy)
      .sort((a,b)=> a.fechaObj - b.fechaObj)
      .slice(0,6)
  },[clases, hoy])

  // KPIs
  const totalCupos = useMemo(()=> clases.reduce((a,c)=> a + (c.cupos||0), 0),[clases])
  const ocupados = useMemo(()=> clases.reduce((a,c)=> a + (c.cuposOcupados||0), 0),[clases])
  const ocupacionPct = totalCupos ? Math.round( (ocupados/totalCupos)*100 ) : 0
  const activos = useMemo(()=> socios.filter(s=> (s.membresia?.estado || 'inactiva') === 'activa').length,[socios])

  // —— Data charts
  const pieOcupacion = [
    { name:'Ocupados', value: ocupados },
    { name:'Libres', value: Math.max(0, totalCupos - ocupados) }
  ]
  const pieColors = ['#f7b22a','#2d364d']

  // Reservas por día (últimos N, solo vigentes)
  const reservasPorDia = useMemo(()=>{
    const map = new Map()
    const base = fromDate ? new Date(fromDate) : addDays(startOfDay(now), -6) // backfill 7 días
    for(let d=new Date(base); d<=now; d=addDays(d,1)){
      const key = d.toISOString().slice(0,10)
      map.set(key,0)
    }
    reservasVigentes.forEach(r=>{
      const f = r._fechaObj
      if(!f) return
      const key = f.toISOString().slice(0,10)
      map.set(key, (map.get(key)||0)+1)
    })
    return Array.from(map.entries()).map(([k,v])=>({ fecha:k.slice(5), reservas:v }))
  },[reservasVigentes, fromDate, now])

  // Ocupación por clase (barra)
  const ocupacionPorClase = useMemo(()=>{
    return clases
      .map(c=>{
        const cap = c.cupos||0
        const occ = c.cuposOcupados||0
        return {
          name: c.nombre || c.titulo || (c.id?.slice(0,6) ?? 'Clase'),
          pct: cap ? Math.round(occ*100/cap) : 0
        }
      })
      .sort((a,b)=> b.pct - a.pct)
      .slice(0,8)
  },[clases])

  // —— Export helpers (usa vigentes)
  const exportCSV = () => {
    const rows = reservasVigentes.map(r=>({
      id: r.id,
      socioId: r.userId || r.uid || '',
      socio: r._userName,
      claseId: r.claseId || '',
      clase: r._claseNombre,
      fecha: (r._fechaObj ? fmtDate(r._fechaObj) : ''),
      estado: r.estado || 'confirmada'
    }))
    const header = Object.keys(rows[0] || {
      id:'',socioId:'',socio:'',claseId:'',clase:'',fecha:'',estado:''
    }).join(',')
    const body = rows.map(o=> Object.values(o).map(v=> `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n')
    const blob = new Blob([header+'\n'+body], { type:'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `reservas_vigentes_${new Date().toISOString().slice(0,10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // —— UI
  return (
    <Box sx={{ p:{ xs:2, md:3 } }}>
      {/* Top bar */}
      <Stack direction={{ xs:'column', md:'row' }} spacing={2} alignItems={{ xs:'stretch', md:'center' }} justifyContent="space-between" mb={2}>
        <Stack>
          <Typography variant="h5" fontWeight={800}>Panel de control</Typography>
          <Typography variant="body2" sx={{ opacity:.7 }}>
            Vista en tiempo real • {reservasVigentes.length} reservas vigentes • {clases.length} clases vigentes
          </Typography>
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center">
          <Select size="small" value={range} onChange={e=>setRange(e.target.value)}>
            <MenuItem value="7">Últimos 7 días</MenuItem>
            <MenuItem value="30">Últimos 30 días</MenuItem>
            <MenuItem value="90">Últimos 90 días</MenuItem>
            <MenuItem value="all">Todo</MenuItem>
          </Select>
          <MuiTooltip title="Refrescar">
            <IconButton onClick={()=> setRefreshTick(t=>t+1)}><RefreshIcon/></IconButton>
          </MuiTooltip>
          <Button variant="contained" startIcon={<DownloadIcon/>} onClick={exportCSV}>
            Exportar CSV
          </Button>
        </Stack>
      </Stack>

      {/* KPIs */}
      <Grid container spacing={2} mb={2}>
        <Grid item xs={12} md={3}>
          <KpiCard
            icon={<EventIcon fontSize="small" />}
            title="Clases vigentes"
            value={clases.length}
            chip={<Chip label="agenda" size="small" sx={{ bgcolor:'#1e2636', color:'#9fb3c8', borderRadius:'999px' }}/>}
          />
        </Grid>
        <Grid item xs={12} md={3}>
          <KpiCard
            icon={<BookmarkAddedIcon fontSize="small" />}
            title={`Reservas (${range==='all'?'vigentes':`últ. ${range}d`})`}
            value={reservasVigentes.length}
            chip={<Chip label="en tiempo real" size="small" sx={{ bgcolor:'#1e2636', color:'#9fb3c8', borderRadius:'999px' }}/>}
          />
        </Grid>
        <Grid item xs={12} md={3}>
          <KpiCard
            icon={<PeopleIcon fontSize="small" />}
            title="Socios"
            value={socios.length}
            chip={<Chip label={`Activos ${activos}`} size="small" sx={{ bgcolor:'#20324a', color:'#f7b22a', borderRadius:'999px' }}/>}
          />
        </Grid>
        <Grid item xs={12} md={3}>
          <Card sx={{ borderRadius:3, overflow:'hidden' }}>
            <CardContent>
              <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <PieChartIcon fontSize="small" />
                  <Typography variant="subtitle2">Ocupación total</Typography>
                </Stack>
                <Chip size="small" label={`${ocupacionPct}%`} color={ocupacionPct>70?'warning':'default'} />
              </Stack>
              <Box sx={{ width:'100%', height:120 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={pieOcupacion} dataKey="value" innerRadius={40} outerRadius={55} paddingAngle={4}>
                      {pieOcupacion.map((_,i)=>(<Cell key={i} fill={['#f7b22a','#2d364d'][i%2]} />))}
                    </Pie>
                    <RTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={2}>
        <Grid item xs={12} md={7}>
          <Card sx={{ borderRadius:3 }}>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Reservas por día (vigentes)</Typography>
              <Box sx={{ width:'100%', height:260 }}>
                <ResponsiveContainer>
                  <AreaChart data={reservasPorDia}>
                    <defs>
                      <linearGradient id="c1" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f7b22a" stopOpacity={0.8}/>
                        <stop offset="95%" stopColor="#f7b22a" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2}/>
                    <XAxis dataKey="fecha" />
                    <YAxis allowDecimals={false}/>
                    <RTooltip />
                    <Area type="monotone" dataKey="reservas" stroke="#f7b22a" fill="url(#c1)" />
                  </AreaChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card sx={{ borderRadius:3 }}>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700} mb={1}>Ocupación por clase (Top 8)</Typography>
              <Box sx={{ width:'100%', height:260 }}>
                <ResponsiveContainer>
                  <BarChart data={ocupacionPorClase} layout="vertical" margin={{ left: 60 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2}/>
                    <XAxis type="number" domain={[0,100]} tickFormatter={v=>`${v}%`} />
                    <YAxis type="category" dataKey="name" width={80}/>
                    <RTooltip formatter={(v)=>`${v}%`}/>
                    <Legend />
                    <Bar dataKey="pct" name="Ocupación" fill="#9fb3c8" />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Listados */}
      <Grid container spacing={2} mt={1}>
        <Grid item xs={12} md={6}>
          <Card sx={{ borderRadius:3 }}>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700}>Próximas clases (vigentes)</Typography>
              <Divider sx={{ my:1 }}/>
              <Stack spacing={1.2}>
                {clasesProximas.map(c=>(
                  <Stack key={c.id} direction="row" alignItems="center" justifyContent="space-between">
                    <Stack>
                      <Typography fontWeight={700}>{c.nombre || c.titulo || 'Clase'}</Typography>
                      <Typography variant="caption" sx={{ opacity:.7 }}>
                        {c.fechaObj ? fmtDate(c.fechaObj) : 'Sin fecha'}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip size="small" label={`Cupos: ${c.cuposOcupados||0}/${c.cupos||0}`} />
                      {c.nivel && <Chip size="small" label={c.nivel} variant="outlined" />}
                    </Stack>
                  </Stack>
                ))}
                {clasesProximas.length===0 && (
                  <Typography variant="body2" sx={{ opacity:.7 }}>No hay clases próximas.</Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ borderRadius:3 }}>
            <CardContent>
              <Typography variant="subtitle1" fontWeight={700}>Reservas vigentes (recientes)</Typography>
              <Divider sx={{ my:1 }}/>
              <Stack spacing={1.2}>
                {reservasVigentes.slice(0,8).map(r=>(
                  <Stack key={r.id} direction="row" alignItems="center" justifyContent="space-between">
                    <Stack>
                      <Typography fontWeight={700}>{r._claseNombre}</Typography>
                      <Typography variant="caption" sx={{ opacity:.7 }}>
                        {r._fechaObj ? fmtDate(r._fechaObj) : 'Sin fecha'} • {r._userName}
                      </Typography>
                    </Stack>
                    <Chip size="small" label={r.estado || 'confirmada'} color={(r.estado==='cancelada')?'default':'success'} />
                  </Stack>
                ))}
                {reservasVigentes.length===0 && (
                  <Typography variant="body2" sx={{ opacity:.7 }}>Sin reservas vigentes.</Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}
