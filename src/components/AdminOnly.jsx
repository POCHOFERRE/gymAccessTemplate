import { Navigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext.jsx'
import AdminLayout from './AdminLayout.jsx'
export default function AdminOnly(){
  const { profile, loading } = useAuth()
  if(loading) return <div style={{padding:24}}>Cargando…</div>
  if(profile?.role!=='admin') return <Navigate to="/" replace/>
  return <AdminLayout/>
}
