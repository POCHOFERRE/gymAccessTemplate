import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext.jsx'
export default function Protected(){
  const { user, loading } = useAuth()
  if(loading) return <div style={{padding:24}}>Cargando…</div>
  if(!user) return <Navigate to="/login" replace />
  return <Outlet/>
}
