import { useEffect, useState, useMemo } from 'react'
import { Box, Card, CardContent, TextField, Typography, Button, Alert, Stack, Divider } from '@mui/material'
import GoogleIcon from '@mui/icons-material/Google'
import { useAuth } from '@/context/AuthContext.jsx'
import { useNavigate } from 'react-router-dom'
import { db } from '@/firebase/config'
import { doc, getDoc } from 'firebase/firestore'
import {
  getAuth,
  isSignInWithEmailLink,
  signInWithEmailLink,
  sendSignInLinkToEmail
} from 'firebase/auth'

export default function Login(){
  const { login, register, loginGoogle } = useAuth()
  const nav = useNavigate()

  const [isRegister, setIsRegister] = useState(false)
  const [email,setEmail] = useState('')
  const [pass,setPass] = useState('')
  const [name,setName] = useState('')

  const [err,setErr] = useState('')
  const [ok,setOk] = useState('')
  const [loading,setLoading] = useState(false)

  // Estados para flujo de Magic Link
  const [checkingLink, setCheckingLink] = useState(true)
  const [pendingLink, setPendingLink] = useState(false) // hay link en la URL y hay que confirmarlo
  const [emailForLink, setEmailForLink] = useState('')  // email a confirmar para el link detectado

  const BASE_URL = import.meta.env.VITE_PUBLIC_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '')
  const DYNAMIC_LINK_DOMAIN = import.meta.env.VITE_DYNAMIC_LINK_DOMAIN

  const goAfterAuth = async (uid) => {
    const snap = await getDoc(doc(db,'users',uid))
    const role = snap.exists() ? (snap.data().role || 'member') : 'member'
    nav(role === 'admin' ? '/admin' : '/', { replace:true })
  }

  // Detectar si venimos con un magic link (oobCode/mode=signIn)
  useEffect(()=>{
    const auth = getAuth()
    const href = typeof window !== 'undefined' ? window.location.href : ''

    ;(async ()=>{
      try{
        if (!href) return

        const url = new URL(href)
        const mode = url.searchParams.get('mode')
        // Si parece un link de sign-in y Firebase lo reconoce:
        if (mode === 'signIn' && isSignInWithEmailLink(auth, href)) {
          const stored = window.localStorage.getItem('emailForSignIn') || ''
          if (stored) {
            // Completar automáticamente
            try{
              const cred = await signInWithEmailLink(auth, stored, href)
              window.localStorage.removeItem('emailForSignIn')
              await goAfterAuth(cred.user.uid)
              return
            } catch (e) {
              // Si falla el stored, caemos a confirmación manual
              console.error('[MagicLink] error con stored email:', e)
              setErr(humanAuthError(e))
            }
          }
          // Pedir confirmación manual
          setPendingLink(true)
          setEmailForLink(stored || '')
          return
        }
      } catch (e) {
        console.error('[MagicLink] detection error:', e)
        setErr(humanAuthError(e))
      } finally {
        setCheckingLink(false)
      }
    })()
  }, [])

  const confirmMagicLink = async ()=>{
    setErr(''); setOk(''); setLoading(true)
    try{
      const auth = getAuth()
      const href = window.location.href
      if (!isSignInWithEmailLink(auth, href)) {
        setErr('El enlace ya no es válido. Pedí uno nuevo.')
        return
      }
      const emailToUse = emailForLink.trim()
      if (!emailToUse) { setErr('Ingresá tu email para completar el acceso.'); return }
      const cred = await signInWithEmailLink(auth, emailToUse, href)
      window.localStorage.removeItem('emailForSignIn')
      await goAfterAuth(cred.user.uid)
    }catch(e){
      setErr(humanAuthError(e))
    }finally{
      setLoading(false)
    }
  }

  const onMagicLink = async ()=>{
    setErr(''); setOk('')
    if(!email.trim()){
      setErr('Ingresá tu email para enviarte el enlace.')
      return
    }
    setLoading(true)
    try{
      const auth = getAuth()
      const actionCodeSettings = {
        url: `${BASE_URL}/login`,
        handleCodeInApp: true,
        ...(DYNAMIC_LINK_DOMAIN ? { dynamicLinkDomain: DYNAMIC_LINK_DOMAIN } : {})
      }
      await sendSignInLinkToEmail(auth, email.trim(), actionCodeSettings)
      window.localStorage.setItem('emailForSignIn', email.trim())
      setOk('Te enviamos un enlace a tu email. Abrilo para ingresar.')
    }catch(e){
      setErr(humanAuthError(e) || 'No pudimos enviar el enlace.')
    }finally{
      setLoading(false)
    }
  }

  const onSubmit = async (e)=>{
    e.preventDefault(); setErr(''); setOk(''); setLoading(true)
    try{
      const cred = isRegister
        ? await register(email,pass,name)
        : await login(email,pass)
      await goAfterAuth(cred.user.uid)
    }catch(e){ setErr(humanAuthError(e) || e.message) }
    finally{ setLoading(false) }
  }

  const onGoogle = async ()=>{
    setErr(''); setOk(''); setLoading(true)
    try{
      const cred = await loginGoogle()
      await goAfterAuth(cred.user.uid)
    }catch(e){ setErr(humanAuthError(e) || e.message) }
    finally{ setLoading(false) }
  }

  if (checkingLink) {
    return (
      <Box sx={{ display:'flex', justifyContent:'center', alignItems:'center', minHeight:'100vh', background:'linear-gradient(135deg, #0f1216, #1b2030)' }}>
        <Typography sx={{ color:'#e5e7eb' }}>Verificando enlace…</Typography>
      </Box>
    )
  }

  // Paso específico cuando hay link y falta confirmar email
  if (pendingLink) {
    return (
      <Box sx={{ display:'flex', justifyContent:'center', alignItems:'center', minHeight:'100vh', background:'linear-gradient(135deg, #0f1216, #1b2030)' }}>
        <Card sx={{ width: 420, borderRadius:3, boxShadow:'0 8px 30px rgba(0,0,0,0.3)' }}>
          <CardContent sx={{ p:4 }}>
            <Typography variant="h5" fontWeight={800} gutterBottom align="center" color="primary">
              Confirmar acceso
            </Typography>
            <Typography variant="body2" color="text.secondary" align="center" sx={{ mb:3 }}>
              Ingresá el email al que te enviamos el enlace para terminar de iniciar sesión.
            </Typography>
            {err && <Alert severity="error" sx={{ mb:2 }}>{err}</Alert>}
            <Stack spacing={2}>
              <TextField
                type="email"
                label="Email"
                value={emailForLink}
                onChange={(e)=>setEmailForLink(e.target.value)}
                placeholder="tuemail@ejemplo.com"
                required
              />
              <Button variant="contained" onClick={confirmMagicLink} disabled={loading}>
                Confirmar acceso
              </Button>
              <Button variant="text" onClick={()=>{ setPendingLink(false); setErr(''); }} sx={{ mt:1 }}>
                Volver al login
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    )
  }

  // Pantalla normal de login/registro
  return (
    <Box sx={{ display:'flex', justifyContent:'center', alignItems:'center', minHeight:'100vh', background:'linear-gradient(135deg, #0f1216, #1b2030)' }}>
      <Card sx={{ width: 420, borderRadius:3, boxShadow:'0 8px 30px rgba(0,0,0,0.3)' }}>
        <CardContent sx={{ p:4 }}>
          <Typography variant="h5" fontWeight={800} gutterBottom align="center" color="primary">
            {isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
          </Typography>
          <Typography variant="body2" color="text.secondary" align="center" sx={{ mb:3 }}>
            {isRegister ? 'Completá los datos para registrarte' : 'Accedé a tu cuenta para continuar'}
          </Typography>

          {err && <Alert severity="error" sx={{ mb:2 }}>{err}</Alert>}
          {ok && <Alert severity="success" sx={{ mb:2 }}>{ok}</Alert>}

          <Stack component="form" spacing={2} onSubmit={onSubmit}>
            {isRegister && (
              <TextField label="Nombre" value={name} onChange={e=>setName(e.target.value)} required />
            )}

            <TextField type="email" label="Email" value={email} onChange={e=>setEmail(e.target.value)} required />

            {!isRegister && (
              <Button variant="outlined" onClick={onMagicLink} disabled={loading}>
                Ingresar con enlace (email)
              </Button>
            )}

            <TextField type="password" label="Contraseña" value={pass} onChange={e=>setPass(e.target.value)} required />

            <Button type="submit" variant="contained" size="large" disabled={loading}>
              {isRegister ? 'Registrarme' : 'Ingresar'}
            </Button>
          </Stack>

          <Divider sx={{ my:3 }}>o</Divider>

          <Button variant="outlined" fullWidth startIcon={<GoogleIcon />} onClick={onGoogle} disabled={loading}>
            Ingresar con Google
          </Button>

          <Typography variant="body2" align="center" sx={{ mt:2 }}>
            {isRegister ? '¿Ya tenés cuenta?' : '¿No tenés cuenta?'}{' '}
            <Button
              variant="text"
              onClick={()=>{ setIsRegister(!isRegister); setErr(''); setOk('') }}
              sx={{ p:0, minWidth:'unset' }}
            >
              {isRegister ? 'Iniciá sesión' : 'Registrate'}
            </Button>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  )
}

/* ---------- helpers ---------- */
function humanAuthError(e){
  const code = e?.code || ''
  if (code.includes('expired') || code.includes('invalid-action-code')) return 'El enlace expiró o no es válido. Pedí uno nuevo.'
  if (code.includes('invalid-email')) return 'Email inválido. Verificá la dirección.'
  if (code.includes('user-disabled')) return 'Usuario deshabilitado.'
  if (code.includes('too-many-requests')) return 'Demasiados intentos. Probá de nuevo en unos minutos.'
  if (code.includes('network-request-failed')) return 'Error de red. Revisá tu conexión.'
  return e?.message || 'Ocurrió un error.'
}
