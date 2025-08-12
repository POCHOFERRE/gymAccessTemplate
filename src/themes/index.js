import { createTheme } from '@mui/material/styles';

export const themeConfigs = {
  default: {
    name: 'Oscuro Predeterminado',
    theme: createTheme({
      palette: {
        mode: 'dark',
        primary: { main: '#f7b22a' },  // Amarillo gimnasio
        secondary: { main: '#1b2030' }, // Gris oscuro
        background: { default: '#0f1216', paper: '#1b2030' },
        text: { primary: '#ffffff', secondary: '#c9d1d9' }
      }
    })
  },
  light: {
    name: 'Claro Profesional',
    theme: createTheme({
      palette: {
        mode: 'light',
        primary: { main: '#1976d2' },  // Azul profesional
        secondary: { main: '#9c27b0' }, // Púrpura
        background: { default: '#f5f5f5', paper: '#ffffff' },
        text: { primary: 'rgba(0, 0, 0, 0.87)', secondary: 'rgba(0, 0, 0, 0.6)' }
      }
    })
  },
  energy: {
    name: 'Energía',
    theme: createTheme({
      palette: {
        mode: 'dark',
        primary: { main: '#ff5722' },  // Naranja energía
        secondary: { main: '#ffc107' }, // Amarillo
        background: { default: '#121212', paper: '#1e1e1e' },
        text: { primary: '#ffffff', secondary: '#b0b0b0' }
      }
    })
  },
  nature: {
    name: 'Naturaleza',
    theme: createTheme({
      palette: {
        mode: 'light',
        primary: { main: '#2e7d32' },  // Verde naturaleza
        secondary: { main: '#558b2f' }, // Verde oliva
        background: { default: '#f1f8e9', paper: '#ffffff' },
        text: { primary: '#1b5e20', secondary: '#33691e' }
      }
    })
  },
  royal: {
    name: 'Real',
    theme: createTheme({
      palette: {
        mode: 'dark',
        primary: { main: '#7b1fa2' },  // Púrpura real
        secondary: { main: '#f50057' }, // Rosa
        background: { default: '#1a1a1a', paper: '#2d2d2d' },
        text: { primary: '#e1bee7', secondary: '#ce93d8' }
      }
    })
  }
};

export const getTheme = (themeName) => {
  return themeConfigs[themeName] || themeConfigs.default;
};

export const getThemeNames = () => {
  return Object.keys(themeConfigs);
};

export const getThemeList = () => {
  return Object.entries(themeConfigs).map(([key, { name }]) => ({
    id: key,
    name
  }));
};
