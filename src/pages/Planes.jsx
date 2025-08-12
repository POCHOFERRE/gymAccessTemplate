import { useEffect, useState } from 'react'
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore'
import { db } from '@/firebase/config'
import { useAuth } from '@/context/AuthContext.jsx'
import {
  Box, Typography, Stack, Button, Chip,
  Accordion, AccordionSummary, AccordionDetails
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import PrintIcon from '@mui/icons-material/Print'
import PlanViewer from '@/components/PlanViewer.jsx'
import dayjs from 'dayjs'
import 'dayjs/locale/es'

dayjs.locale('es')

const toDateSafe = (v) =>
  v?.toDate ? v.toDate()
  : (v instanceof Date ? v
  : (typeof v === 'number' || typeof v === 'string' ? new Date(v) : null))

export default function Planes(){
  const { user } = useAuth()
  const [items,setItems]=useState([])

  useEffect(()=>{
    if(!user) return
    const q = query(collection(db,`users/${user.uid}/planes`), orderBy('desde','desc'))
    const unsub = onSnapshot(q, s=> setItems(s.docs.map(d=>({id:d.id, ...d.data()}))))
    return ()=>unsub()
  },[user])

  const printPlan = (planId)=>{
    const el = document.getElementById(`plan-${planId}`)
    if(!el) return
    const w = window.open('', '_blank')
    w.document.write(`
      <html><head>
        <title>Plan</title>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"/>
        <style>
          body{background:#0f1216;color:#e5e7eb;font-family:Inter,system-ui,Arial;margin:24px}
          @page { margin: 16mm; }
        </style>
      </head><body>${el.outerHTML}</body></html>`)
    w.document.close(); w.focus(); w.print(); w.close()
  }

  // Agrupar: Próximos / Actual / Anteriores
  const hoy = dayjs().startOf('day')
  const grupos = items.reduce((acc, p)=>{
    const dDesde = dayjs(toDateSafe(p.desde))
    const dHasta = dayjs(toDateSafe(p.hasta))
    if (dDesde.isValid() && dDesde.isAfter(hoy)) acc.proximos.push(p)
    else if (dDesde.isValid() && dHasta.isValid() && (hoy.isSame(dDesde,'day') || (hoy.isAfter(dDesde) && hoy.isBefore(dHasta.add(1,'day'))))) acc.actual.push(p)
    else acc.anteriores.push(p)
    return acc
  }, { proximos:[], actual:[], anteriores:[] })

  // Orden
  const ts = v => toDateSafe(v)?.getTime() ?? 0
  grupos.proximos.sort((a,b)=> ts(a.desde) - ts(b.desde))
  grupos.actual.sort((a,b)=> ts(b.desde) - ts(a.desde))
  grupos.anteriores.sort((a,b)=> ts(b.desde) - ts(a.desde))

  // Full‑bleed (come padding lateral del layout padre)
  const fullBleed = { mx: { xs: -2, sm: -3, md: -4 }, px: { xs: 2, sm: 3, md: 4 } }

  const Section = ({title, items, chipColor='default', defaultExpandFirst=false})=>{
    if(!items?.length) return null
    return (
      <Box sx={{ ...fullBleed }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1, mt: 1 }}>
          <Typography variant="overline" sx={{ letterSpacing: 1, opacity: .9 }}>
            {title}
          </Typography>
          <Chip size="small" label={`${items.length}`} color={chipColor} variant="outlined" />
        </Stack>

        <Stack spacing={2}>
          {items.map((p, i)=>(
            <Accordion
              key={p.id}
              defaultExpanded={defaultExpandFirst && i === 0}
              disableGutters
              sx={{
                borderRadius: 3,
                overflow: 'hidden',
                bgcolor: 'background.paper',
                boxShadow: 3,                  // sombra ligera, sin borde
              }}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Stack sx={{ width:'100%' }} spacing={0.4}>
                  <Typography variant="subtitle1" fontWeight={700} sx={{ lineHeight: 1.2 }}>
                    {p.titulo || 'Plan semanal'}{p.semana ? ` — ${p.semana}` : ''}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {(() => {
                      const d = toDateSafe(p.desde), h = toDateSafe(p.hasta)
                      const a = d ? dayjs(d).format('DD/MM') : '—'
                      const b = h ? dayjs(h).format('DD/MM') : '—'
                      return `Del ${a} al ${b}`
                    })()}
                  </Typography>
                </Stack>
              </AccordionSummary>

              <AccordionDetails sx={{ bgcolor: 'background.default', p: { xs: 2, sm: 4 } }}>
                <Stack direction="row" justifyContent="flex-end" sx={{ mb: 2 }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PrintIcon />}
                    onClick={()=>printPlan(p.id)}
                  >
                    Imprimir
                  </Button>
                </Stack>

                <Box
                  id={`plan-${p.id}`}
                  sx={{
                    bgcolor: 'background.paper',
                    p: { xs: 2, sm: 5 },
                    borderRadius: 3,
                    boxShadow: 1
                  }}
                >
                  <PlanViewer
                    titulo={p.titulo}
                    semana={p.semana}
                    detalle={p.detalle}
                    dias={Array.isArray(p.dias) ? p.dias : []}
                  />
                </Box>
              </AccordionDetails>
            </Accordion>
          ))}
        </Stack>
      </Box>
    )
  }

  return (
    <Box sx={{ py: 2 }}>
      {/* Cabecera full‑bleed */}
      <Box sx={{ ...fullBleed, mb: 2 }}>
        <Stack spacing={0.5}>
          <Typography variant="h5" fontWeight={800}>Mis planes de entrenamiento</Typography>
          <Typography variant="body2" color="text.secondary">
            Abrí un plan para verlo completo o imprimir.
          </Typography>
        </Stack>
      </Box>

      {/* Secciones apilables */}
      <Stack spacing={4}>
        <Section title="PRÓXIMOS" items={grupos.proximos} chipColor="primary" />
        <Section title="ACTUAL" items={grupos.actual} chipColor="success" defaultExpandFirst />
        <Section title="ANTERIORES" items={grupos.anteriores} chipColor="default" />
      </Stack>

      {items.length===0 && (
        <Box sx={{ ...fullBleed, mt: 2 }}>
          <Typography variant="body2" color="text.secondary">Todavía no tenés planes asignados.</Typography>
        </Box>
      )}
    </Box>
  )
}
