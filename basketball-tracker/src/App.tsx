import { useState, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { supabase } from './lib/supabase'
import type { Session } from '@supabase/supabase-js'
import Login from './pages/Login'
import Home from './pages/Home'
import Rutinas from './pages/Rutinas'
import Sesion from './pages/Sesion'
import Stats from './pages/Stats'
import Equipo from './pages/Equipo'

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setSession(session))
    return () => subscription.unsubscribe()
  }, [])

  if (session === undefined) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="text-orange-500 text-4xl animate-bounce">🏀</div>
    </div>
  )

  if (!session) return <Login />

  return (
    <div className="min-h-screen bg-gray-950">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/rutinas" element={<Rutinas />} />
          <Route path="/sesion/:rutinaId" element={<Sesion />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/stats/:id" element={<Stats />} />
          <Route path="/equipo" element={<Equipo />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </div>
  )
}
