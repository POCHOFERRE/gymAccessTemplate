import { useState, useEffect } from 'react';
import { useTheme } from '@/context/ThemeContext';
import { getThemeList } from '@/themes';
import { 
  Box, 
  Button,
  Popover, 
  Typography, 
  Grid,
  IconButton,
  Tooltip,
  useMediaQuery
} from '@mui/material';
import PaletteIcon from '@mui/icons-material/Palette';
import CheckIcon from '@mui/icons-material/Check';

export default function ThemeSelector({ compact = false, fullWidth = false }) {
  const [anchorEl, setAnchorEl] = useState(null);
  const { themeName, changeTheme, theme: muiTheme } = useTheme();
  const isMobile = useMediaQuery(muiTheme?.breakpoints?.down('sm') || '');
  const [themes, setThemes] = useState([]);
  
  // Default theme values in case muiTheme is not loaded yet
  const defaultTheme = {
    palette: {
      primary: { main: '#f7b22a' },
      secondary: { main: '#1b2030' },
      background: { paper: '#1b2030', default: '#0f1216' },
      divider: 'rgba(255, 255, 255, 0.12)'
    }
  };
  
  const safeTheme = muiTheme || defaultTheme;

  useEffect(() => {
    setThemes(getThemeList());
  }, []);

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleThemeChange = (themeId) => {
    changeTheme(themeId);
    handleClose();
  };

  const open = Boolean(anchorEl);
  const id = open ? 'theme-selector-popover' : undefined;

  return (
    <>
      <Tooltip title="Cambiar tema">
        <IconButton
          onClick={handleClick}
          color="inherit"
          aria-label="cambiar tema"
          sx={{
            borderRadius: '50%',
            p: compact ? 1 : 1.5,
            transition: 'all 0.3s ease',
            '&:hover': {
              transform: 'scale(1.1)',
              backgroundColor: 'rgba(255, 255, 255, 0.1)'
            },
            backgroundColor: compact ? 'rgba(0, 0, 0, 0.1)' : 'transparent',
            border: compact ? '1px solid rgba(255, 255, 255, 0.1)' : 'none',
          }}
        >
          <PaletteIcon fontSize={compact ? 'small' : 'medium'} />
        </IconButton>
      </Tooltip>

      <Popover
        id={id}
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: compact ? 'right' : 'center',
        }}
        transformOrigin={{
          vertical: 'top',
          horizontal: compact ? 'right' : 'center',
        }}
        sx={{
          '& .MuiPaper-root': {
            marginTop: compact ? '8px' : 0,
            marginRight: compact ? '8px' : 0,
          },
        }}
        PaperProps={{
          sx: {
            p: fullWidth ? 0 : 2,
            borderRadius: 2,
            minWidth: fullWidth ? '100%' : isMobile ? '90vw' : 300,
            maxWidth: fullWidth ? '100%' : 600,
            background: safeTheme.palette.background.paper,
            border: `1px solid ${safeTheme.palette.divider}`,
            boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
          },
        }}
      >
        <Box sx={{ p: fullWidth ? 2 : 0 }}>
          <Typography variant="subtitle1" fontWeight="bold" mb={2}>
            Seleccionar tema
          </Typography>
          <Grid container spacing={1}>
            {themes.map((theme) => (
              <Grid item xs={fullWidth ? 12 : 6} sm={fullWidth ? 6 : 6} key={theme.id}>
                <Button
                  fullWidth
                  onClick={() => handleThemeChange(theme.id)}
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    position: 'relative',
                    overflow: 'hidden',
                    border: `2px solid ${
                      themeName === theme.id 
                        ? safeTheme.palette.primary.main 
                        : safeTheme.palette.divider
                    }`,
                    '&:hover': {
                      transform: 'translateY(-2px)',
                      boxShadow: 2,
                    },
                    transition: 'all 0.3s ease',
                  }}
                >
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      width: 20,
                      height: 20,
                      borderRadius: '50%',
                      backgroundColor: safeTheme.palette.primary.main,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: themeName === theme.id ? 1 : 0,
                      transition: 'opacity 0.2s ease',
                    }}
                  >
                    <CheckIcon sx={{ color: '#fff', fontSize: 14 }} />
                  </Box>
                  <Box
                    sx={{
                      width: '100%',
                      height: fullWidth ? 80 : 60,
                      borderRadius: 1,
                      background: `linear-gradient(135deg, ${theme?.palette?.primary?.main || '#f7b22a'} 0%, ${theme?.palette?.secondary?.main || '#1b2030'} 100%)`,
                      mb: 1,
                    }}
                  />
                  <Typography variant="caption" sx={{ fontSize: 12, display: 'block' }}>
                    {theme.name}
                  </Typography>
                </Button>
              </Grid>
            ))}
          </Grid>
        </Box>
      </Popover>
    </>
  );
}
