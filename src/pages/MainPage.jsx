import { Box, Container, Typography, useTheme } from '@mui/material';
import ThemeSelector from '@/components/ThemeSelector';

export default function MainPage() {
  const theme = useTheme();

  return (
    <Container maxWidth="md" sx={{ 
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      p: 3,
      textAlign: 'center'
    }}>
      <Box sx={{ 
        width: '100%',
        maxWidth: 600,
        p: 4,
        borderRadius: 4,
        bgcolor: 'background.paper',
        boxShadow: theme.shadows[3],
        mb: 4
      }}>
        <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 'bold' }}>
          Selector de Temas
        </Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          Personaliza la apariencia de la aplicación seleccionando un tema.
        </Typography>
        
        <Box sx={{ mt: 4, mb: 2, width: '100%' }}>
          <ThemeSelector fullWidth />
        </Box>
      </Box>
    </Container>
  );
}
