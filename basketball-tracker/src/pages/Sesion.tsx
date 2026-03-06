import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { type SerieRutina } from '../types'

export default function Sesion() {
  const { rutinaId } = useParams()
  const navigate = useNavigate()
  const [series, setSeries] = useState<SerieRutina[]>([])
  const [sesionId, setSesionId] = useState<string | null>(null)
  const [indice, setIndice] = useState(0)
  const [intentos, setIntentos] = useState(0)
  const [encestadas, setEncestadas] = useState(0)
  const [guardado, setGuardado] = useState<boolean[]>([])
  const [finalizada, setFinalizada] = useState(false)
  const [loading, setLoading] = useState(true)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => { iniciarSesion() }, [])

  async function iniciarSesion() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || !rutinaId) return

    const { data: seriesData } = await supabase
      .from('series_rutina').select('*').eq('rutina_id', rutinaId).order('orden')
    if (!seriesData || seriesData.length === 0) { navigate('/'); return }

    const { data: sesion } = await supabase
      .from('sesiones').insert({ usuario_id: user.id, rutina_id: rutinaId, fecha: new Date().toISOString() })
      .select().single()

    setSeries(seriesData)
    setSesionId(sesion?.id || null)
    setGuardado(new Array(seriesData.length).fill(false))
    setIntentos(seriesData[0].cantidad_intentos)
    setEncestadas(0)
    setLoading(false)
  }

  async function guardarSerie() {
    if (!sesionId || guardando) return
    setGuardando(true)
    const serie = series[indice]

    await supabase.from('series_ejecutadas').insert({
      sesion_id: sesionId,
      zona: serie.zona,
      tipo_tiro: serie.tipo_tiro,
      intentos,
      encestadas,
    })

    const nuevoGuardado = [...guardado]
    nuevoGuardado[indice] = true
    setGuardado(nuevoGuardado)

    if (indice + 1 >= series.length) {
      setFinalizada(true)
    } else {
      const siguiente = series[indice + 1]
      setIndice(indice + 1)
      setIntentos(siguiente.cantidad_intentos)
      setEncestadas(0)
    }
    setGuardando(false)
  }

  if (loading) return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <p className="text-gray-400">Cargando rutina...</p>
    </div>
  )

  if (finalizada) return (
    <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center px-6 text-center">
      <CheckCircle size={64} className="text-green-500 mb-4" />
      <h2 className="text-2xl font-bold text-white mb-2">¡Sesión completada!</h2>
      <p className="text-gray-400 mb-8">Todas las series registradas correctamente.</p>
      <button onClick={() => navigate('/stats')}
        className="w-full max-w-xs bg-orange-500 hover:bg-orange-600 text-white font-semibold py-3 rounded-xl mb-3">
        Ver mis estadísticas
      </button>
      <button onClick={() => navigate('/')}
        className="w-full max-w-xs bg-gray-800 hover:bg-gray-700 text-white font-semibold py-3 rounded-xl">
        Volver al inicio
      </button>
    </div>
  )

  const serie = series[indice]
  const pct = intentos > 0 ? Math.round((encestadas / intentos) * 100) : 0

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <div className="flex items-center gap-3 p-4 border-b border-gray-800">
        <button onClick={() => { if (confirm('¿Salir? Se perderá el progreso de la sesión.')) navigate('/') }}
          className="text-gray-400 hover:text-white">
          <ArrowLeft size={22} />
        </button>
        <div className="flex-1">
          <p className="text-gray-400 text-xs">Serie {indice + 1} de {series.length}</p>
          <div className="w-full bg-gray-800 rounded-full h-1.5 mt-1">
            <div
              className="bg-orange-500 h-1.5 rounded-full transition-all"
              style={{ width: `${((indice) / series.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-6 gap-8">
        <div className="text-center">
          <p className="text-orange-400 text-sm font-semibold uppercase tracking-wide mb-1">{serie.tipo_tiro}</p>
          <h2 className="text-white text-2xl font-bold">{serie.zona}</h2>
        </div>

        <div className="w-full max-w-xs space-y-6">
          <div className="bg-gray-900 rounded-2xl p-5">
            <p className="text-gray-400 text-sm text-center mb-4">Intentos lanzados</p>
            <div className="flex items-center justify-between">
              <button
                onClick={() => setIntentos(v => Math.max(0, v - 1))}
                className="bg-gray-800 active:bg-gray-700 text-white w-14 h-14 rounded-2xl text-2xl font-bold flex items-center justify-center select-none"
              >−</button>
              <span className="text-white text-5xl font-bold tabular-nums">{intentos}</span>
              <button
                onClick={() => setIntentos(v => v + 1)}
                className="bg-gray-800 active:bg-gray-700 text-white w-14 h-14 rounded-2xl text-2xl font-bold flex items-center justify-center select-none"
              >+</button>
            </div>
          </div>

          <div className="bg-gray-900 rounded-2xl p-5">
            <p className="text-gray-400 text-sm text-center mb-4">Encestadas</p>
            <div className="flex items-center justify-between">
              <button
                onClick={() => setEncestadas(v => Math.max(0, v - 1))}
                className="bg-gray-800 active:bg-gray-700 text-white w-14 h-14 rounded-2xl text-2xl font-bold flex items-center justify-center select-none"
              >−</button>
              <span className="text-green-400 text-5xl font-bold tabular-nums">{encestadas}</span>
              <button
                onClick={() => setEncestadas(v => Math.min(intentos, v + 1))}
                className="bg-green-600 active:bg-green-700 text-white w-14 h-14 rounded-2xl text-2xl font-bold flex items-center justify-center select-none"
              >+</button>
            </div>
          </div>
        </div>

        <div className="text-center">
          <p className="text-gray-400 text-sm">Efectividad</p>
          <p className={`text-3xl font-bold ${pct >= 70 ? 'text-green-400' : pct >= 50 ? 'text-yellow-400' : 'text-red-400'}`}>
            {pct}%
          </p>
        </div>
      </div>

      <div className="p-4">
        <button
          onClick={guardarSerie}
          disabled={guardando}
          className="w-full bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-bold py-4 rounded-2xl text-lg transition-colors disabled:opacity-50"
        >
          {indice + 1 >= series.length ? 'Finalizar sesión' : 'Siguiente serie →'}
        </button>
      </div>
    </div>
  )
}
