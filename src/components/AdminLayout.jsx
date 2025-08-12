import * as React from 'react'
import { Outlet, Link, useLocation } from 'react-router-dom'
import {
  AppBar, Toolbar, Typography, IconButton, Drawer, List,
  ListItemButton, ListItemIcon, ListItemText, Divider, Tooltip, Avatar,
  Box, Button, useMediaQuery, ThemeProvider, createTheme, CssBaseline, Container, Chip
} from '@mui/material'
import MenuIcon from '@mui/icons-material/Menu'
import DashboardIcon from '@mui/icons-material/Dashboard'
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth'
import EventAvailableIcon from '@mui/icons-material/EventAvailable'
import GroupIcon from '@mui/icons-material/Group'
import PointOfSaleIcon from '@mui/icons-material/PointOfSale'
import QrCodeScannerIcon from '@mui/icons-material/QrCodeScanner'
import ListAltIcon from '@mui/icons-material/ListAlt'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import { useAuth } from '@/context/AuthContext.jsx'

const drawerWidth = 280
const collapsedWidth = 72

// 🎨 Tema PRO — accesible y consistente
const theme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#F7B22A', contrastText: '#111315' },  // Amarillo gimnasio
    secondary: { main: '#1B2030' },                          // Superficie oscura
    background: { default: '#0F1216', paper: '#161A24' },    // Fondo / cards
    divider: '#2A3146',
    text: { primary: '#F5F7FA', secondary: '#A8B0BE' },
    success: { main: '#3CCB7F' },
    error:   { main: '#F97171' },
    warning: { main: '#F7B22A' },
    info:    { main: '#5FB1F4' }
  },
  typography: {
    fontFamily: ['Inter', 'system-ui', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'Apple Color Emoji', 'Segoe UI Emoji'].join(','),
    h6: { fontWeight: 800, letterSpacing: .2 },
    body2: { letterSpacing: .1 },
    button: { textTransform: 'none', fontWeight: 600 }
  },
  shape: { borderRadius: 14 },
  shadows: [
    'none',
    '0 8px 24px rgba(0,0,0,.25)',
    ...Array(23).fill('0 10px 30px rgba(0,0,0,.28)')
  ],
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        'html, body, #root': { height: '100%' },
        '::-webkit-scrollbar': { height: 10, width: 10 },
        '::-webkit-scrollbar-thumb': { background: '#2A3146', borderRadius: 8 },
        '::-webkit-scrollbar-track': { background: '#0F1216' }
      }
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: 'linear-gradient(180deg, rgba(22,26,36,.85), rgba(22,26,36,.65))',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid #2A3146'
        }
      }
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: '#1B2030',
          color: 'rgba(255,255,255,.9)',
          borderRight: '1px solid #2A3146'
        }
      }
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          marginInline: 10,
          marginBlock: 4,
          '&.Mui-selected': {
            background: 'linear-gradient(90deg, rgba(247,178,42,.18), rgba(247,178,42,0))',
            borderLeft: '3px solid #F7B22A'
          },
          '&:hover': {
            background: 'linear-gradient(90deg, rgba(247,178,42,.12), rgba(247,178,42,0))'
          },
          '&:focus-visible': {
            outline: '3px solid rgba(247,178,42,.55)',
            outlineOffset: 2
          }
        }
      }
    },
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 12 },
        outlined: { borderColor: '#3B435D' }
      }
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { background: '#111520', border: '1px solid #2A3146' }
      }
    },
    MuiDivider: {
      styleOverrides: { root: { borderColor: '#2A3146' } }
    }
  }
})

