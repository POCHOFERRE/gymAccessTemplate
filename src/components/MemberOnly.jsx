// components/MemberOnly.jsx
import { Outlet, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext.jsx'
import dayjs from 'dayjs'

// Normaliza fecha (Timestamp | string | Date)
const toDateSafe = (v) => {
  if (!v) return null
  if (v?.toDate) return v.toDate()
  if (v instanceof Date) return v
  if (typeof v === 'string' || typeof v === 'number') {
    const d = new Date(v)
    return isNaN(d) ? null : d
  }
  return null
}

// Regla de membresía activa: estado "activa" + (créditos > 0 o plan ilimitado) + no vencida
const isActiveMembership = (m) => {
  if (!m) return false
  const estadoOk = (m.estado || '').toLowerCase() === 'activa'
  const ilimitado = (m.plan || '').toLowerCase().includes('ilimit') // opcional si manejás plan ilimitado
  const creditosOk = ilimitado ? true : Number(m.creditos ?? 0) > 0
  const vence = toDateSafe(m.vence)
  const venceOk = !vence || dayjs(vence).endOf('day').isAfter(dayjs())
  return estadoOk && creditosOk && venceOk
}

export default function MemberOnly(){
  const { profile, loading } = useAuth()
  const loc = useLocation()

  if (loading) return null

  // No logueado → login
  if (!profile) {
    return <Navigate to="/login" replace state={{ from: loc }} />
  }

  // Admins no usan rutas de miembro
  if (profile.role === 'admin') {
    return <Navigate to="/admin" replace state={{ from: loc }} />
  }

  // Permitir siempre ver /perfil aunque no tenga membresía (evita bucle y muestra CTA)
  const isPerfil = loc.pathname.startsWith('/perfil')

  if (!isActiveMembership(profile.membresia) && !isPerfil) {
    return <Navigate to="/perfil?needMembership=1" replace />
  }

  return <Outlet/>
}
