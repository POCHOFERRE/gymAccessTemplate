import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  BottomNavigation, BottomNavigationAction, Paper,
  useMediaQuery, useTheme
} from '@mui/material'
import HomeIcon from '@mui/icons-material/Home'
import EventIcon from '@mui/icons-material/Event'
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter'
import ListAltIcon from '@mui/icons-material/ListAlt'
import PersonIcon from '@mui/icons-material/Person'
import { useAuth } from '@/context/AuthContext.jsx'

export default function BottomBar(){
  const { profile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('md'))
  const isAdmin = profile?.role === 'admin'

  // Home del miembro (usamos '/' como ruta raíz)
  const MEMBER_HOME = '/'
  const PATHS = useMemo(()=>{
    // Sólo members usan bottom bar
    return [MEMBER_HOME, '/reservas', '/progreso', '/planes', '/perfil']
  },[MEMBER_HOME])

  const [value, setValue] = useState(0)

  // Sync del tab activo según la ruta actual (soporta anidadas)
  useEffect(()=>{
    const idx = PATHS.findIndex(p => location.pathname === p || location.pathname.startsWith(p + '/'))
    setValue(idx >= 0 ? idx : 0)
  }, [location.pathname, PATHS])

  // Ocultar si es admin o en escritorio
  if (isAdmin || !isMobile) return null

  const handleChange = (_e, newValue) => {
    if (newValue === value) return
    setValue(newValue)
    const target = PATHS[newValue] ?? PATHS[0]
    navigate(target)
  }

  return (
    <Paper 
      sx={{ 
        position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)',
        borderRadius: '24px', width: 'calc(100% - 32px)', maxWidth: 500,
        zIndex: 1200, boxShadow: '0 4px 20px rgba(0,0,0,0.15)', overflow: 'hidden',
        border: '1px solid rgba(0,0,0,0.05)'
      }} 
      elevation={0}
    >
      <BottomNavigation
        showLabels={false}
        value={value}
        onChange={handleChange}
        sx={{
          height: 60, bgcolor: 'background.paper',
          '& .MuiBottomNavigationAction-root': {
            minWidth: 'auto', padding: '6px 0',
            '&.Mui-selected': { color: 'primary.main' },
          },
        }}
      >
        <BottomNavigationAction icon={<HomeIcon />} aria-label="Inicio" />
        <BottomNavigationAction icon={<EventIcon />} aria-label="Reservas" />
        <BottomNavigationAction icon={<FitnessCenterIcon />} aria-label="Progreso" />
        <BottomNavigationAction icon={<ListAltIcon />} aria-label="Planes" />
        <BottomNavigationAction icon={<PersonIcon />} aria-label="Perfil" />
      </BottomNavigation>
    </Paper>
  )
}
