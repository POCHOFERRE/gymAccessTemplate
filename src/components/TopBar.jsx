import { AppBar, Toolbar, Typography, IconButton, useMediaQuery, Box } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import { useAuth } from '@/context/AuthContext.jsx';
import { useEffect, useState } from 'react';
import { db } from '@/firebase/config';
import { doc, getDoc } from 'firebase/firestore';
import { useTheme } from '@/context/ThemeContext';
import ThemeSelector from './ThemeSelector';

export default function TopBar(){
  const { user } = useAuth()
  const [isAdmin, setIsAdmin] = useState(false)
  const { theme } = useTheme();
  const muiTheme = theme;
  const isMobile = useMediaQuery(muiTheme.breakpoints.down('md'));

  useEffect(()=>{
    const checkRole = async ()=>{
      if(user){
        const snap = await getDoc(doc(db,'users',user.uid))
        setIsAdmin(snap.exists() && snap.data().role === 'admin')
      }
    }
    checkRole()
  },[user])

  // Mostrar siempre el ThemeSelector, pero con diferentes estilos según el contexto
  const isCompact = isAdmin || isMobile;

  return (
    <AppBar 
      position="static"
      elevation={0}
      sx={{
        backgroundColor: isCompact ? 'transparent' : 'background.paper',
        color: 'text.primary',
        borderBottom: isCompact ? 'none' : '1px solid',
        borderColor: 'divider',
        boxShadow: 'none',
        position: isCompact ? 'fixed' : 'static',
        top: 0,
        right: 0,
        zIndex: 1200,
        width: isCompact ? 'auto' : '100%',
      }}
    >
      <Toolbar 
        disableGutters 
        sx={{ 
          px: isCompact ? 1 : { xs: 2, sm: 3 },
          minHeight: isCompact ? '40px !important' : '64px !important',
        }}
      >
        {!isCompact && (
          <Box sx={{ display: 'flex', alignItems: 'center', flexGrow: 1 }}>
            <IconButton 
              edge="start" 
              color="inherit" 
              aria-label="menu" 
              sx={{ 
                mr: 2,
                color: 'text.primary',
                '&:hover': {
                  backgroundColor: 'action.hover',
                },
              }}
            >
              <MenuIcon />
            </IconButton>
            <Typography 
              variant="h6" 
              sx={{ 
                fontWeight: 700,
                background: 'linear-gradient(45deg, var(--primary-color), var(--secondary-color))',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              Mi Gimnasio
            </Typography>
          </Box>
        )}
        
        <Box sx={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: 1,
          ml: isCompact ? 'auto' : 0,
          mr: isCompact ? 1 : 0,
        }}>
          <ThemeSelector compact={isCompact} />
        </Box>
      </Toolbar>
    </AppBar>
  )
}
