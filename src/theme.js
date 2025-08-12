// theme.js
import { createTheme } from '@mui/material/styles'

const theme = createTheme({
  palette: {
    primary: { main: '#f7b22a' },  // Amarillo gimnasio
    secondary: { main: '#1b2030' }, // Gris oscuro
    background: { default: '#0f1216', paper: '#1b2030' },
    text: { primary: '#ffffff', secondary: '#c9d1d9' }
  }
})

export default theme
