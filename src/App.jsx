import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Protected from './components/Protected.jsx'
import AdminOnly from './components/AdminOnly.jsx'
import MemberOnly from './components/MemberOnly.jsx'

import MainPage from './pages/MainPage.jsx'
import Login from './pages/Login.jsx'
import Reservas from './pages/Reservas.jsx'
import Progreso from './pages/Progreso.jsx'
import Planes from './pages/Planes.jsx'
import Perfil from './pages/Perfil.jsx'              // ⬅️ NUEVO

import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import AdminClases from './pages/admin/AdminClases.jsx'
import AdminSocios from './pages/admin/AdminSocios.jsx'
import AdminReservas from './pages/admin/AdminReservas.jsx'
import AdminCaja from './pages/admin/AdminCaja.jsx'
import AdminPlantillas from './pages/admin/AdminPlantillas.jsx'
import AdminCheckIn from './pages/admin/AdminCheckIn.jsx'

import { useAuth } from './context/AuthContext.jsx'
import TopBar from './components/TopBar.jsx'
import BottomBar from './components/BottomBar.jsx'

export default function App(){
  const { profile, loading } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const loc = useLocation()

  const hideTopBar = loc.pathname.startsWith('/admin')

  return (
    <>
      {!hideTopBar && <TopBar/>}

      <Routes>
        {/* Login público */}
        <Route path="/login" element={<Login/>} />

        {/* Root: si es admin, va directo al panel */}
        <Route
          path="/"
          element={
            loading
              ? <div style={{ padding: 24 }}>Cargando…</div>
              : (isAdmin
                  ? <Navigate to="/admin" replace />
                  : <Protected><MemberOnly/><MainPage/></Protected>)
          }
        />

        <Route path="/home" element={<Navigate to="/" replace />} />

        {/* Rutas SOCIO (protegidas + solo miembro) */}
        <Route element={<Protected/>}>
          <Route element={<MemberOnly/>}>
            <Route path="/reservas" element={<Reservas/>} />
            <Route path="/progreso" element={<Progreso/>} />
            <Route path="/planes" element={<Planes/>} />
            <Route path="/perfil" element={<Perfil/>} />   {/* ⬅️ NUEVO */}
          </Route>
        </Route>

        {/* Rutas ADMIN (solo admin) */}
        <Route path="/admin" element={<AdminOnly/>}>
          <Route index element={<AdminDashboard/>}/>
          <Route path="clases" element={<AdminClases/>}/>
          <Route path="reservas" element={<AdminReservas/>}/>
          <Route path="socios" element={<AdminSocios/>}/>
          <Route path="caja" element={<AdminCaja/>}/>
          <Route path="plantillas" element={<AdminPlantillas/>}/>
          <Route path="checkin" element={<AdminCheckIn/>}/>
        </Route>

        {/* Cualquier otra ruta */}
        <Route path="*" element={<Navigate to={isAdmin ? "/admin" : "/"} replace/>} />
      </Routes>

      <BottomBar />
    </>
  )
}
