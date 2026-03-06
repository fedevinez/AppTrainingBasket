import { useState, useEffect } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ChevronUp, Flame, Trophy, Target, Zap } from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts'
import { supabase } from '../lib/supabase'
import { type SerieEjecutada } from '../types'
import CourtHeatmap from '../components/CourtHeatmap'

type Filtro = 'hoy' | '7d' | '30d' | '90d'
type Tab = 'resumen' | 'tendencias' | 'historial' | 'records'

// ── Fortnite rarity system ──────────────────────────────────────────────────
const RARITIES = [
  { label: 'Mítico',      min: 80, color: '#fbbf24', bg: 'bg-yellow-500/20',  border: 'border-yellow-500',  text: 'text-yellow-400'  },
  { label: 'Legendario',  min: 70, color: '#f97316', bg: 'bg-orange-500/20',  border: 'border-orange-500',  text: 'text-orange-400'  },
  { label: 'Épico',       min: 60, color: '#a855f7', bg: 'bg-purple-500/20',  border: 'border-purple-500',  text: 'text-purple-400'  },
  { label: 'Raro',        min: 50, color: '#3b82f6', bg: 'bg-blue-500/20',    border: 'border-blue-500',    text: 'text-blue-400'    },
  { label: 'Infrecuente', min: 35, color: '#22c55e', bg: 'bg-green-500/20',   border: 'border-green-500',   text: 'text-green-400'   },
  { label: 'Común',       min: 0,  color: '#9ca3af', bg: 'bg-gray-500/20',    border: 'border-gray-500',    text: 'text-gray-400'    },
]

function getRarity(pct: number) {
  return RARITIES.find(r => pct >= r.min) ?? RARITIES[RARITIES.length - 1]
}

function barColor(pct: number) {
  return getRarity(pct).color
}

// ── Helpers ─────────────────────────────────────────────────────────────────
function getDesde(filtro: Filtro): string {
  if (filtro === 'hoy') {
    const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString()
  }
  const days = filtro === '7d' ? 7 : filtro === '30d' ? 30 : 90
  return new Date(Date.now() - days * 86400000).toISOString()
}

interface SesionRaw {
  id: string
  fecha: string
  rutinas: { nombre: string } | null
  series_ejecutadas: SerieEjecutada[]
}

function calcularStreak(allSesiones: SesionRaw[]): number {
  if (!allSesiones.length) return 0
  const days = [...new Set(allSesiones.map(s =>
    new Date(s.fecha).toLocaleDateString('es-AR')
  ))].sort((a, b) => new Date(b).getTime() - new Date(a).getTime())

  const today = new Date().toLocaleDateString('es-AR')
  if (days[0] !== today) return 0

  let streak = 1
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(days[i - 1])
    const curr = new Date(days[i])
    const diff = (prev.getTime() - curr.getTime()) / 86400000
    if (Math.round(diff) === 1) streak++
    else break
  }
  return streak
}

function calcularLongestStreak(allSesiones: SesionRaw[]): number {
  if (!allSesiones.length) return 0
  const days = [...new Set(allSesiones.map(s =>
    new Date(s.fecha).toLocaleDateString('es-AR')
  ))].sort((a, b) => new Date(a).getTime() - new Date(b).getTime())

  let best = 1, curr = 1
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(days[i - 1])
    const cur  = new Date(days[i])
    const diff = (cur.getTime() - prev.getTime()) / 86400000
    if (Math.round(diff) === 1) { curr++; if (curr > best) best = curr }
    else curr = 1
  }
  return best
}

// ── Tooltips ─────────────────────────────────────────────────────────────────
const BarTooltip = ({ active, payload, label }: {
  active?: boolean
  payload?: { value: number; payload: { tiros?: number; sesiones?: number } }[]
  label?: string
}) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-gray-800 rounded-xl p-3 text-sm shadow-xl border border-gray-700">
      <p className="text-gray-300 font-semibold mb-1">{label}</p>
      <p className="font-bold text-lg" style={{ color: barColor(payload[0].value) }}>
        {payload[0].value}%
      </p>
      {payload[0].payload.tiros !== undefined && (
        <p className="text-gray-400 text-xs mt-0.5">
          {payload[0].payload.tiros} tiros · {payload[0].payload.sesiones} sesión{payload[0].payload.sesiones !== 1 ? 'es' : ''}
        </p>
      )}
    </div>
  )
}

