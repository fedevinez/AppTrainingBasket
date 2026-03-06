import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { type Profile } from '../types'

interface JugadorStats extends Profile {
  sesiones: number
  pct: number
}

export default function Equipo() {
  const [jugadores, setJugadores] = useState<JugadorStats[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => { cargarEquipo() }, [])

  async function cargarEquipo() {
    const { data: profiles } = await supabase.from('profiles').select('*').eq('rol', 'jugador')
    if (!profiles) { setLoading(false); return }

    const desde = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()

    const jugadoresStats = await Promise.all(profiles.map(async (p: Profile) => {
      const { data: sesiones } = await supabase
        .from('sesiones')
        .select('id, series_ejecutadas(intentos, encestadas)')
        .eq('usuario_id', p.id)
        .gte('fecha', desde)

      const series = sesiones?.flatMap((s: { series_ejecutadas: { intentos: number; encestadas: number }[] }) => s.series_ejecutadas) || []
      const totalI = series.reduce((a: number, s: { intentos: number }) => a + s.intentos, 0)
      const totalE = series.reduce((a: number, s: { encestadas: number }) => a + s.encestadas, 0)

      return {
        ...p,
        sesiones: sesiones?.length || 0,
        pct: totalI > 0 ? Math.round((totalE / totalI) * 100) : 0,
      }
    }))

    setJugadores(jugadoresStats.sort((a, b) => b.pct - a.pct))
    setLoading(false)
  }

  return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/')} className="text-gray-400 hover:text-white">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-bold text-white">Vista Equipo</h1>
        <span className="ml-auto text-gray-500 text-xs">Últimos 30 días</span>
      </div>

      {loading ? (
        <p className="text-gray-400 text-center mt-16">Cargando...</p>
      ) : jugadores.length === 0 ? (
        <p className="text-gray-500 text-center mt-16">No hay jugadores registrados</p>
      ) : (
        <div className="space-y-3">
          {jugadores.map((j, i) => (
            <button
              key={j.id}
              onClick={() => navigate(`/stats/${j.id}`)}
              className="w-full bg-gray-900 rounded-2xl p-4 flex items-center gap-4 text-left hover:bg-gray-800 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center text-orange-400 font-bold text-sm">
                {i + 1}
              </div>
              <div className="flex-1">
                <p className="text-white font-medium">{j.nombre}</p>
                <p className="text-gray-400 text-xs mt-0.5">{j.sesiones} sesiones este mes</p>
              </div>
              <div className="text-right">
                <p className={`text-xl font-bold ${j.pct >= 70 ? 'text-green-400' : j.pct >= 50 ? 'text-yellow-400' : j.pct > 0 ? 'text-red-400' : 'text-gray-600'}`}>
                  {j.pct > 0 ? `${j.pct}%` : '—'}
                </p>
                <p className="text-gray-500 text-xs">efectividad</p>
              </div>
              <ChevronRight size={16} className="text-gray-600" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