export default function AdminLayout() {
  const [open, setOpen] = React.useState(true)
  const isMobile = useMediaQuery('(max-width: 1024px)')
  const loc = useLocation()
  const { profile, logout } = useAuth()

  React.useEffect(() => {
    setOpen(!isMobile) // en mobile empieza cerrado
  }, [isMobile])

  const toggleDrawer = () => setOpen(v => !v)

  const items = [
    { to: '/admin',            text: 'Dashboard',           icon: <DashboardIcon /> },
    { to: '/admin/clases',     text: 'Clases',              icon: <CalendarMonthIcon /> },
    { to: '/admin/reservas',   text: 'Reservas',            icon: <EventAvailableIcon /> },
    { to: '/admin/socios',     text: 'Socios',              icon: <GroupIcon /> },
    { to: '/admin/caja',       text: 'Caja',                icon: <PointOfSaleIcon /> },
    { to: '/admin/plantillas', text: 'Plantillas de plan',  icon: <ListAltIcon /> },
    { to: '/admin/checkin',    text: 'Check‑In (QR)',       icon: <QrCodeScannerIcon /> }
  ]

  const appBarWidth = open && !isMobile ? `calc(100% - ${drawerWidth}px)` : `calc(100% - ${collapsedWidth}px)`
  const appBarMargin = open && !isMobile ? `${drawerWidth}px` : `${collapsedWidth}px`

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
        {/* AppBar */}
        <AppBar
          position="fixed"
          elevation={1}
          sx={{
            width: { md: appBarWidth },
            ml: { md: appBarMargin },
            transition: 'width .28s ease, margin .28s ease'
          }}
        >
          <Toolbar sx={{ gap: 1 }}>
            <IconButton onClick={toggleDrawer} color="inherit" edge="start" aria-label="menu" sx={{ mr: .5 }}>
              <MenuIcon />
            </IconButton>

            <Box sx={{ display: 'flex', alignItems: 'baseline', flexGrow: 1, gap: 1 }}>
              <Typography variant="h6">TU GIMNASIO ADMIN</Typography>
              <Chip label="Admin" size="small" sx={{ bgcolor: 'rgba(247,178,42,.18)', color: 'primary.main', borderColor: 'primary.main' }} variant="outlined" />
            </Box>

            <Tooltip title={profile?.email || ''}>
              <Avatar sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', fontWeight: 800 }}>
                {profile?.displayName?.[0]?.toUpperCase() || (profile?.email?.[0] || 'A').toUpperCase()}
              </Avatar>
            </Tooltip>
            <Button variant="outlined" color="primary" onClick={logout} sx={{ ml: 1 }}>
              Salir
            </Button>
          </Toolbar>
        </AppBar>

        {/* Drawer */}
        <Drawer
          variant={isMobile ? 'temporary' : 'persistent'}
          open={open}
          onClose={toggleDrawer}
          sx={{
            width: open ? drawerWidth : collapsedWidth,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              width: open ? drawerWidth : collapsedWidth,
              boxSizing: 'border-box',
              transition: 'width .28s ease',
              overflowX: 'hidden'
            }
          }}
        >
          <Toolbar sx={{ minHeight: '64px !important', px: 1.5, gap: .5 }}>
            {open && <Typography variant="h6" sx={{ color: 'primary.main', fontWeight: 800, flexGrow: 1 }}>Panel</Typography>}
            <IconButton onClick={toggleDrawer} sx={{ color: 'text.secondary' }}>
              <ChevronLeftIcon />
            </IconButton>
          </Toolbar>
          <Divider />
          <List sx={{ pt: .5 }}>
            {items.map((it) => {
              const selected = loc.pathname === it.to
              return (
                <Tooltip title={!open ? it.text : ''} key={it.to} placement="right">
                  <ListItemButton
                    component={Link}
                    to={it.to}
                    selected={selected}
                    sx={{
                      minHeight: 48,
                      justifyContent: open ? 'initial' : 'center',
                      px: open ? 2 : 1.25
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 0,
                        mr: open ? 2 : 0,
                        justifyContent: 'center',
                        color: selected ? 'primary.main' : 'text.secondary'
                      }}
                    >
                      {React.cloneElement(it.icon, { fontSize: 'medium' })}
                    </ListItemIcon>
                    <ListItemText
                      primary={it.text}
                      primaryTypographyProps={{
                        noWrap: true,
                        sx: { fontWeight: selected ? 700 : 500, color: selected ? 'primary.main' : 'text.primary' }
                      }}
                      sx={{ opacity: open ? 1 : 0, transition: 'opacity .18s' }}
                    />
                  </ListItemButton>
                </Tooltip>
              )
            })}
          </List>
        </Drawer>

        {/* Main */}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            width: '100%',
            ml: { md: open ? `${drawerWidth}px` : `${collapsedWidth}px` },
            transition: 'margin .28s ease',
          }}
        >
          {/* offset del AppBar */}
          <Toolbar />
          <Container maxWidth="xl" sx={{ py: 3 }}>
            <Outlet />
          </Container>
        </Box>
      </Box>
    </ThemeProvider>
  )
}