const RadarTooltip = ({ active, payload }: {
  active?: boolean
  payload?: { payload: { tipo: string; pct: number; intentos: number; encestadas: number } }[]
}) => {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-gray-800 rounded-xl p-3 text-sm shadow-xl border border-gray-700">
      <p className="text-gray-300 font-semibold mb-1">{d.tipo}</p>
      <p className="font-bold text-lg" style={{ color: barColor(d.pct) }}>{d.pct}%</p>
      <p className="text-gray-400 text-xs">{d.encestadas}/{d.intentos} tiros</p>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
interface StatsProps { jugadorId?: string }

export default function Stats({ jugadorId }: StatsProps) {
  const [filtro, setFiltro]         = useState<Filtro>('7d')
  const [tab, setTab]               = useState<Tab>('resumen')
  const [sesiones, setSesiones]     = useState<SesionRaw[]>([])
  const [allSesiones, setAllSesiones] = useState<SesionRaw[]>([])
  const [nombreJugador, setNombreJugador] = useState('')
  const [expandido, setExpandido]   = useState<string | null>(null)
  const navigate = useNavigate()
  const { id } = useParams()
  const uid = jugadorId || id

  useEffect(() => { cargar() }, [filtro, uid])

  async function cargar() {
    let userId = uid
    if (!userId) {
      const { data: { user } } = await supabase.auth.getUser()
      userId = user?.id
    } else {
      const { data } = await supabase.from('profiles').select('nombre').eq('id', userId).single()
      if (data) setNombreJugador(data.nombre)
    }
    if (!userId) return

    const [{ data: filtered }, { data: all }] = await Promise.all([
      supabase.from('sesiones')
        .select('id, fecha, rutinas(nombre), series_ejecutadas(*)')
        .eq('usuario_id', userId)
        .gte('fecha', getDesde(filtro))
        .order('fecha', { ascending: false }),
      supabase.from('sesiones')
        .select('id, fecha, series_ejecutadas(*)')
        .eq('usuario_id', userId)
        .order('fecha', { ascending: true }),
    ])

    setSesiones((filtered as SesionRaw[]) || [])
    setAllSesiones((all as SesionRaw[]) || [])
  }

  // ── Derived data ────────────────────────────────────────────────────────────
  const todasSeries = sesiones.flatMap(s => s.series_ejecutadas)
  const totalI = todasSeries.reduce((a, s) => a + s.intentos, 0)
  const totalE = todasSeries.reduce((a, s) => a + s.encestadas, 0)
  const globalPct = totalI > 0 ? Math.round((totalE / totalI) * 100) : 0
  const rarity = getRarity(globalPct)
  const streak = calcularStreak(allSesiones)

  const diasActivos = new Set(sesiones.map(s =>
    new Date(s.fecha).toLocaleDateString('es-AR')
  )).size

  // Zona data for heatmap
  const zonaMapa: Record<string, { intentos: number; encestadas: number }> = {}
  for (const s of todasSeries) {
    if (!zonaMapa[s.zona]) zonaMapa[s.zona] = { intentos: 0, encestadas: 0 }
    zonaMapa[s.zona].intentos += s.intentos
    zonaMapa[s.zona].encestadas += s.encestadas
  }
  const zonaData = Object.entries(zonaMapa).map(([zona, v]) => ({ zona, ...v }))

  // Por tipo de tiro (radar)
  const tipoMapa: Record<string, { i: number; e: number }> = {}
  for (const s of todasSeries) {
    if (!tipoMapa[s.tipo_tiro]) tipoMapa[s.tipo_tiro] = { i: 0, e: 0 }
    tipoMapa[s.tipo_tiro].i += s.intentos
    tipoMapa[s.tipo_tiro].e += s.encestadas
  }
  const porTipo = Object.entries(tipoMapa).map(([tipo, v]) => ({
    tipo, pct: v.i > 0 ? Math.round((v.e / v.i) * 100) : 0,
    intentos: v.i, encestadas: v.e, fullMark: 100,
  }))

  // Por día
  const diaMapa: Record<string, { i: number; e: number; count: number }> = {}
  for (const s of [...sesiones].reverse()) {
    const dia = new Date(s.fecha).toLocaleDateString('es-AR', { weekday: 'short', day: '2-digit', month: '2-digit' })
    if (!diaMapa[dia]) diaMapa[dia] = { i: 0, e: 0, count: 0 }
    for (const se of s.series_ejecutadas) {
      diaMapa[dia].i += se.intentos; diaMapa[dia].e += se.encestadas
    }
    diaMapa[dia].count++
  }
  const porDia = Object.entries(diaMapa).map(([dia, v]) => ({
    dia, pct: v.i > 0 ? Math.round((v.e / v.i) * 100) : 0,
    tiros: v.i, sesiones: v.count,
  }))

  // Top/bottom zonas (min 10 intentos)
  const zonasValidas = zonaData.filter(z => z.intentos >= 10)
    .map(z => ({ ...z, pct: Math.round((z.encestadas / z.intentos) * 100) }))
    .sort((a, b) => b.pct - a.pct)
  const top3 = zonasValidas.slice(0, 3)
  const bot3 = [...zonasValidas].sort((a, b) => a.pct - b.pct).slice(0, 3)

  // Historial agrupado por día
  const historialDias: { dia: string; sesiones: SesionRaw[] }[] = []
  const diaSet: Record<string, SesionRaw[]> = {}
  for (const s of sesiones) {
    const dia = new Date(s.fecha).toLocaleDateString('es-AR', { weekday: 'long', day: '2-digit', month: '2-digit' })
    if (!diaSet[dia]) { diaSet[dia] = []; historialDias.push({ dia, sesiones: diaSet[dia] }) }
    diaSet[dia].push(s)
  }

  // Records (all time)
  const allSeries = allSesiones.flatMap(s => s.series_ejecutadas)
  const allDiaMapa: Record<string, { i: number; e: number }> = {}
  for (const s of allSesiones) {
    const dia = new Date(s.fecha).toLocaleDateString('es-AR')
    if (!allDiaMapa[dia]) allDiaMapa[dia] = { i: 0, e: 0 }
    for (const se of s.series_ejecutadas) {
      allDiaMapa[dia].i += se.intentos; allDiaMapa[dia].e += se.encestadas
    }
  }
  const mejorSesion = allSesiones.reduce<{ pct: number; fecha: string; tiros: number } | null>((best, s) => {
    const i = s.series_ejecutadas.reduce((a, se) => a + se.intentos, 0)
    const e = s.series_ejecutadas.reduce((a, se) => a + se.encestadas, 0)
    const pct = i > 0 ? Math.round((e / i) * 100) : 0
    if (!best || pct > best.pct) return { pct, fecha: new Date(s.fecha).toLocaleDateString('es-AR'), tiros: i }
    return best
  }, null)
  const masThirosDia = Object.entries(allDiaMapa).reduce<{ dia: string; tiros: number } | null>((best, [dia, v]) => {
    if (!best || v.i > best.tiros) return { dia, tiros: v.i }
    return best
  }, null)
  const allZonaMapa: Record<string, { i: number; e: number }> = {}
  for (const s of allSeries) {
    if (!allZonaMapa[s.zona]) allZonaMapa[s.zona] = { i: 0, e: 0 }
    allZonaMapa[s.zona].i += s.intentos; allZonaMapa[s.zona].e += s.encestadas
  }
  const mejorZona = Object.entries(allZonaMapa)
    .filter(([, v]) => v.i >= 20)
    .map(([zona, v]) => ({ zona, pct: Math.round((v.e / v.i) * 100), tiros: v.i }))
    .sort((a, b) => b.pct - a.pct)[0] ?? null

  const allTipoMapa: Record<string, { i: number; e: number }> = {}
  for (const s of allSeries) {
    if (!allTipoMapa[s.tipo_tiro]) allTipoMapa[s.tipo_tiro] = { i: 0, e: 0 }
    allTipoMapa[s.tipo_tiro].i += s.intentos; allTipoMapa[s.tipo_tiro].e += s.encestadas
  }
  const mejorTipo = Object.entries(allTipoMapa)
    .filter(([, v]) => v.i >= 10)
    .map(([tipo, v]) => ({ tipo, pct: Math.round((v.e / v.i) * 100) }))
    .sort((a, b) => b.pct - a.pct)[0] ?? null

  const longestStreak = calcularLongestStreak(allSesiones)

  const FILTROS: { key: Filtro; label: string }[] = [
    { key: 'hoy', label: 'Hoy' }, { key: '7d', label: '7d' },
    { key: '30d', label: '30d' }, { key: '90d', label: '3m' },
  ]

  const TABS: { key: Tab; label: string }[] = [
    { key: 'resumen',    label: 'Resumen' },
    { key: 'tendencias', label: 'Tendencias' },
    { key: 'historial',  label: 'Historial' },
    { key: 'records',    label: 'Records' },
  ]

  return (
    <div className="min-h-screen bg-gray-950 pb-8">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-gray-950/95 backdrop-blur border-b border-gray-800 px-4 pt-4 pb-0">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={() => navigate(-1)} className="text-gray-400 hover:text-white">
            <ArrowLeft size={22} />
          </button>
          <h1 className="text-lg font-bold text-white">
            {nombreJugador ? `${nombreJugador}` : 'Mis Estadísticas'}
          </h1>
          <div className="ml-auto flex gap-1.5">
            {FILTROS.map(f => (
              <button key={f.key} onClick={() => setFiltro(f.key)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                  filtro === f.key ? 'bg-orange-500 text-white' : 'bg-gray-800 text-gray-400'
                }`}>
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex">
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`flex-1 py-2.5 text-xs font-semibold border-b-2 transition-all ${
                tab === t.key
                  ? 'border-orange-500 text-orange-400'
                  : 'border-transparent text-gray-500'
              }`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-4 max-w-lg mx-auto">
        {/* ══ TAB: RESUMEN ══════════════════════════════════════════════════ */}
        {tab === 'resumen' && (
          <div className="space-y-4">
            {/* Hero card */}
            <div className={`rounded-3xl border-2 ${rarity.border} ${rarity.bg} p-5 text-center relative overflow-hidden`}>
              <div className="absolute inset-0 opacity-5"
                style={{ background: `radial-gradient(circle at 50% 50%, ${rarity.color}, transparent 70%)` }} />
              <p className="text-gray-400 text-xs font-semibold uppercase tracking-widest mb-1">Nivel de tirador</p>
              <p className="text-7xl font-black text-white mb-1">{globalPct > 0 ? `${globalPct}%` : '—'}</p>
              <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border ${rarity.border} ${rarity.bg}`}>
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: rarity.color }} />
                <span className={`text-sm font-bold ${rarity.text}`}>{globalPct > 0 ? rarity.label : 'Sin datos'}</span>
              </div>
            </div>

            {/* Quick stats */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { icon: <Target size={16} />, value: totalI, label: 'Tiros' },
                { icon: <Zap size={16} />, value: totalE, label: 'Entran' },
                { icon: <Trophy size={16} />, value: sesiones.length, label: 'Sesiones' },
                { icon: <Flame size={16} />, value: streak, label: streak === 1 ? 'Día 🔥' : 'Días 🔥' },
              ].map(({ icon, value, label }) => (
                <div key={label} className="bg-gray-900 rounded-2xl p-3 text-center">
                  <div className="text-orange-400 flex justify-center mb-1">{icon}</div>
                  <p className="text-white font-bold text-lg leading-none">{value}</p>
                  <p className="text-gray-500 text-xs mt-0.5">{label}</p>
                </div>
              ))}
            </div>

            {/* Racha */}
            {streak > 0 && (
              <div className="bg-orange-500/10 border border-orange-500/30 rounded-2xl p-4 flex items-center gap-3">
                <span className="text-2xl">🔥</span>
                <div>
                  <p className="text-orange-400 font-bold">
                    {streak === 1 ? '¡Entrenaste hoy!' : `¡${streak} días seguidos entrenando!`}
                  </p>
                  <p className="text-gray-400 text-xs">Seguí así, la constancia hace al campeón</p>
                </div>
              </div>
            )}

            {/* Heatmap */}
            {todasSeries.length > 0 ? (
              <div className="bg-gray-900 rounded-2xl p-4">
                <h3 className="text-white font-semibold mb-1">Mapa de calor</h3>
                <p className="text-gray-500 text-xs mb-3">Efectividad por zona en la cancha</p>
                <CourtHeatmap data={zonaData} />
              </div>
            ) : (
              <div className="text-center text-gray-500 mt-12 py-8">
                <p className="text-lg">Sin sesiones en este período</p>
              </div>
            )}
          </div>
        )}

        {/* ══ TAB: TENDENCIAS ═══════════════════════════════════════════════ */}
        {tab === 'tendencias' && (
          <div className="space-y-4">
            {porDia.length === 0 ? (
              <p className="text-gray-500 text-center mt-12">Sin datos en este período</p>
            ) : (
              <>
                {/* Barras por día */}
                <div className="bg-gray-900 rounded-2xl p-4">
                  <h3 className="text-white font-semibold mb-1">Efectividad por día</h3>
                  <p className="text-gray-500 text-xs mb-4">Tu mejor y peor jornada de un vistazo</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={porDia} barSize={porDia.length > 7 ? 18 : 28}>
                      <XAxis dataKey="dia" tick={{ fill: '#9ca3af', fontSize: 9 }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fill: '#9ca3af', fontSize: 10 }} unit="%" axisLine={false} tickLine={false} width={30} />
                      <Tooltip content={<BarTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                      <Bar dataKey="pct" radius={[8, 8, 0, 0]}>
                        {porDia.map((e, i) => <Cell key={i} fill={barColor(e.pct)} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Radar tipos de tiro */}
                {porTipo.length >= 2 && (
                  <div className="bg-gray-900 rounded-2xl p-4">
                    <h3 className="text-white font-semibold mb-1">Radar de tipos de tiro</h3>
                    <p className="text-gray-500 text-xs mb-2">Cuanto más rellena la figura, más completo sos</p>
                    <ResponsiveContainer width="100%" height={250}>
                      <RadarChart data={porTipo} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                        <PolarGrid stroke="#374151" />
                        <PolarAngleAxis dataKey="tipo" tick={{ fill: '#d1d5db', fontSize: 10, fontWeight: 600 }} />
                        <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fill: '#6b7280', fontSize: 9 }} tickCount={4} axisLine={false} />
                        <Radar name="Efectividad" dataKey="pct" stroke="#f97316" fill="#f97316" fillOpacity={0.3} strokeWidth={2.5} dot={{ fill: '#f97316', r: 4, strokeWidth: 0 }} />
                        <Tooltip content={<RadarTooltip />} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Top / Bottom zonas */}
                {top3.length > 0 && (
                  <div className="grid grid-cols-1 gap-3">
                    <div className="bg-gray-900 rounded-2xl p-4">
                      <h3 className="text-white font-semibold mb-3">Tus mejores zonas</h3>
                      <div className="space-y-2.5">
                        {top3.map((z, i) => {
                          const r = getRarity(z.pct)
                          return (
                            <div key={z.zona}>
                              <div className="flex justify-between items-center mb-1">
                                <span className="text-gray-300 text-sm">{['🥇','🥈','🥉'][i]} {z.zona.replace('Media distancia - ', 'MD ').replace('Triple - ', '3PT ')}</span>
                                <span className={`text-sm font-bold ${r.text}`}>{z.pct}%</span>
                              </div>
                              <div className="w-full bg-gray-800 rounded-full h-2">
                                <div className="h-2 rounded-full transition-all" style={{ width: `${z.pct}%`, backgroundColor: r.color }} />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {bot3.length > 0 && bot3[0].zona !== top3[0]?.zona && (
                      <div className="bg-gray-900 rounded-2xl p-4">
                        <h3 className="text-white font-semibold mb-3">Zonas a mejorar</h3>
                        <div className="space-y-2.5">
                          {bot3.map((z) => {
                            const r = getRarity(z.pct)
                            return (
                              <div key={z.zona}>
                                <div className="flex justify-between items-center mb-1">
                                  <span className="text-gray-300 text-sm">{z.zona.replace('Media distancia - ', 'MD ').replace('Triple - ', '3PT ')}</span>
                                  <span className={`text-sm font-bold ${r.text}`}>{z.pct}%</span>
                                </div>
                                <div className="w-full bg-gray-800 rounded-full h-2">
                                  <div className="h-2 rounded-full transition-all" style={{ width: `${z.pct}%`, backgroundColor: r.color }} />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ══ TAB: HISTORIAL ═══════════════════════════════════════════════ */}
        {tab === 'historial' && (
          <div className="space-y-4">
            {historialDias.length === 0 ? (
              <p className="text-gray-500 text-center mt-12">Sin sesiones en este período</p>
            ) : historialDias.map(({ dia, sesiones: sesDia }) => (
              <div key={dia}>
                <p className="text-gray-500 text-xs font-semibold uppercase tracking-wide mb-2">{dia}</p>
                <div className="space-y-2">
                  {sesDia.map(s => {
                    const i = s.series_ejecutadas.reduce((a, se) => a + se.intentos, 0)
                    const e = s.series_ejecutadas.reduce((a, se) => a + se.encestadas, 0)
                    const pct = i > 0 ? Math.round((e / i) * 100) : 0
                    const r = getRarity(pct)
                    const open = expandido === s.id

                    return (
                      <div key={s.id} className={`bg-gray-900 rounded-2xl overflow-hidden border ${open ? 'border-gray-700' : 'border-transparent'}`}>
                        <button
                          className="w-full p-4 flex items-center gap-3"
                          onClick={() => setExpandido(open ? null : s.id)}
                        >
                          <div className={`w-2 h-10 rounded-full`} style={{ backgroundColor: r.color }} />
                          <div className="flex-1 text-left">
                            <p className="text-white font-medium text-sm">{s.rutinas?.nombre ?? 'Sesión libre'}</p>
                            <p className="text-gray-400 text-xs mt-0.5">{i} tiros · {s.series_ejecutadas.length} series</p>
                          </div>
                          <div className="text-right">
                            <p className={`text-xl font-black ${r.text}`}>{pct}%</p>
                            <p className={`text-xs ${r.text} opacity-75`}>{r.label}</p>
                          </div>
                          {open ? <ChevronUp size={16} className="text-gray-500 ml-1" /> : <ChevronDown size={16} className="text-gray-500 ml-1" />}
                        </button>

                        {open && (
                          <div className="px-4 pb-4 space-y-2 border-t border-gray-800 pt-3">
                            {s.series_ejecutadas.map((se, idx) => {
                              const pctSe = se.intentos > 0 ? Math.round((se.encestadas / se.intentos) * 100) : 0
                              const rSe = getRarity(pctSe)
                              return (
                                <div key={idx} className="flex items-center justify-between text-sm">
                                  <div className="flex-1">
                                    <p className="text-gray-300 text-xs font-medium">{se.zona.replace('Media distancia - ', 'MD ').replace('Triple - ', '3PT ')}</p>
                                    <p className="text-gray-500 text-xs">{se.tipo_tiro}</p>
                                  </div>
                                  <div className="text-right">
                                    <span className={`font-bold text-sm ${rSe.text}`}>{pctSe}%</span>
                                    <p className="text-gray-500 text-xs">{se.encestadas}/{se.intentos}</p>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ══ TAB: RECORDS ═════════════════════════════════════════════════ */}
        {tab === 'records' && (
          <div className="space-y-3">
            <p className="text-gray-500 text-xs uppercase tracking-wide font-semibold">Records personales — todos los tiempos</p>

            {[
              {
                emoji: '🏆', label: 'Mejor sesión',
                value: mejorSesion ? `${mejorSesion.pct}%` : '—',
                sub: mejorSesion ? `${mejorSesion.tiros} tiros · ${mejorSesion.fecha}` : 'Sin datos',
                rarity: mejorSesion ? getRarity(mejorSesion.pct) : null,
              },
              {
                emoji: '🏀', label: 'Más tiros en un día',
                value: masThirosDia ? `${masThirosDia.tiros}` : '—',
                sub: masThirosDia ? masThirosDia.dia : 'Sin datos',
                rarity: null,
              },
              {
                emoji: '📍', label: 'Mejor zona',
                value: mejorZona ? `${mejorZona.pct}%` : '—',
                sub: mejorZona ? `${mejorZona.zona.replace('Media distancia - ', 'MD ').replace('Triple - ', '3PT ')} · ${mejorZona.tiros} tiros` : 'Mín. 20 tiros',
                rarity: mejorZona ? getRarity(mejorZona.pct) : null,
              },
              {
                emoji: '🎯', label: 'Mejor tipo de tiro',
                value: mejorTipo ? `${mejorTipo.pct}%` : '—',
                sub: mejorTipo ? mejorTipo.tipo : 'Mín. 10 tiros',
                rarity: mejorTipo ? getRarity(mejorTipo.pct) : null,
              },
              {
                emoji: '🔥', label: 'Racha más larga',
                value: longestStreak > 0 ? `${longestStreak} días` : '—',
                sub: longestStreak > 0 ? 'días consecutivos entrenando' : 'Entrenar un día seguido para empezar',
                rarity: null,
              },
            ].map(({ emoji, label, value, sub, rarity: r }) => (
              <div key={label} className={`bg-gray-900 rounded-2xl p-4 flex items-center gap-4 border ${r ? r.border : 'border-gray-800'}`}>
                <span className="text-3xl">{emoji}</span>
                <div className="flex-1">
                  <p className="text-gray-400 text-xs">{label}</p>
                  <p className={`text-2xl font-black ${r ? r.text : 'text-white'}`}>{value}</p>
                  <p className="text-gray-500 text-xs mt-0.5">{sub}</p>
                </div>
                {r && (
                  <div className={`px-2.5 py-1 rounded-lg border ${r.border} ${r.bg}`}>
                    <p className={`text-xs font-bold ${r.text}`}>{r.label}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
