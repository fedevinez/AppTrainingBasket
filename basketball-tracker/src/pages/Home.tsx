import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClipboardList, BarChart2, Play, Users, LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { type Profile, type Rutina } from '../types'

export default function Home() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [rutinas, setRutinas] = useState<Rutina[]>([])
  const navigate = useNavigate()

  useEffect(() => { cargar() }, [])

  async function cargar() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    setProfile(prof)
    const { data: ruts } = await supabase.from('rutinas').select('*').eq('usuario_id', user.id).order('created_at', { ascending: false }).limit(5)
    setRutinas(ruts || [])
  }

  async function cerrarSesion() {
    await supabase.auth.signOut()
  }

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-6 mt-2">
        <div>
          <h1 className="text-xl font-bold text-white">Hola, {profile?.nombre || '...'} 👋</h1>
          <p className="text-gray-400 text-sm">¿Listo para entrenar?</p>
        </div>
        <button onClick={cerrarSesion} className="text-gray-500 hover:text-gray-300 p-2">
          <LogOut size={20} />
        </button>
      </div>

      {profile?.rol === 'entrenador' && (
        <button
          onClick={() => navigate('/equipo')}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white rounded-2xl p-4 flex items-center gap-3 mb-6 transition-colors"
        >
          <Users size={22} />
          <div className="text-left">
            <p className="font-semibold">Vista Equipo</p>
            <p className="text-blue-200 text-xs">Ver estadísticas de todos los jugadores</p>
          </div>
        </button>
      )}

      <div className="grid grid-cols-2 gap-3 mb-8">
        <button onClick={() => navigate('/rutinas')}
          className="bg-gray-900 hover:bg-gray-800 rounded-2xl p-5 flex flex-col items-center gap-2 transition-colors">
          <ClipboardList size={28} className="text-orange-400" />
          <span className="text-white text-sm font-medium">Mis Rutinas</span>
        </button>
        <button onClick={() => navigate('/stats')}
          className="bg-gray-900 hover:bg-gray-800 rounded-2xl p-5 flex flex-col items-center gap-2 transition-colors">
          <BarChart2 size={28} className="text-blue-400" />
          <span className="text-white text-sm font-medium">Estadísticas</span>
        </button>
      </div>

      {rutinas.length > 0 && (
        <>
          <h2 className="text-white font-semibold mb-3">Iniciar sesión</h2>
          <div className="space-y-2">
            {rutinas.map(r => (
              <button
                key={r.id}
                onClick={() => navigate(`/sesion/${r.id}`)}
                className="w-full bg-gray-900 hover:bg-gray-800 rounded-2xl p-4 flex items-center justify-between transition-colors"
              >
                <div className="text-left">
                  <p className="text-white font-medium">{r.nombre}</p>
                  {r.descripcion && <p className="text-gray-400 text-xs mt-0.5">{r.descripcion}</p>}
                </div>
                <div className="bg-orange-500 rounded-xl p-2">
                  <Play size={16} className="text-white" fill="white" />
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {rutinas.length === 0 && (
        <div className="text-center mt-12">
          <p className="text-gray-500">Aún no tenés rutinas.</p>
          <button onClick={() => navigate('/rutinas')} className="text-orange-400 text-sm mt-2 underline">
            Crear mi primera rutina
          </button>
        </div>
      )}
    </div>
  )
}
