import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, orderBy, query, limit } from 'firebase/firestore';
import { db } from '@/firebase/config';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Grid, Button, Stack,
  CardActionArea, Divider, Skeleton, Tooltip, Container
} from '@mui/material';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import FitnessCenterIcon from '@mui/icons-material/FitnessCenter';
import GroupsIcon from '@mui/icons-material/Groups';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { fmt, toDate } from '@/utils/datetime.js';
import { useAuth } from '@/context/AuthContext.jsx';

export default function Inicio() {
  const { profile } = useAuth();
  const [next, setNext] = useState(null);

  useEffect(() => {
    const q = query(collection(db, 'clases'), orderBy('fecha', 'asc'), limit(12));
    const unsub = onSnapshot(q, s => setNext(s.docs.map(d => ({ id: d.id, ...d.data() }))));
    return () => unsub();
  }, []);

  const upcoming = useMemo(() => {
    if (!next) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return next
      .filter(c => {
        const f = toDate(c.fecha);
        if (!f) return false;
        f.setHours(0, 0, 0, 0);
        return f >= today;
      })
      .slice(0, 6);
  }, [next]);

  const handleTestClick = () => {
    alert('¡Botón de prueba funcionando correctamente!');
  };

  return (
    <Container maxWidth="lg" disableGutters>
      <Box
        sx={{
          p: { xs: 2, sm: 3 },
          pb: { xs: 8, sm: 10, md: 4 },
          minHeight: '100vh',
          boxSizing: 'border-box',
          position: 'relative',
          '&::after': {
            content: '""',
            display: 'block',
            height: { xs: '72px', sm: '64px' },
            width: '100%',
            flexShrink: 0,
          },
        }}
      >
        {/* Botón de prueba */}
        <Button
          variant="contained"
          color="primary"
          onClick={handleTestClick}
          sx={{ mb: 3, width: '100%' }}
        >
          Probar Botón
        </Button>

        {/* Contenido existente de Home */}
        <Box
          sx={{
            mb: 4,
            p: 3,
            borderRadius: 3,
            background: 'linear-gradient(135deg, #f5f7fa 0%, #e4e8f0 100%)',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          }}
        >
          <Typography variant="h5" component="h1" gutterBottom sx={{ fontWeight: 'bold' }}>
            ¡Bienvenido a tu Gimnasio!
          </Typography>
          <Typography variant="body1" paragraph>
            Descubre nuestras clases y actividades para mantenerte en forma.
          </Typography>
        </Box>

        {/* Sección de prueba */}
        <Box
          sx={{
            mb: 4,
            p: 3,
            borderRadius: 3,
            backgroundColor: 'background.paper',
            boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
          }}
        >
          <Typography variant="h6" gutterBottom sx={{ fontWeight: 'bold' }}>
            Próximas Clases
          </Typography>
          <Grid container spacing={2}>
            {upcoming ? (
              upcoming.map((clase) => (
                <Grid item xs={12} sm={6} md={4} key={clase.id}>
                  <Card>
                    <CardContent>
                      <Typography variant="subtitle1" gutterBottom>
                        {clase.nombre}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {fmt(clase.fecha?.toDate())}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              ))
            ) : (
              // Loading state
              [1, 2, 3].map((i) => (
                <Grid item xs={12} sm={6} md={4} key={i}>
                  <Skeleton variant="rectangular" height={120} />
                </Grid>
              ))
            )}
          </Grid>
        </Box>
      </Box>
    </Container>
  );
}
