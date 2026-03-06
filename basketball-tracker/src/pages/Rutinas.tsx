import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, ChevronRight, ArrowLeft } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { ZONAS, TIPOS_TIRO, type Rutina, type SerieRutina } from '../types'

export default function Rutinas() {
  const [rutinas, setRutinas] = useState<Rutina[]>([])
  const [vista, setVista] = useState<'lista' | 'nueva' | 'editar'>('lista')
  const [rutinaActual, setRutinaActual] = useState<Rutina | null>(null)
  const [series, setSeries] = useState<SerieRutina[]>([])
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  useEffect(() => { cargarRutinas() }, [])

  async function cargarRutinas() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('rutinas').select('*').eq('usuario_id', user.id).order('created_at', { ascending: false })
    if (data) setRutinas(data)
  }

  async function abrirRutina(rutina: Rutina) {
    setRutinaActual(rutina)
    setNombre(rutina.nombre)
    setDescripcion(rutina.descripcion)
    const { data } = await supabase.from('series_rutina').select('*').eq('rutina_id', rutina.id).order('orden')
    setSeries(data || [])
    setVista('editar')
  }

  function nuevaRutina() {
    setRutinaActual(null)
    setNombre('')
    setDescripcion('')
    setSeries([])
    setVista('nueva')
  }

  function agregarSerie() {
    const nueva: SerieRutina = {
      id: crypto.randomUUID(),
      rutina_id: rutinaActual?.id || '',
      zona: ZONAS[0],
      tipo_tiro: TIPOS_TIRO[0],
      cantidad_intentos: 10,
      orden: series.length,
    }
    setSeries([...series, nueva])
  }

  function actualizarSerie(idx: number, campo: keyof SerieRutina, valor: string | number) {
    setSeries(series.map((s, i) => i === idx ? { ...s, [campo]: valor } : s))
  }

  function eliminarSerie(idx: number) {
    setSeries(series.filter((_, i) => i !== idx))
  }

  async function guardarRutina() {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    if (vista === 'nueva') {
      const { data } = await supabase.from('rutinas').insert({ usuario_id: user.id, nombre, descripcion }).select().single()
      if (data) {
        await supabase.from('series_rutina').insert(series.map((s, i) => ({ ...s, rutina_id: data.id, orden: i })))
      }
    } else if (rutinaActual) {
      await supabase.from('rutinas').update({ nombre, descripcion }).eq('id', rutinaActual.id)
      await supabase.from('series_rutina').delete().eq('rutina_id', rutinaActual.id)
      await supabase.from('series_rutina').insert(series.map((s, i) => ({ ...s, rutina_id: rutinaActual.id, orden: i })))
    }

    await cargarRutinas()
    setVista('lista')
    setLoading(false)
  }

  async function eliminarRutina(id: string) {
    if (!confirm('¿Eliminar esta rutina?')) return
    await supabase.from('series_rutina').delete().eq('rutina_id', id)
    await supabase.from('rutinas').delete().eq('id', id)
    await cargarRutinas()
  }

  if (vista === 'lista') return (
    <div className="p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-6">
        <button onClick={() => navigate('/')} className="text-gray-400 hover:text-white">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-bold text-white">Mis Rutinas</h1>
        <button onClick={nuevaRutina} className="bg-orange-500 hover:bg-orange-600 text-white rounded-xl p-2">
          <Plus size={20} />
        </button>
      </div>

      {rutinas.length === 0 ? (
        <div className="text-center text-gray-500 mt-16">
          <p className="text-lg">Sin rutinas todavía</p>
          <p className="text-sm mt-1">Creá tu primera rutina de tiro</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rutinas.map(r => (
            <div key={r.id} className="bg-gray-900 rounded-2xl p-4 flex items-center justify-between">
              <button onClick={() => abrirRutina(r)} className="flex-1 text-left">
                <p className="text-white font-medium">{r.nombre}</p>
                {r.descripcion && <p className="text-gray-400 text-xs mt-0.5">{r.descripcion}</p>}
              </button>
              <div className="flex items-center gap-2">
                <button onClick={() => eliminarRutina(r.id)} className="text-gray-600 hover:text-red-400 p-1">
                  <Trash2 size={16} />
                </button>
                <button onClick={() => abrirRutina(r)} className="text-gray-400">
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <div className="p-4 max-w-lg mx-auto pb-24">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => setVista('lista')} className="text-gray-400 hover:text-white">
          <ArrowLeft size={22} />
        </button>
        <h1 className="text-xl font-bold text-white">{vista === 'nueva' ? 'Nueva Rutina' : 'Editar Rutina'}</h1>
      </div>

      <div className="space-y-3 mb-6">
        <input
          type="text"
          placeholder="Nombre de la rutina"
          value={nombre}
          onChange={e => setNombre(e.target.value)}
          className="w-full bg-gray-900 text-white rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-orange-500 placeholder-gray-500"
        />
        <input
          type="text"
          placeholder="Descripción (opcional)"
          value={descripcion}
          onChange={e => setDescripcion(e.target.value)}
          className="w-full bg-gray-900 text-white rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-orange-500 placeholder-gray-500"
        />
      </div>

      <div className="flex items-center justify-between mb-3">
        <h2 className="text-white font-semibold">Series ({series.length})</h2>
        <button onClick={agregarSerie} className="flex items-center gap-1 text-orange-400 text-sm font-medium">
          <Plus size={16} /> Agregar serie
        </button>
      </div>

      <div className="space-y-3">
        {series.map((s, i) => (
          <div key={s.id} className="bg-gray-900 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-orange-400 text-xs font-semibold">SERIE {i + 1}</span>
              <button onClick={() => eliminarSerie(i)} className="text-gray-600 hover:text-red-400">
                <Trash2 size={15} />
              </button>
            </div>
            <select
              value={s.zona}
              onChange={e => actualizarSerie(i, 'zona', e.target.value)}
              className="w-full bg-gray-800 text-white rounded-xl px-3 py-2 text-sm outline-none"
            >
              {ZONAS.map(z => <option key={z} value={z}>{z}</option>)}
            </select>
            <select
              value={s.tipo_tiro}
              onChange={e => actualizarSerie(i, 'tipo_tiro', e.target.value)}
              className="w-full bg-gray-800 text-white rounded-xl px-3 py-2 text-sm outline-none"
            >
              {TIPOS_TIRO.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <div className="flex items-center gap-3">
              <span className="text-gray-400 text-sm">Intentos:</span>
              <div className="flex items-center gap-2">
                <button onClick={() => actualizarSerie(i, 'cantidad_intentos', Math.max(1, s.cantidad_intentos - 1))}
                  className="bg-gray-800 text-white w-8 h-8 rounded-lg text-lg font-bold flex items-center justify-center">−</button>
                <span className="text-white font-bold w-8 text-center">{s.cantidad_intentos}</span>
                <button onClick={() => actualizarSerie(i, 'cantidad_intentos', s.cantidad_intentos + 1)}
                  className="bg-gray-800 text-white w-8 h-8 rounded-lg text-lg font-bold flex items-center justify-center">+</button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-4 bg-gray-950">
        <div className="max-w-lg mx-auto">
          <button
            onClick={guardarRutina}
            disabled={loading || !nombre}
            className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50"
          >
            {loading ? 'Guardando...' : 'Guardar Rutina'}
          </button>
        </div>
      </div>
    </div>
  )
}
