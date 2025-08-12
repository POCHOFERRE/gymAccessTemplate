import { useEffect, useMemo, useState } from 'react'
import { collection, onSnapshot, orderBy, query, limit } from 'firebase/firestore'
import { db } from '@/firebase/config'
import { Link as RouterLink } from 'react-router-dom'
import {
  Box, Card, CardContent, Typography, Grid, Chip, Button, Stack,
  CardActionArea, Divider, Skeleton, Tooltip
} from '@mui/material'
import EventAvailableIcon from '@mui/icons-material/EventAvailable'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter'
import GroupsIcon from '@mui/icons-material/Groups'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import { fmt, toDate } from '@/utils/datetime.js'
import { useAuth } from '@/context/AuthContext.jsx'

export default function Home(){
  const { profile } = useAuth()
  const [next,setNext] = useState(null)

  useEffect(()=>{
    const q = query(collection(db,'clases'), orderBy('fecha','asc'), limit(12))
    const unsub = onSnapshot(q, s=> setNext(s.docs.map(d=>({id:d.id, ...d.data()}))))
    return ()=>unsub()
  },[])

  const upcoming = useMemo(()=>{
    if(!next) return null
    const today = new Date(); today.setHours(0,0,0,0)
    return next.filter(c => {
      const f = toDate(c.fecha); if(!f) return false
      f.setHours(0,0,0,0)
      return f >= today
    }).slice(0,6)
  },[next])

  return (
    <Box
      sx={{
        p: { xs: 2, sm: 2, md: 3 },
        pb: { xs: 8, sm: 10, md: 4 }, // Reduced bottom padding on mobile
        maxWidth: '100%',
        overflowX: 'hidden',
        minHeight: '100vh',
        boxSizing: 'border-box',
        position: 'relative',
        '&::after': {
          content: '""',
          display: 'block',
          height: { xs: '72px', sm: '64px' }, // Height of BottomBar + some spacing
          width: '100%',
          flexShrink: 0,
        }
      }}
    >
      {/* Hero */}
      <Box
        sx={{
          mb: { xs: 2, md: 3 },
          p: { xs: 1.5, sm: 2, md: 3 },
          borderRadius: 3,
          overflow: 'hidden',
          background: 'linear-gradient(135deg, rgba(247,178,42,.16) 0%, rgba(22,26,36,0) 50%), linear-gradient(180deg, #161A24 0%, #12151C 100%)',
          border: '1px solid #2A3146'
        }}
      >
        <Stack
          direction={{ xs:'column', sm:'row' }} 
          spacing={{ xs: 1.5, md: 2 }} 
          alignItems={{ xs: 'stretch', sm: 'center' }} 
          justifyContent="space-between"
        >
          <Stack spacing={0.5}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              {profile?.displayName ? `Hola, ${profile.displayName.split(' ')[0]} 👋` : 'Hola 👋'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Reservá tus clases, seguí tu progreso y mirá tu plan semanal.
            </Typography>
          </Stack>

          {/* Botones apilados en móvil */}
          <Stack direction={{ xs:'column', sm:'row' }} spacing={1} sx={{ width: { xs:'100%', md:'auto' }, mt: { xs: 1, sm: 0 } }}>
            <Button
              fullWidth
              component={RouterLink}
              to="/reservas"
              variant="contained"
              endIcon={<ChevronRightIcon/>}
              size="medium"
            >
              Reservar clase
            </Button>
            <Button
              fullWidth
              component={RouterLink}
              to="/planes"
              variant="outlined"
              size="medium"
            >
              Ver mi plan
            </Button>
          </Stack>
        </Stack>
      </Box>

      <Grid container spacing={{ xs: 1.5, sm: 2, md: 3 }} sx={{ mt: { xs: 1, md: 0 } }}>
        {/* Sección de prueba */}
        <Box sx={{ 
          mb: 4, 
          p: 2, 
          bgcolor: 'background.paper',
          borderRadius: 2,
          boxShadow: 1
        }}>
          <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold', color: 'primary.main' }}>
            Sección de Prueba
          </Typography>
          <Typography variant="body1" paragraph>
            Este es un texto de prueba para verificar el diseño responsivo en móviles.
          </Typography>
          <Grid container spacing={2}>
            {[1, 2, 3].map((item) => (
              <Grid item xs={12} sm={6} md={4} key={item}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>Item {item}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Contenido de ejemplo para el item {item}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>

        {/* Próximas clases */}
        <Grid item xs={12} md={8}>
          <Card sx={{ borderRadius: 3 }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  Próximas clases
                </Typography>
                <Button component={RouterLink} to="/reservas" size="small" endIcon={<ChevronRightIcon/>}>
                  Ver todas
                </Button>
              </Stack>

              <Grid container spacing={2}>
                {/* Loading */}
                {upcoming === null && Array.from({length:6}).map((_,i)=>(
                  <Grid item xs={12} sm={6} key={`sk-${i}`}>
                    <Card variant="outlined" sx={{ borderRadius: 2, height: '100%' }}>
                      <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                        <Skeleton width={140} height={18} sx={{ mb: 1 }}/>
                        <Skeleton width="80%" height={26} sx={{ mb: 1 }}/>
                        <Skeleton width="95%" height={18}/>
                        <Skeleton width="60%" height={18} sx={{ mt: 1 }}/>
                        <Skeleton variant="rectangular" height={40} sx={{ mt: 2, borderRadius: 1 }}/>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}

                {/* Empty */}
                {upcoming && upcoming.length === 0 && (
                  <Grid item xs={12}>
                    <Box
                      sx={{
                        p: 3, borderRadius: 2, textAlign: 'center',
                        border: '1px dashed #2A3146', bgcolor: 'rgba(247,178,42,.05)'
                      }}
                    >
                      <Typography sx={{ fontWeight: 700, mb: .5 }}>No hay clases publicadas</Typography>
                      <Typography variant="body2" color="text.secondary">
                        Volvé más tarde o revisá otras actividades.
                      </Typography>
                    </Box>
                  </Grid>
                )}

                {/* Listado */}
                {upcoming && upcoming.length > 0 && upcoming.map(c=>(
                  <Grid item xs={12} sm={6} key={c.id}>
                    <Card variant="outlined" sx={{ borderRadius: 2, height: '100%', transition: 'transform 0.2s', '&:hover': { transform: 'translateY(-4px)' } }}>
                      <CardActionArea component={RouterLink} to="/reservas" sx={{ height: '100%' }}>
                        <CardContent sx={{ p: { xs: 1.5, sm: 2 } }}>
                          <Stack spacing={1}>
                            <Stack direction="row" spacing={1} alignItems="center">
                              <EventAvailableIcon fontSize="small" />
                              <Typography variant="caption" color="text.secondary">
                                {fmt(toDate(c.fecha))}
                              </Typography>
                            </Stack>

                            {/* Título con clamp para no romper en móvil */}
                            <Typography
                              variant="subtitle1"
                              sx={{
                                fontWeight: 800,
                                lineHeight: 1.25,
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden'
                              }}
                            >
                              {c.titulo}
                            </Typography>

                            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                              {!!c.coach && <Chip label={`Coach: ${c.coach}`} size="small" variant="outlined" />}
                              <Chip
                                label={`Cupos ${(c.cuposOcupados||0)}/${c.cupos}`}
                                size="small"
                                color={(c.cupos - (c.cuposOcupados||0)) > 0 ? 'default' : 'warning'}
                                variant="outlined"
                                icon={<GroupsIcon />}
                              />
                              {c.duracion && (
                                <Chip
                                  label={`${c.duracion} min`}
                                  size="small"
                                  variant="outlined"
                                  icon={<AccessTimeIcon />}
                                />
                              )}
                              {c.tipo && (
                                <Chip
                                  label={c.tipo}
                                  size="small"
                                  variant="outlined"
                                  icon={<FitnessCenterIcon />}
                                />
                              )}
                            </Stack>

                            <Divider sx={{ my: 1 }} />
                            <Stack direction="row" justifyContent="flex-end">
                              <Button variant="contained" size="small">
                                Reservar
                              </Button>
                            </Stack>
                          </Stack>
                        </CardContent>
                      </CardActionArea>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>

        {/* Mi plan */}
        <Grid item xs={12} md={4}>
          <Card sx={{ borderRadius: 3, height: '100%' }}>
            <CardContent sx={{ p: { xs: 2, md: 3 } }}>
              <Stack spacing={1}>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>Mi plan</Typography>
                <Typography variant="body2" color="text.secondary">
                  Tu entrenador asigna planes semanales. Revisá el último y seguí las indicaciones.
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: .5 }} useFlexGap flexWrap="wrap">
                  <Chip label="Semanal" size="small" variant="outlined" />
                  <Tooltip title="Los ejercicios aparecen por día">
                    <Chip label="Por días" size="small" variant="outlined" />
                  </Tooltip>
                </Stack>
                <Button
                  component={RouterLink}
                  to="/planes"
                  variant="contained"
                  sx={{ mt: 1 }}
                  endIcon={<ChevronRightIcon/>}
                >
                  Ver mis planes
                </Button>
              </Stack>

              <Divider sx={{ my: 2 }} />

              <Stack spacing={1}>
                <Typography variant="subtitle2" sx={{ opacity: .85 }}>
                  Tips rápidos
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  • Llega 10’ antes para entrar en calor. <br/>
                  • Indicá al coach si tenés molestias. <br/>
                  • Hidratate entre series.
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}
