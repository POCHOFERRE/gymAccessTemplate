import * as React from 'react'
import {
  Card, CardContent, Typography, Chip, Stack, Divider, Box, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow, Paper
} from '@mui/material'

/**
 * props:
 * - titulo: string
 * - semana: string (ej: "12/08 - 18/08")
 * - detalle: string (texto libre)
 * - dias: [{ titulo, ejercicios: [{ nombre, series, reps, carga, notas }] }]
 * - compact: boolean (opcional: true = margenes reducidos)
 */
export default function PlanViewer({ titulo='Plan semanal', semana, detalle, dias=[], compact=false }) {
  return (
    <Card variant="outlined" sx={{ overflow: 'hidden' }}>
      <CardContent sx={{ p: compact ? 2 : 3 }}>
        {/* Header */}
        <Stack direction={{ xs:'column', sm:'row' }} alignItems={{ xs:'flex-start', sm:'center' }} spacing={2} justifyContent="space-between">
          <Typography variant="h5" fontWeight={800}>{titulo}</Typography>
          {semana && <Chip label={`Semana: ${semana}`} color="default" />}
        </Stack>

        {/* Descripción breve */}
        {detalle && (
          <>
            <Typography variant="body1" sx={{ mt: 1.5, whiteSpace: 'pre-wrap' }}>{detalle}</Typography>
            <Divider sx={{ my: 2.5 }} />
          </>
        )}

        {/* Días */}
        <Stack spacing={2.5}>
          {dias.map((d, idx) => (
            <Card key={idx} variant="outlined" sx={{ borderColor: 'divider' }}>
              <CardContent sx={{ p: compact ? 2 : 2.5 }}>
                <Typography variant="h6" fontWeight={800} sx={{ mb: 1 }}>{d?.titulo || `Día ${idx+1}`}</Typography>
                {Array.isArray(d?.ejercicios) && d.ejercicios.length > 0 ? (
                  <TableContainer component={Paper} elevation={0} sx={{ background: 'transparent' }}>
                    <Table size="small" aria-label="tabla-ejercicios">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Ejercicio</TableCell>
                          <TableCell sx={{ fontWeight: 700, width: 120 }}>Series</TableCell>
                          <TableCell sx={{ fontWeight: 700, width: 120 }}>Reps</TableCell>
                          <TableCell sx={{ fontWeight: 700, width: 140 }}>Carga</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Notas</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {d.ejercicios.map((e, j) => (
                          <TableRow key={j}>
                            <TableCell>{e?.nombre || '-'}</TableCell>
                            <TableCell>{e?.series || '-'}</TableCell>
                            <TableCell>{e?.reps || '-'}</TableCell>
                            <TableCell>{e?.carga || '-'}</TableCell>
                            <TableCell>{e?.notas || ''}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Typography variant="body2" color="text.secondary">Sin ejercicios cargados.</Typography>
                )}
              </CardContent>
            </Card>
          ))}
        </Stack>

        {/* Pie/nota */}
        <Box sx={{ mt: 3, opacity: 0.75 }}>
          <Typography variant="caption">
            * Recordá calentar y estirar. Consultá al profe para ajustar cargas.
          </Typography>
        </Box>
      </CardContent>
    </Card>
  )
}
