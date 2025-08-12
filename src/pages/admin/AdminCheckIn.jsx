// src/pages/AdminCheckIn.jsx
import { useEffect, useRef, useState } from 'react'
import { Box, Card, CardContent, Typography, Alert, Button } from '@mui/material'
import { BrowserMultiFormatReader } from '@zxing/browser'
import { getFunctions, httpsCallable } from 'firebase/functions'
import { app } from '@/firebase/config' // tu app inicializada

export default function AdminCheckIn() {
  const videoRef = useRef(null)
  const readerRef = useRef(null)
  const controlsRef = useRef(null)
  const processingRef = useRef(false)
  const lastTextRef = useRef('')

  const [active, setActive] = useState(false)
  const [sev, setSev] = useState('info') // 'info' | 'success' | 'error'
  const [msg, setMsg] = useState('Apuntá la cámara al QR del socio…')

  const setInfo = (m) => { setSev('info'); setMsg(m) }
  const setSuccess = (m) => { setSev('success'); setMsg(m) }
  const setError = (m) => { setSev('error'); setMsg(m) }

  async function processText(text) {
    // evita procesar frames repetidos
    if (processingRef.current) return
    if (text && text === lastTextRef.current) return
    processingRef.current = true
    lastTextRef.current = text

    try {
      let payload
      try { payload = JSON.parse(text) } catch { throw new Error('QR inválido') }
      if (payload?.t !== 'checkin' || !payload?.r) throw new Error('QR inválido')

      // ⚠️ Tu función existente está en us-central1 (Spark). Cuando migres, cambiá región.
      const fx = getFunctions(app, 'us-central1')
      const call = httpsCallable(fx, 'checkInReservation')
      const { data } = await call({ reservationId: payload.r })

      setSuccess(`✅ Check-in OK (${data?.id || payload.r})`)
    } catch (e) {
      const m = (e?.message || String(e)).replace('FirebaseError: ', '')
      setError(m.includes('internal')
        ? 'Error interno. Verificá que la función exista en us-central1 y sea onCall.'
        : m
      )
      console.error('checkIn error', e)
    } finally {
      // cooldown para no disparar múltiples veces el mismo QR
      setTimeout(() => { processingRef.current = false }, 1200)
    }
  }

  useEffect(() => {
    const reader = new BrowserMultiFormatReader()
    readerRef.current = reader
    let stopped = false

    const start = async () => {
      try {
        const devices = await BrowserMultiFormatReader.listVideoInputDevices()
        const device = devices?.[0]
        if (!device) { setError('No hay cámara disponible'); return }

        setActive(true)
        const controls = await reader.decodeFromVideoDevice(
          device.deviceId,
          videoRef.current,
          (result) => {
            if (stopped || !result) return
            const text = result.getText?.()
            if (text) processText(text)
          }
        )
        controlsRef.current = controls
      } catch (e) {
        console.error('Camera error:', e)
        setError('Error de cámara: ' + (e?.message || 'No se pudo acceder a la cámara'))
      }
    }

    start()

    return () => {
      stopped = true
      try { controlsRef.current?.stop?.() } catch {}
      try { readerRef.current?.reset?.() } catch {}
    }
  }, [])

  return (
    <Box sx={{ p: 3, pb: 10 }}>
      <Typography variant="h6" fontWeight={800} sx={{ mb: 2 }}>
        Check-In por QR (Admin)
      </Typography>

      <div style={{ display: 'grid', placeItems: 'center', marginTop: 12 }}>
        <video
          ref={videoRef}
          style={{ width: '100%', maxWidth: 560, borderRadius: 12, border: '1px solid #2a3146' }}
          muted
          playsInline
          autoPlay
        />
      </div>

      <Alert severity={sev} sx={{ mt: 2 }}>
        {active ? msg : 'Inicializando cámara…'}
      </Alert>

      <Button
        sx={{ mt: 2 }}
        variant="outlined"
        onClick={() => {
          try { controlsRef.current?.stop?.() } catch {}
          try { readerRef.current?.reset?.() } catch {}
          window.location.reload()
        }}
      >
        Reintentar cámara
      </Button>
    </Box>
  )
}
