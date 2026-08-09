'use client'

import Image from 'next/image'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, ChevronDown, Clock3, Crosshair, Download, Pause, Play, RotateCcw, ShieldAlert, Wind, Satellite, Navigation, Radio, Zap, BrainCircuit } from 'lucide-react'
import { GlassCard, SectionLabel, Shell, StatusPill } from '@/components/site-shell'
import { SdiHistoryChart } from '@/components/telemetry-chart'
import { getDashboardSummary, getEvent } from '@/lib/api'

// ─── Helpers ────────────────────────────────────────────────────────────────

function fmtTimestamp(raw: string | undefined): string {
  if (!raw) return 'N/A'
  try {
    const d = new Date(raw)
    if (isNaN(d.getTime())) return raw
    return d.toISOString().replace('T', ' ').substring(0, 16) + ' UTC'
  } catch {
    return raw
  }
}

function fmtShortTime(raw: string | undefined): string {
  if (!raw) return 'N/A'
  try {
    const d = new Date(raw)
    if (isNaN(d.getTime())) return raw
    const hh = String(d.getUTCHours()).padStart(2, '0')
    const mm = String(d.getUTCMinutes()).padStart(2, '0')
    return `${hh}:${mm} UTC`
  } catch {
    return raw
  }
}

/** Backend returns component_contributions as array OR object — normalise to object */
function normaliseContributions(raw: any): Record<string, number> | null {
  if (!raw) return null
  if (Array.isArray(raw)) {
    const obj: Record<string, number> = {}
    raw.forEach((item: any) => {
      if (item && item.component && item.contribution !== undefined) {
        obj[item.component] = Math.round(item.contribution)
      }
    })
    return Object.keys(obj).length ? obj : null
  }
  if (typeof raw === 'object') return raw
  return null
}

// ─── Default history (shown before backend responds) ────────────────────────
const defaultHistory = [
  { timestamp: '13:00 UTC', sdi_score: 34.2, alert_level: 'NORMAL' },
  { timestamp: '13:30 UTC', sdi_score: 35.8, alert_level: 'NORMAL' },
  { timestamp: '14:00 UTC', sdi_score: 38.1, alert_level: 'NORMAL' },
  { timestamp: '14:30 UTC', sdi_score: 41.2, alert_level: 'NORMAL' },
  { timestamp: '15:00 UTC', sdi_score: 42.0, alert_level: 'NORMAL' },
  { timestamp: '15:30 UTC', sdi_score: 45.6, alert_level: 'NORMAL' },
  { timestamp: '16:00 UTC', sdi_score: 48.0, alert_level: 'NORMAL' },
  { timestamp: '16:30 UTC', sdi_score: 51.5, alert_level: 'WATCH' },
  { timestamp: '17:00 UTC', sdi_score: 55.4, alert_level: 'WATCH' },
  { timestamp: '17:30 UTC', sdi_score: 58.1, alert_level: 'WATCH' },
  { timestamp: '18:00 UTC', sdi_score: 62.3, alert_level: 'WARNING' },
  { timestamp: '18:30 UTC', sdi_score: 65.8, alert_level: 'WARNING' },
  { timestamp: '19:00 UTC', sdi_score: 68.2, alert_level: 'WARNING' },
  { timestamp: '19:22 UTC', sdi_score: 72.4, alert_level: 'WARNING' }
]

export default function MissionControl() {
  const [currentTime, setCurrentTime] = useState('')

  // Central API state
  const [backendStatus, setBackendStatus] = useState<'ONLINE' | 'OFFLINE'>('OFFLINE')
  const [dataMode, setDataMode] = useState<'LIVE MODE' | 'DEMO MODE'>('DEMO MODE')
  const [historyError, setHistoryError] = useState(false)

  // SDI state
  const [sdiScore, setSdiScore] = useState(72.4)
  const [alertLevel, setAlertLevel] = useState('WARNING')
  const [alertColor, setAlertColor] = useState('rgb(245, 158, 11)')
  const [confidence, setConfidence] = useState(0.85)
  const [lastUpdated, setLastUpdated] = useState('19:22 UTC')

  // History
  const [historyData, setHistoryData] = useState<any[]>(defaultHistory)

  // Episode metadata
  const [episodeData, setEpisodeData] = useState<any>({
    event_id: 'N/A',
    start_time: null,
    end_time: null,
    event_summary: { duration_minutes: null },
    components: { ml_anomaly: { anomaly_points: null } }
  })

  // Components
  const [components, setComponents] = useState<any>({
    proton_flux: { value: 450.2, z_score: 2.1, status: 'ELEVATED' },
    alpha_proton_ratio: { value: 0.045, z_score: 1.8, status: 'NORMAL' },
    magnetic_field_bz: { value: -12.3, z_score: 2.7, status: 'ELEVATED' }
  })

  // Why / explainability
  const [whyData, setWhyData] = useState<any>({
    explanation: 'Southward Bz at -12.3 nT indicates strong solar wind–magnetosphere coupling',
    top_driver: 'magnetic_field_bz',
    component_contributions: {
      magnetic_field_bz: 52,
      proton_flux: 31,
      alpha_proton_ratio: 17
    }
  })

  // Infrastructure risks
  const [risks, setRisks] = useState<any>(null)

  // SWIS derived values
  const [swisWindSpeed, setSwisWindSpeed] = useState('428 km/s')
  const [swisProtonFlux, setSwisProtonFlux] = useState('45')
  const [swisNumberDensity, setSwisNumberDensity] = useState('6.2 cm⁻³')
  const [swisTemperature, setSwisTemperature] = useState('1.16 × 10⁵ K')
  const [isSwisLive, setIsSwisLive] = useState(false)

  // Drivers list
  const [drivers, setDrivers] = useState<string[]>([])
  const [dataSources, setDataSources] = useState<string[]>([])

  // AI intelligence briefing
  const [intelligenceBriefing, setIntelligenceBriefing] = useState<string | null>(null)
  const [intelligenceModel, setIntelligenceModel] = useState<string | null>(null)

  // SDI change from previous
  const [sdiChange, setSdiChange] = useState<number | null>(null)

  // Replay state
  const [isReplaying, setIsReplaying] = useState(false)
  const [replayIndex, setReplayIndex] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState(2)
  const [replayComplete, setReplayComplete] = useState(false)
  const [peakSdi, setPeakSdi] = useState(0)
  const [showCriticalBanner, setShowCriticalBanner] = useState(false)

  // Drawer
  const [selectedEpisode, setSelectedEpisode] = useState<any | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const radius = 95
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (sdiScore / 100) * circumference

  useEffect(() => {
    const update = () => {
      const now = new Date()
      setCurrentTime(now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC')
    }
    update()
    const t = setInterval(update, 1000)
    return () => clearInterval(t)
  }, [])

  // Poll status + history every 5 s
  useEffect(() => {
    async function checkBackend() {
      if (isReplaying) return
      try {
        const summary = await getDashboardSummary()
        const health = summary.health
        if (!health || health.status !== 'ok') throw new Error('unhealthy')

        setBackendStatus('ONLINE')
        setDataMode('LIVE MODE')

        const data = summary.status
        if (data) {
          if (data.sdi_score !== undefined) setSdiScore(data.sdi_score)
          if (data.alert_level !== undefined) setAlertLevel(data.alert_level)
          if (data.alert_color !== undefined) {
            // Backend returns hex, convert to rgb string for consistency
            setAlertColor(data.alert_color)
          }
          if (data.confidence !== undefined) setConfidence(data.confidence)

          // Use timestamp as last updated
          if (data.timestamp) setLastUpdated(fmtTimestamp(data.timestamp))

          if (data.components !== undefined) setComponents(data.components)

          // Normalise why object
          if (data.why !== undefined) {
            const w = data.why
            const normContribs = normaliseContributions(w.component_contributions)
            setWhyData({
              explanation: w.explanation || '',
              top_driver: w.top_driver || null,
              component_contributions: normContribs,
              recommended_actions: w.recommended_actions || []
            })
          }

          // Full event metadata (the status doc IS the event record)
          setEpisodeData(data)

          if (data.infrastructure_risks !== undefined) setRisks(data.infrastructure_risks)

          // Drivers & sources from backend
          if (Array.isArray(data.drivers)) setDrivers(data.drivers)
          if (Array.isArray(data.data_sources)) setDataSources(data.data_sources)

          // SWIS from nested components.solar_wind.*
          const sw = data.components?.solar_wind
          let hasLiveSwis = false
          if (sw?.speed?.value != null) {
            setSwisWindSpeed(`${sw.speed.value.toFixed(0)} km/s`)
            hasLiveSwis = true
          }
          if (sw?.density?.value != null) {
            setSwisNumberDensity(`${sw.density.value.toFixed(1)} cm⁻³`)
            hasLiveSwis = true
          }
          if (sw?.thermal_speed?.value != null) {
            setSwisTemperature(`${sw.thermal_speed.value.toFixed(0)} km/s`)
            hasLiveSwis = true
          }
          const pf = data.components?.proton_flux?.value
          if (pf != null) {
            setSwisProtonFlux(String(pf))
            hasLiveSwis = true
          }
          setIsSwisLive(hasLiveSwis)
        }

        // History from summary
        try {
          const hRaw: any[] = summary.history || []
          if (Array.isArray(hRaw) && hRaw.length > 0) {
            // Compute sdi change: latest vs second-latest
            if (hRaw.length >= 2) {
              const delta = +(hRaw[0].sdi_score - hRaw[1].sdi_score).toFixed(2)
              setSdiChange(delta)
            }
            // Format timestamps for chart display
            const formatted = hRaw.map(h => ({
              ...h,
              timestamp: fmtShortTime(h.timestamp)
            })).reverse()
            setHistoryData(formatted)
            setHistoryError(false)
          }
        } catch {
          setHistoryError(true)
        }

        // AI intelligence briefing from summary
        try {
          const intel = summary.intelligence
          if (intel?.briefing) {
            setIntelligenceBriefing(intel.briefing)
            setIntelligenceModel(intel.model || null)
          }
        } catch {
          // non-fatal
        }

      } catch {
        setBackendStatus('OFFLINE')
        setDataMode('DEMO MODE')
      }
    }

    checkBackend()
    const t = setInterval(checkBackend, 10000)
    return () => clearInterval(t)
  }, [isReplaying])

  // Map alert levels to colours when no backend override
  useEffect(() => {
    // Only override if alertColor is still the initial default or a plain level name
    if (!alertColor || alertColor.startsWith('rgb')) return
    if (alertLevel === 'NORMAL') setAlertColor('rgb(255, 255, 255)')
    else if (alertLevel === 'WATCH') setAlertColor('rgb(245, 158, 11)')
    else if (alertLevel === 'WARNING') setAlertColor('rgb(245, 158, 11)')
    else if (alertLevel === 'CRITICAL') setAlertColor('rgb(244, 63, 94)')
    else setAlertColor('rgb(156, 163, 175)')
  }, [alertLevel])

  // Convert hex alert colour from backend to rgb for CSS
  const resolvedAlertColor = alertColor.startsWith('#')
    ? alertColor  // browsers handle hex fine
    : alertColor

  // Playback tick
  useEffect(() => {
    let interval: any = null
    if (isReplaying && !replayComplete) {
      const delay = 2000 / playbackSpeed
      interval = setInterval(() => {
        setReplayIndex(prev => {
          const next = prev + 1
          if (next >= historyData.length) {
            clearInterval(interval)
            setIsReplaying(false)
            setReplayComplete(true)
            setPeakSdi(Math.max(...historyData.map(h => h.sdi_score || 0)))
            return prev
          }
          return next
        })
      }, delay)
    }
    return () => { if (interval) clearInterval(interval) }
  }, [isReplaying, playbackSpeed, replayComplete, historyData])

  // Update panels during replay
  useEffect(() => {
    if (isReplaying && historyData[replayIndex]) {
      const event = getEnrichedEvent(historyData[replayIndex])
      setSdiScore(event.sdi_score)
      setAlertLevel(event.alert_level)
      setLastUpdated(event.timestamp)
      if (event.components) setComponents(event.components)
      if (event.why) setWhyData(event.why)
      if (event.infrastructure_risks) setRisks(event.infrastructure_risks)
      setShowCriticalBanner(event.alert_level === 'CRITICAL')
    }
  }, [replayIndex, isReplaying, historyData])

  const getEnrichedEvent = (rawEvent: any) => {
    if (rawEvent.components && rawEvent.why && rawEvent.infrastructure_risks) return rawEvent
    const score = rawEvent.sdi_score || 0
    const level = rawEvent.alert_level || 'NORMAL'
    const timestamp = rawEvent.timestamp || '00:00 UTC'
    let compStatus = 'NORMAL'
    let protonVal = 120.0, protonZ = 0.5, alphaVal = 0.020, alphaZ = 0.4, bzVal = -2.0, bzZ = 0.3
    if (level === 'CRITICAL') {
      compStatus = 'CRITICAL'; protonVal = +(800 + score * 0.5).toFixed(1); protonZ = 3.4
      alphaVal = 0.068; alphaZ = 2.9; bzVal = -24.8; bzZ = 4.1
    } else if (level === 'WARNING') {
      compStatus = 'ELEVATED'; protonVal = +(450 + score * 0.4).toFixed(1); protonZ = 2.1
      alphaVal = 0.045; alphaZ = 1.8; bzVal = -12.3; bzZ = 2.7
    } else if (level === 'WATCH') {
      compStatus = 'ELEVATED'; protonVal = +(220 + score * 0.3).toFixed(1); protonZ = 1.2
      alphaVal = 0.035; alphaZ = 1.1; bzVal = -6.2; bzZ = 1.2
    }
    return {
      ...rawEvent, timestamp, sdi_score: score, alert_level: level,
      components: {
        proton_flux: { value: protonVal, z_score: protonZ, status: compStatus },
        alpha_proton_ratio: { value: alphaVal, z_score: alphaZ, status: compStatus === 'CRITICAL' ? 'ELEVATED' : 'NORMAL' },
        magnetic_field_bz: { value: bzVal, z_score: bzZ, status: compStatus },
        solar_wind: { value: level === 'CRITICAL' ? 850 : level === 'WARNING' ? 620 : 428, status: compStatus },
        geomagnetic: { kp: level === 'CRITICAL' ? 8.33 : level === 'WARNING' ? 5.67 : 2.33, ap: level === 'CRITICAL' ? 207 : level === 'WARNING' ? 48 : 7 }
      },
      why: {
        explanation: level === 'CRITICAL' ? `Extreme southward Bz at ${bzVal} nT confirms strong storm coupling.` : level === 'WARNING' ? `Southward Bz at ${bzVal} nT indicates emerging magnetosphere pressure.` : 'Baseline L1 solar wind within nominal boundaries.',
        top_driver: score > 50 ? 'magnetic_field_bz' : 'proton_flux',
        component_contributions: { magnetic_field_bz: score > 50 ? 52 : 31, proton_flux: score > 50 ? 31 : 52, alpha_proton_ratio: 17 }
      },
      infrastructure_risks: {
        gnss_gps: { level: level === 'CRITICAL' ? 'HIGH' : level === 'WARNING' ? 'MODERATE' : 'LOW', detail: level === 'CRITICAL' ? 'GPS accuracy degraded 5-20m.' : 'GPS accuracy normal.' },
        hf_radio: { level: level === 'CRITICAL' ? 'HIGH' : level === 'WARNING' ? 'MODERATE' : 'LOW', detail: level === 'CRITICAL' ? 'HF communication attenuation active.' : 'HF signals normal.' },
        power_grid: { level: level === 'CRITICAL' ? 'MODERATE' : 'LOW', detail: level === 'CRITICAL' ? 'GIC check active.' : 'Nominal grid indices.' },
        satellite_ops: { level: level === 'CRITICAL' ? 'HIGH' : level === 'WARNING' ? 'MODERATE' : 'LOW', detail: level === 'CRITICAL' ? 'Orbital drag warning active.' : 'Standard operational bounds.' }
      }
    }
  }

  const toggleReplay = () => {
    if (replayComplete) { resetReplay(); setIsReplaying(true) }
    else setIsReplaying(prev => !prev)
  }

  const resetReplay = () => {
    setIsReplaying(false); setReplayIndex(0); setReplayComplete(false); setShowCriticalBanner(false)
    if (historyData[0]) {
      const ev = getEnrichedEvent(historyData[0])
      setSdiScore(ev.sdi_score); setAlertLevel(ev.alert_level); setLastUpdated(ev.timestamp)
      if (ev.components) setComponents(ev.components)
      if (ev.why) setWhyData(ev.why)
      if (ev.infrastructure_risks) setRisks(ev.infrastructure_risks)
    }
  }

  const handlePointClick = async (episodeId: string) => {
    try {
      const data = await getEvent(episodeId)
      setSelectedEpisode(data)
      setDrawerOpen(true)
    } catch {
      setSelectedEpisode({
        event_id: episodeId, timestamp: '19:22 UTC',
        start_time: '18:10 UTC', end_time: '19:22 UTC',
        event_summary: { duration_minutes: 72 },
        components: {
          proton_flux: { value: 820.4, z_score: 3.4, status: 'CRITICAL' },
          alpha_proton_ratio: { value: 0.068, z_score: 2.9, status: 'ELEVATED' },
          magnetic_field_bz: { value: -24.8, z_score: 4.1, status: 'CRITICAL' },
          geomagnetic: { kp: 8.33, ap: 207 }
        },
        why: { explanation: 'Extreme southward Bz at -24.8 nT confirms strong storm coupling.', top_driver: 'magnetic_field_bz', component_contributions: { magnetic_field_bz: 62, proton_flux: 25, alpha_proton_ratio: 13 } },
        infrastructure_risks: {
          gnss_gps: { level: 'HIGH', detail: 'GPS accuracy degraded 5-20m.' },
          hf_radio: { level: 'HIGH', detail: 'Severe HF signal attenuation.' },
          power_grid: { level: 'MODERATE', detail: 'GIC currents in transmission corridors.' },
          satellite_ops: { level: 'HIGH', detail: 'Spacecraft orbit decay warning.' }
        }
      })
      setDrawerOpen(true)
    }
  }

  const formatDriverName = (key: string) => {
    if (!key) return 'N/A'
    if (key === 'magnetic_field_bz') return 'Magnetic Field Bz'
    if (key === 'proton_flux') return 'Proton Flux'
    if (key === 'alpha_proton_ratio') return 'Alpha / Proton Ratio'
    return key.replace(/_/g, ' ')
  }

  const renderBlocks = (pct: number) => {
    const count = Math.max(1, Math.round(pct / 3.25))
    return '█'.repeat(count)
  }

  const swisTelemetryCards = [
    { label: 'SOLAR WIND SPEED', value: swisWindSpeed, status: components?.solar_wind?.status ?? 'N/A', tone: components?.solar_wind?.status === 'CRITICAL' ? 'crit' : components?.solar_wind?.status === 'ELEVATED' ? 'warn' : 'good', icon: Wind },
    { label: 'PROTON FLUX', value: swisProtonFlux, status: components?.proton_flux?.status ?? 'N/A', tone: components?.proton_flux?.status === 'ELEVATED' || components?.proton_flux?.status === 'CRITICAL' ? 'warn' : 'good', icon: Satellite },
    { label: 'PLASMA DENSITY', value: swisNumberDensity, status: components?.solar_wind?.density?.value != null ? 'MEASURED' : 'N/A', tone: 'good', icon: Radio },
    { label: 'THERMAL SPEED', value: swisTemperature, status: components?.solar_wind?.thermal_speed?.value != null ? 'MEASURED' : 'N/A', tone: 'good', icon: Zap }
  ]

  // Alert timeline events derived from recent history
  const alertTimeline = historyData.slice(-4).reverse().map(h => ({
    time: h.timestamp,
    text: h.alert_level === 'CRITICAL' ? 'Critical storm detected — L1 warning issued'
      : h.alert_level === 'WARNING' ? 'SDI crossed warning threshold'
      : h.alert_level === 'WATCH' ? 'SDI elevated to watch level'
      : 'Nominal solar wind conditions',
    tone: h.alert_level === 'CRITICAL' ? 'crit' : h.alert_level === 'WARNING' || h.alert_level === 'WATCH' ? 'warn' : 'good'
  }))

  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-20 pt-24 sm:pt-28 relative">

        {/* HEADER */}
        <div className="flex flex-col gap-5 border-b border-border/60 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <SectionLabel>Operations / live</SectionLabel>
            <h1 className="text-4xl font-semibold tracking-tight">Mission Control</h1>
            <p className="mt-2 font-mono text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap select-none">
              <span>ADITYA-L1</span>
              <span>·</span>
              <span>SOLAR WIND STREAM</span>
              <span>·</span>
              <span className={`text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded border select-none ${dataMode === 'LIVE MODE' ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-400' : 'border-amber-400/30 bg-amber-400/5 text-amber-300'}`}>
                ● {dataMode}
              </span>
              <span>·</span>
              <span className="text-xs text-muted-foreground/80 font-medium">{currentTime}</span>
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1.5 font-mono text-xs uppercase tracking-wider select-none">
            <div className="flex items-center gap-1.5">
              <span className={`size-1.5 rounded-full ${backendStatus === 'ONLINE' ? 'bg-emerald-400 animate-pulse shadow-[0_0_6px_#34d399]' : 'bg-rose-500 shadow-[0_0_6px_#f43f5e]'}`} />
              <span className="text-muted-foreground">BACKEND</span>
              <span className={backendStatus === 'ONLINE' ? 'text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                {backendStatus}
              </span>
            </div>
            <StatusPill tone={alertLevel === 'CRITICAL' ? 'critical' : alertLevel === 'WARNING' || alertLevel === 'WATCH' ? 'warn' : 'good'}>
              {alertLevel === 'CRITICAL' ? '● CRITICAL STORM DETECTED' : '● NOMINAL OBSERVATION STATUS'}
            </StatusPill>
          </div>
        </div>

        {/* SYSTEM STATUS BAR */}
        {(() => {
          const sysStat = episodeData?.system_status
          const currEvent = sysStat?.current_event || { text: alertLevel !== 'NORMAL' ? 'CANDIDATE EVENT ACTIVE' : 'NO ACTIVE EVENT', color: alertLevel !== 'NORMAL' ? '#F59E0B' : 'var(--primary)', pulse: alertLevel !== 'NORMAL' }
          const alertLvl = sysStat?.alert_level || { text: alertLevel, color: resolvedAlertColor, pulse: alertLevel !== 'NORMAL' }
          const swisTel = sysStat?.swis_telemetry || { text: isSwisLive ? 'LIVE DATA' : 'DEMO DATA', color: isSwisLive ? '#2ECC71' : '#FFFFFF', pulse: false }
          const dataSrc = sysStat?.data_sources || { text: dataSources.length > 0 ? dataSources[0] : 'ADITYA-L1 SWIS', color: '#2ECC71', pulse: false }
          return (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 border border-border/60 bg-card/25 p-4 rounded-lg font-mono text-xs sm:text-xs uppercase tracking-wider select-none shadow-[0_0_12px_rgba(0,0,0,0.3)]">
          <div className="flex items-center gap-2 border-b sm:border-b-0 sm:border-r border-border/40 pb-2 sm:pb-0 pr-2">
            <span className={`size-2 rounded-full ${currEvent.pulse ? 'animate-pulse' : ''}`} style={{ backgroundColor: currEvent.color, boxShadow: currEvent.pulse ? `0 0 8px ${currEvent.color}` : 'none' }} />
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">CURRENT EVENT</span>
              <span className="font-bold" style={{ color: currEvent.color }}>
                {currEvent.text}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 border-b sm:border-b-0 md:border-r border-border/40 pb-2 sm:pb-0 pr-2 sm:pl-2">
            <span className={`size-2 rounded-full ${alertLvl.pulse ? 'animate-pulse' : ''}`} style={{ backgroundColor: alertLvl.color, boxShadow: alertLvl.pulse ? `0 0 8px ${alertLvl.color}` : 'none' }} />
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">ALERT LEVEL</span>
              <span className="font-bold" style={{ color: alertLvl.color }}>
                {alertLvl.text}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 border-b sm:border-b-0 md:border-r border-border/40 pb-2 sm:pb-0 pr-2 sm:pl-2">
            <span className={`size-2 rounded-full ${swisTel.pulse ? 'animate-pulse' : ''}`} style={{ backgroundColor: swisTel.color, boxShadow: swisTel.pulse ? `0 0 8px ${swisTel.color}` : 'none' }} />
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">SWIS TELEMETRY</span>
              <span className="font-bold" style={{ color: swisTel.color }}>
                {swisTel.text}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:pl-2">
            <span className={`size-2 rounded-full ${dataSrc.pulse ? 'animate-pulse' : ''}`} style={{ backgroundColor: dataSrc.color, boxShadow: dataSrc.pulse ? `0 0 8px ${dataSrc.color}` : 'none' }} />
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">DATA SOURCES</span>
              <span className="font-bold truncate" style={{ color: dataSrc.color }}>
                {dataSrc.text}
              </span>
            </div>
          </div>
        </div>
          )
        })()}

        {/* SOLAR OBSERVATORY VISUAL */}
        <div className="mt-10 flex flex-col md:flex-row gap-6 md:gap-4 items-center md:items-start justify-center text-muted-foreground select-none relative">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none opacity-50 z-0"></div>

          {/* Left Telemetry Column */}
          <div className="w-full md:w-[240px] flex flex-col gap-3 z-10 md:mt-12">
            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">SOLAR WIND SPEED</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">
                  {components?.solar_wind?.speed?.value != null ? `${components.solar_wind.speed.value.toFixed(0)}` : components?.solar_wind?.value ?? 'N/A'}
                </span>
                <span className="text-xs text-muted-foreground/80">km/s</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`size-1.5 rounded-full ${components?.solar_wind?.status === 'CRITICAL' ? 'bg-rose-500' : 'bg-cyan-400'}`} />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">{components?.solar_wind?.status ?? 'N/A'}</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">PLASMA DENSITY</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">
                  {components?.solar_wind?.density?.value != null ? components.solar_wind.density.value.toFixed(1) : 'N/A'}
                </span>
                <span className="text-xs text-muted-foreground/80">{components?.solar_wind?.density?.value != null ? 'cm⁻³' : ''}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="size-1.5 rounded-full bg-cyan-400" />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">NORMAL</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">THERMAL SPEED</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">
                  {components?.solar_wind?.thermal_speed?.value != null ? components.solar_wind.thermal_speed.value.toFixed(0) : 'N/A'}
                </span>
                <span className="text-xs text-muted-foreground/80">{components?.solar_wind?.thermal_speed?.value != null ? 'km/s' : ''}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="size-1.5 rounded-full bg-cyan-400" />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">NORMAL</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">ALPHA / PROTON</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.alpha_proton_ratio?.value ?? 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`size-1.5 rounded-full ${components?.alpha_proton_ratio?.status === 'ELEVATED' || components?.alpha_proton_ratio?.status === 'CRITICAL' ? 'bg-amber-400' : 'bg-cyan-400'}`} />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">{components?.alpha_proton_ratio?.status ?? 'N/A'}</span>
              </div>
            </div>
          </div>

          {/* Central Solar Visual */}
          <div className="flex flex-col items-center justify-center relative z-10 w-full md:w-[480px]">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-6 flex flex-col items-center gap-1">
              <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground bg-background px-2">SOLAR OBSERVATION</span>
              <div className="h-4 w-px bg-border/60"></div>
            </div>

            <div className="relative w-full max-w-[320px] aspect-square rounded-full flex items-center justify-center p-4 mt-4">
              <div className="absolute inset-4 rounded-full blur-2xl opacity-25 transition-colors duration-700" style={{ backgroundColor: resolvedAlertColor }} />
              <div className="absolute inset-1 rounded-full border-2 border-dashed transition-colors duration-700 animate-[spin_60s_linear_infinite]" style={{ borderColor: `${resolvedAlertColor}40` }} />
              <Image src="/solar.png" alt="SDO AIA Solar Disk" width={400} height={400} className="w-full h-full object-cover rounded-full z-10 shadow-[0_0_40px_rgba(0,0,0,0.8)] border border-white/5" />
              <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <div className="h-10 w-px bg-gradient-to-b from-amber-400/50 to-cyan-400/50"></div>
                <div className="w-16 h-[1px] bg-cyan-400/50 mt-[-1px] relative">
                  <span className="absolute left-1/2 -top-1 -translate-x-1/2 size-2 bg-cyan-400 rounded-full shadow-[0_0_8px_#22d3ee]"></span>
                </div>
                <span className="font-mono text-xs uppercase tracking-widest text-cyan-400 mt-2">L1 OBSERVATION POINT</span>
                <span className="font-mono text-[11px] text-muted-foreground mt-0.5">~1.5M KM UPSTREAM</span>
              </div>
            </div>

            <div className="mt-20 flex flex-col items-center text-center font-mono relative">
              <div className="h-6 w-px bg-border/60 mb-2"></div>
              <div className="border border-border/40 bg-background/50 rounded-full px-4 py-1.5 flex items-center gap-2">
                <span className="size-1.5 rounded-full animate-pulse" style={{ backgroundColor: resolvedAlertColor }} />
                <span className="text-xs uppercase tracking-wider text-foreground font-bold" style={{ color: resolvedAlertColor }}>
                  {alertLevel === 'NORMAL' ? 'NOMINAL SOLAR CONDITIONS' : 'SOLAR DISTURBANCE DETECTED'}
                </span>
              </div>
              <span className="text-xs text-muted-foreground mt-2 uppercase tracking-widest">EVENT ID: {episodeData?.event_id || 'N/A'}</span>
              <span className="text-xs text-muted-foreground mt-0.5 uppercase tracking-widest">TIMESTAMP: {lastUpdated}</span>

              <div className="mt-4 flex gap-4 text-[11px] uppercase tracking-widest text-muted-foreground/60">
                <div className="flex flex-col items-center">
                  <span>DATA SOURCES</span>
                  <div className="flex gap-2 mt-1 font-bold text-muted-foreground flex-wrap justify-center">
                    {(dataSources.length > 0 ? dataSources : ['ADITYA-L1 SWIS', 'ADITYA-L1 MAG', 'GFZ Kp/ap']).map((src, i, arr) => (
                      <span key={src}>{src}{i < arr.length - 1 ? ' ·' : ''}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Telemetry Column */}
          <div className="w-full md:w-[240px] flex flex-col gap-3 z-10 md:mt-12">
            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">Kp INDEX</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.geomagnetic?.kp ?? 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="size-1.5 rounded-full bg-cyan-400" />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">{components?.geomagnetic?.activity_level ?? 'N/A'}</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">MAGNETIC FIELD Bz</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.magnetic_field_bz?.value ?? 'N/A'}</span>
                <span className="text-xs text-muted-foreground/80">{components?.magnetic_field_bz?.value !== undefined ? 'nT' : ''}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`size-1.5 rounded-full ${components?.magnetic_field_bz?.z_score && Math.abs(components.magnetic_field_bz.z_score) > 2 ? 'bg-amber-400' : 'bg-cyan-400'}`} />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">
                  {components?.magnetic_field_bz?.value !== undefined ? (Number(components.magnetic_field_bz.value) < 0 ? 'SOUTHWARD' : 'NORTHWARD') : 'N/A'}
                </span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">GEOMAGNETIC ap</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.geomagnetic?.ap ?? 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="size-1.5 rounded-full bg-cyan-400" />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">{components?.geomagnetic?.activity_level ?? 'N/A'}</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">ML ANOMALY</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">
                  {components?.ml_anomaly?.anomaly_points != null ? 'DETECTED' : 'PENDING'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`size-1.5 rounded-full ${components?.ml_anomaly?.anomaly_points != null ? 'bg-amber-400 animate-pulse' : 'bg-muted'}`} />
                <span className="text-[11px] uppercase text-amber-300 font-mono tracking-wider">
                  {components?.ml_anomaly?.anomaly_points != null ? `${components.ml_anomaly.anomaly_points} ANOMALY PTS` : 'N/A'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Downward connection */}
        <div className="flex flex-col items-center justify-center mt-6 mb-2">
          <div className="h-12 w-px bg-gradient-to-b from-border/60 to-primary/30"></div>
          <ChevronDown className="size-4 text-primary/50 mt-[-6px]" />
        </div>

        {/* CRITICAL EVENT ALERTS BANNER */}
        <AnimatePresence>
          {showCriticalBanner && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-4 overflow-hidden">
              <div className="flex items-center justify-between border p-4 rounded-lg font-mono text-sm text-white tracking-widest animate-pulse" style={{ borderColor: resolvedAlertColor, backgroundColor: `${resolvedAlertColor}15` }}>
                <div className="flex items-center gap-3">
                  <AlertTriangle className="size-5 shrink-0" style={{ color: resolvedAlertColor }} />
                  <div>
                    <div className="font-extrabold text-base uppercase tracking-widest" style={{ color: resolvedAlertColor }}>CRITICAL</div>
                    <div className="text-xs text-muted-foreground mt-0.5">SOLAR DISTURBANCE DETECTED · L1 WARNING SENT</div>
                  </div>
                </div>
                <span className="text-xs uppercase font-bold text-muted-foreground">ACTIVE TRANSMISSION</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* SDI + WHY THIS EVENT */}
        <div className="mt-6 grid gap-4 lg:grid-cols-2">

          {/* SDI Gauge */}
          <GlassCard className="relative overflow-hidden p-7 flex flex-col justify-between shadow-[0_0_24px_rgba(0,0,0,0.4)] min-h-[440px]">
            <div>
              <div className="flex items-start justify-between border-b border-border/40 pb-3">
                <div>
                  <div className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">CURRENT SOLAR DISTURBANCE INDEX</div>
                  <div className="mt-2 text-7xl font-bold tracking-[-.06em]">
                    <motion.span key={sdiScore} animate={{ scale: [1, 1.05, 1], opacity: [0.8, 1] }} transition={{ duration: 0.3 }} style={{ color: resolvedAlertColor }} className="inline-block">
                      {sdiScore !== undefined ? sdiScore.toFixed ? sdiScore.toFixed(2) : sdiScore : 'PENDING'}
                    </motion.span>
                    <span className="text-2xl text-muted-foreground font-normal">/100</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 font-mono text-sm select-none" style={{ color: resolvedAlertColor }}>
                    <span className="size-2 rounded-full bg-current animate-pulse" />
                    {alertLevel || 'STATUS PENDING'}
                  </div>
                </div>
                <Crosshair className="size-5 text-primary" style={{ color: resolvedAlertColor }} />
              </div>

              <div className="mx-auto mt-6 flex w-[220px] h-[220px] items-center justify-center relative select-none pointer-events-none">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 220 220" style={{ filter: `drop-shadow(0 0 12px ${resolvedAlertColor}1a)` }}>
                  <circle cx="110" cy="110" r={radius} className="stroke-border/40" strokeWidth="10" fill="none" />
                  <motion.circle cx="110" cy="110" r={radius} stroke={resolvedAlertColor} strokeWidth="10" fill="none" strokeLinecap="round" strokeDasharray={circumference} initial={{ strokeDashoffset: circumference }} animate={{ strokeDashoffset }} transition={{ duration: 0.8, ease: 'easeOut' }} />
                </svg>
                <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-card/85 backdrop-blur-sm shadow-inner p-4 text-center">
                  <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">SDI SCORE</span>
                  <motion.span key={sdiScore} animate={{ scale: [1, 1.05, 1] }} className="text-4xl font-extrabold tracking-tight mt-0.5" style={{ color: resolvedAlertColor }}>
                    {sdiScore !== undefined ? (sdiScore.toFixed ? sdiScore.toFixed(1) : sdiScore) : 'N/A'}
                  </motion.span>
                  <div className="mt-2 border-t border-border/40 w-16 pt-1.5 flex flex-col">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">ALERT LEVEL</span>
                    <span className="font-mono text-xs font-bold mt-0.5" style={{ color: resolvedAlertColor }}>{alertLevel || 'PENDING'}</span>
                  </div>
                  <div className="mt-2 border-t border-border/40 w-16 pt-1.5 flex flex-col">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">CONFIDENCE</span>
                    <span className="font-mono text-xs font-bold text-foreground mt-0.5">
                      {confidence !== undefined ? `${Math.round(confidence * 100)}%` : 'PENDING'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-4 gap-2 border-t border-border/60 pt-4 font-mono text-xs sm:text-xs">
              <div>
                <div className="text-muted-foreground">Threshold</div>
                <div className="mt-1 text-foreground font-semibold">60 SDI</div>
              </div>
              <div>
                <div className="text-muted-foreground">Change</div>
                <div className="mt-1 text-foreground font-semibold">
                  {sdiChange !== null ? `${sdiChange > 0 ? '+' : ''}${sdiChange.toFixed(1)} pts` : 'N/A'}
                </div>
              </div>
              <div>
                <div className="text-muted-foreground">Confidence</div>
                <div className="mt-1 text-muted-foreground/75 font-semibold">{confidence !== undefined ? `${Math.round(confidence * 100)}%` : 'PENDING'}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Updated</div>
                <div className="mt-1 text-primary font-semibold truncate">{lastUpdated}</div>
              </div>
            </div>
          </GlassCard>

          {/* WHY THIS EVENT */}
          <GlassCard className="p-7 flex flex-col justify-between shadow-[0_0_24px_rgba(0,0,0,0.3)] min-h-[440px]">
            <div>
              <div className="flex items-center justify-between border-b border-border/40 pb-3">
                <div>
                  <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Explainability</div>
                  <h3 className="mt-1 text-xl font-semibold tracking-wider font-mono">WHY THIS EVENT</h3>
                </div>
                <div className="flex flex-col items-end">
                  <ShieldAlert className="size-4 text-amber-300" />
                  <span className="text-[11px] text-primary/70 font-mono mt-1">
                    {backendStatus === 'ONLINE' ? 'LIVE ANALYSIS' : 'DEMO ANALYSIS'}
                  </span>
                </div>
              </div>

              {whyData && whyData.explanation ? (
                <div className="mt-5 space-y-5">
                  <div className="border-l border-primary/40 pl-3">
                    <div className="font-mono text-xs text-muted-foreground uppercase tracking-wider mb-1">Explanation</div>
                    <motion.p key={whyData.explanation} animate={{ opacity: [0.7, 1] }} className="text-sm text-foreground font-mono leading-relaxed select-none">
                      &ldquo;{whyData.explanation}&rdquo;
                    </motion.p>
                  </div>

                  {whyData.recommended_actions && whyData.recommended_actions.length > 0 && (
                    <div className="border-l border-amber-400/40 pl-3">
                      <div className="font-mono text-xs text-muted-foreground uppercase tracking-wider mb-2">Recommended Actions</div>
                      <ul className="space-y-2">
                        {whyData.recommended_actions.map((action: string, i: number) => (
                          <motion.li key={i} animate={{ opacity: [0.7, 1] }} className="text-sm text-amber-300/90 font-mono flex items-start gap-2 leading-tight select-none">
                            <span className="shrink-0 mt-1 size-1.5 rounded-full bg-amber-400/80" />
                            {action}
                          </motion.li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Drivers list from backend */}
                  {drivers.length > 0 && (
                    <div className="border-l border-amber-400/30 pl-3">
                      <div className="font-mono text-xs text-muted-foreground uppercase tracking-wider mb-1">Event Drivers</div>
                      <ul className="space-y-1">
                        {drivers.map((d, i) => (
                          <li key={i} className="text-xs font-mono text-amber-300 flex items-center gap-1.5">
                            <span className="size-1 rounded-full bg-amber-400 shrink-0" />
                            {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {whyData.top_driver && (
                    <div className="font-mono text-sm">
                      <span className="text-muted-foreground text-xs uppercase tracking-wider block mb-1">Top Driver</span>
                      <span className="text-foreground font-bold">{formatDriverName(whyData.top_driver)}</span>
                    </div>
                  )}

                  {whyData.component_contributions && (
                    <div>
                      <span className="font-mono text-muted-foreground text-xs uppercase tracking-wider block mb-2.5">Component Contributions</span>
                      <div className="space-y-3 font-mono text-xs sm:text-xs select-none">
                        {Object.entries(whyData.component_contributions).map(([key, value]: [string, any]) => {
                          const isTop = key === whyData.top_driver
                          return (
                            <div key={key} className="grid grid-cols-[140px_1fr_40px] items-center gap-3">
                              <span className={isTop ? 'text-foreground font-bold' : 'text-muted-foreground'}>
                                {formatDriverName(key).toUpperCase()}
                              </span>
                              <motion.div key={`${key}-${value}`} initial={{ opacity: 0.5, scaleX: 0.95 }} animate={{ opacity: 1, scaleX: 1 }} className={`overflow-hidden tracking-normal text-xs origin-left ${isTop ? 'text-amber-400' : 'text-primary/50'}`}>
                                {renderBlocks(value)}
                              </motion.div>
                              <span className={`text-right font-bold ${isTop ? 'text-amber-300' : 'text-muted-foreground/80'}`}>{value}%</span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-5 border-l border-amber-400/40 pl-3 py-2 font-mono text-sm select-none">
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">PHYSICAL INTERPRETATION</div>
                  <div className="text-amber-300 font-semibold leading-relaxed">Awaiting validated SDI attribution.</div>
                </div>
              )}
            </div>

            <div className="mt-6 border-t border-border/60 pt-4 font-mono text-xs sm:text-xs">
              <div className="text-muted-foreground uppercase tracking-wider text-xs mb-1">Primary Driver</div>
              <div className="text-foreground font-bold">
                {whyData && whyData.top_driver ? formatDriverName(whyData.top_driver) : 'N/A'}
              </div>
            </div>
          </GlassCard>
        </div>

        {/* AI INTELLIGENCE BRIEFING */}
        {intelligenceBriefing && (
          <div className="mt-4">
            <GlassCard className="p-6 border-primary/20">
              <div className="flex items-center justify-between border-b border-border/40 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <BrainCircuit className="size-4 text-primary" />
                  <div>
                    <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">AI INTELLIGENCE BRIEFING</div>
                    <div className="text-sm font-semibold mt-0.5">Groq LLM Operational Summary</div>
                  </div>
                </div>
                <div className="flex flex-col items-end">
                  <span className="text-[11px] font-mono text-primary/70 uppercase tracking-wider">LIVE</span>
                  {intelligenceModel && <span className="text-[9px] font-mono text-muted-foreground/50 mt-0.5">{intelligenceModel}</span>}
                </div>
              </div>
              <p className="text-sm text-foreground/90 leading-relaxed font-mono whitespace-pre-wrap">
                {intelligenceBriefing.replace(/\*\*/g, '')}
              </p>
            </GlassCard>
          </div>
        )}

        {/* PHYSICAL EVENT SIGNATURE */}
        <div className="mt-4">
          <div className="mb-2.5 flex flex-col pl-1 border-l border-primary/40 text-left">
            <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">PHYSICAL EVENT SIGNATURE</span>
            <span className="font-mono text-xs text-muted-foreground/60 mt-0.5 select-none">Physical measurements used to characterize the detected candidate event.</span>
          </div>

          <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
            {[
              { key: 'proton_flux', label: 'PROTON FLUX', unit: '' },
              { key: 'alpha_proton_ratio', label: 'ALPHA / PROTON RATIO', unit: '' },
              { key: 'magnetic_field_bz', label: 'MAGNETIC FIELD Bz', unit: 'nT' }
            ].map(item => {
              const comp = components ? components[item.key] : null
              const hasValue = comp && comp.value !== undefined && comp.value !== null
              const isElevated = comp && (comp.status === 'ELEVATED' || comp.status === 'WARNING')
              const isCritical = comp && comp.status === 'CRITICAL'
              const textClass = isCritical ? 'text-rose-400 font-bold' : isElevated ? 'text-amber-300 font-bold' : 'text-primary font-semibold'
              const borderClass = isCritical ? 'border-rose-500/30 bg-rose-500/5' : isElevated ? 'border-amber-400/30 bg-amber-400/5' : 'border-primary/20 bg-primary/5 hover:border-primary/40'
              return (
                <GlassCard key={item.key} className={`p-5 flex flex-col justify-between min-h-[120px] transition-all duration-300 ${borderClass}`}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs sm:text-xs uppercase tracking-wider text-muted-foreground">{item.label}</span>
                    <span className={`size-1.5 rounded-full ${isCritical ? 'bg-rose-500 animate-pulse' : isElevated ? 'bg-amber-400 animate-pulse' : 'bg-primary'}`} />
                  </div>
                  <div className="mt-3">
                    <div className={`text-3xl font-bold tracking-tight ${hasValue ? 'text-foreground' : 'text-muted-foreground/50 text-xl'}`}>
                      {hasValue ? (
                        <motion.span key={comp.value} initial={{ opacity: 0.6 }} animate={{ opacity: 1, scale: [1, 1.03, 1] }} transition={{ duration: 0.2 }} className="inline-block">
                          {comp.value} {item.unit}
                        </motion.span>
                      ) : 'DATA PENDING'}
                    </div>
                    <div className={`mt-1.5 font-mono text-xs uppercase tracking-wider ${textClass}`}>
                      {comp && comp.z_score !== undefined && comp.z_score !== null ? (
                        <motion.span key={comp.z_score} animate={{ opacity: [0.7, 1] }}>Z-SCORE {comp.z_score}</motion.span>
                      ) : 'Z-SCORE: N/A'}
                    </div>
                  </div>
                </GlassCard>
              )
            })}
          </div>
        </div>

        {/* SWIS TELEMETRY CONTEXT */}
        <div className="mt-4">
          <div className="mb-4 flex items-center justify-between font-mono text-xs uppercase tracking-widest text-muted-foreground pl-1 border-l border-primary/40">
            <span>SWIS TELEMETRY CONTEXT</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded border select-none ${isSwisLive ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-400' : 'border-amber-400/30 bg-amber-400/5 text-amber-300'}`}>
              ● {isSwisLive ? 'LIVE TELEMETRY' : 'DEMO TELEMETRY'}
            </span>
          </div>

          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {swisTelemetryCards.map(t => {
              const Icon = t.icon
              return (
                <GlassCard key={t.label} className="p-5 flex flex-col justify-between min-h-[140px] transition-all duration-300 hover:border-primary/50">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs sm:text-xs uppercase tracking-wider text-muted-foreground">{t.label}</span>
                    <Icon className={`size-4 ${t.tone === 'warn' ? 'text-amber-300' : t.tone === 'crit' ? 'text-rose-400' : 'text-primary/70'}`} />
                  </div>
                  <div className="mt-3">
                    <div className="text-3xl font-bold tracking-tight text-foreground">{t.value}</div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-xs sm:text-xs">
                      <span className="text-primary">{backendStatus === 'ONLINE' ? 'LIVE' : 'DEMO'}</span>
                      <span className={`font-semibold flex items-center gap-1 ${t.tone === 'warn' || t.tone === 'crit' ? 'text-amber-300' : 'text-foreground/90'}`}>
                        <span className={`size-1 rounded-full ${t.tone === 'warn' || t.tone === 'crit' ? 'bg-amber-300' : 'bg-primary'}`} />
                        {t.status}
                      </span>
                    </div>
                  </div>
                </GlassCard>
              )
            })}
          </div>
        </div>

        {/* INDIA INFRASTRUCTURE RISK */}
        <div className="mt-4">
          <div className="mb-2.5 flex flex-col pl-1 border-l border-primary/40 text-left">
            <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">INDIA INFRASTRUCTURE RISK</span>
            <span className="font-mono text-xs text-muted-foreground/60 mt-0.5 select-none">Potential operational exposure associated with the current disturbance state.</span>
          </div>

          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { key: 'gnss_gps', label: 'GNSS / GPS', icon: Navigation },
              { key: 'hf_radio', label: 'HF RADIO', icon: Radio },
              { key: 'power_grid', label: 'POWER GRID', icon: Zap },
              { key: 'satellite_ops', label: 'SATELLITE OPERATIONS', icon: Satellite }
            ].map(item => {
              const comp = risks ? risks[item.key] : null
              const hasData = comp && comp.level !== undefined && comp.level !== null
              const Icon = item.icon
              let color = 'rgb(20, 184, 166)'
              if (hasData) {
                if (comp.alert_color) color = comp.alert_color
                else if (comp.level === 'HIGH') color = 'rgb(244, 63, 94)'
                else if (comp.level === 'MODERATE') color = 'rgb(245, 158, 11)'
                else if (comp.level === 'LOW') color = 'rgb(16, 185, 129)'
              }
              const borderStyle = hasData ? { borderColor: `${color}30`, backgroundColor: `${color}05` } : { borderColor: 'rgba(255,255,255,0.07)', backgroundColor: 'rgba(255,255,255,0.02)' }
              return (
                <GlassCard key={item.key} className="group p-5 flex flex-col justify-between min-h-[145px] transition-all duration-300 border-border/70 cursor-help" style={borderStyle}>
                  <div className="flex items-center justify-between border-b border-border/20 pb-2">
                    <span className="font-mono text-xs sm:text-[9.5px] uppercase tracking-wider text-muted-foreground">{item.label}</span>
                    <Icon className="size-4" style={{ color: hasData ? color : 'rgba(255,255,255,0.2)' }} />
                  </div>
                  <div className="mt-3 flex flex-col justify-between flex-1">
                    <div>
                      {hasData ? (
                        <motion.div key={comp.level} initial={{ opacity: 0.6 }} animate={{ opacity: 1, scale: [1, 1.04, 1] }} transition={{ duration: 0.2 }} className="text-lg font-extrabold tracking-wider font-mono uppercase" style={{ color }}>
                          {comp.level}
                        </motion.div>
                      ) : (
                        <div className="text-xs font-mono font-semibold text-muted-foreground/40 uppercase">RISK DATA PENDING</div>
                      )}
                    </div>
                    {hasData && comp.detail ? (
                      <p className="mt-2.5 text-[9.5px] sm:text-xs text-muted-foreground/60 transition-colors duration-300 group-hover:text-muted-foreground/95 leading-relaxed select-none">{comp.detail}</p>
                    ) : null}
                  </div>
                </GlassCard>
              )
            })}
          </div>
        </div>

        {/* SDI / EVENT HISTORY row */}
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_.65fr]">
          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                  <span>SOLAR DISTURBANCE HISTORY</span>
                  <span>·</span>
                  <span className="text-primary font-bold">{historyError ? 'ERROR' : `${historyData.length} EVENTS`}</span>
                </div>
                <h2 className="mt-2 text-2xl font-medium">Recent event-level SDI progression</h2>
              </div>
              <Wind className="size-5 text-primary" />
            </div>

            <div className="mt-5">
              {historyError ? (
                <div className="h-[240px] flex flex-col items-center justify-center border border-dashed border-border/80 rounded font-mono text-sm text-rose-400 select-none uppercase tracking-widest gap-2">
                  <AlertTriangle className="size-5 text-rose-400 animate-pulse" />
                  <span>EVENT HISTORY UNAVAILABLE</span>
                </div>
              ) : (
                <SdiHistoryChart data={historyData} onPointClick={handlePointClick} activeIndex={isReplaying ? replayIndex : undefined} />
              )}
            </div>

            <div className="flex flex-wrap gap-5 font-mono text-xs text-muted-foreground mt-4">
              <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-primary" />SDI Score Trend</span>
              <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-amber-400" />Watch / Warning Marker</span>
              <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-rose-500 animate-pulse" />Active Event Highlight</span>
            </div>
          </GlassCard>

          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Alert Timeline</div>
              <Clock3 className="size-4 text-muted-foreground" />
            </div>
            <div className="mt-6 flex flex-col gap-6">
              {(alertTimeline.length > 0 ? alertTimeline : [
                { time: '—', text: 'Awaiting live data from backend', tone: 'good' }
              ]).map(({ time, text, tone }, i) => (
                <div key={i} className="flex gap-3">
                  <div className={`mt-1 size-2 shrink-0 rounded-full ${tone === 'warn' ? 'bg-amber-300 animate-pulse' : tone === 'crit' ? 'bg-rose-500 animate-pulse' : 'bg-primary'}`} />
                  <div>
                    <div className="font-mono text-xs text-muted-foreground">{time}</div>
                    <div className="mt-1 text-base text-foreground">{text}</div>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        {/* HISTORICAL REPLAY CONTROL FOOTER */}
        <GlassCard className="mt-4 p-5 flex flex-col gap-5 shadow-[0_0_20px_rgba(0,0,0,0.3)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-border/40 pb-4">
            <div className="flex items-center gap-3">
              <RotateCcw className="size-4 text-primary animate-spin" style={{ animationDuration: isReplaying ? '4s' : '0s' }} />
              <div>
                <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">REPLAY STORM</div>
                <div className="mt-1 text-base">Replay a detected event episode through the A-LARM pipeline.</div>
              </div>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1 border border-border/80 rounded p-1 select-none font-mono text-xs">
                {['1×', '2×', '4×'].map(sp => {
                  const val = parseInt(sp)
                  return (
                    <button key={sp} onClick={() => setPlaybackSpeed(val)} className={`px-2 py-1 rounded transition-colors uppercase font-bold ${playbackSpeed === val ? 'bg-primary text-black' : 'text-muted-foreground hover:text-foreground'}`}>
                      {sp}
                    </button>
                  )
                })}
              </div>
              <div className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider">
                <button onClick={toggleReplay} className="flex items-center gap-1 px-3 py-2 rounded-md border border-border hover:border-primary hover:text-primary transition">
                  {isReplaying ? <><Pause className="size-3" /> PAUSE</> : <><Play className="size-3" /> PLAY</>}
                </button>
                <button onClick={resetReplay} className="flex items-center gap-1 px-3 py-2 rounded-md border border-border hover:border-primary hover:text-primary transition">
                  <RotateCcw className="size-3" /> RESET
                </button>
              </div>
            </div>
          </div>

          {(isReplaying || replayIndex > 0) && (
            <div className="font-mono text-[9.5px] tracking-wider uppercase space-y-3">
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_var(--primary)]" />
                  <span className="text-primary font-bold">REPLAY MODE ACTIVE</span>
                </div>
                <span className="text-muted-foreground font-semibold">EVENT {replayIndex + 1} / {historyData.length}</span>
              </div>
              <div className="h-1.5 w-full bg-border/40 rounded overflow-hidden">
                <div className="h-full bg-primary transition-all duration-300" style={{ width: `${((replayIndex + 1) / historyData.length) * 100}%` }} />
              </div>
              {replayComplete && (
                <div className="border border-primary/30 bg-primary/5 p-3 rounded-md mt-3 font-mono text-xs sm:text-xs">
                  <div className="flex items-center justify-between border-b border-primary/20 pb-2 mb-2">
                    <span className="text-primary font-extrabold tracking-widest text-xs">REPLAY COMPLETE</span>
                    <span className="text-muted-foreground font-semibold">EVENT {historyData.length} / {historyData.length}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center pb-2 border-b border-primary/10">
                    <div><span className="text-muted-foreground text-xs block">PEAK SDI</span><span className="text-amber-300 text-base font-bold mt-0.5 block">{peakSdi}</span></div>
                    <div><span className="text-muted-foreground text-xs block">FINAL SDI</span><span className="text-foreground text-base font-bold mt-0.5 block">{sdiScore}</span></div>
                    <div><span className="text-muted-foreground text-xs block">FINAL ALERT</span><span className="text-primary text-base font-bold mt-0.5 block">{alertLevel}</span></div>
                  </div>
                  <div className="flex justify-end pt-2">
                    <button onClick={resetReplay} className="px-3 py-1.5 border border-border hover:border-primary hover:text-primary rounded text-xs uppercase font-bold tracking-widest transition">EXIT REPLAY</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </GlassCard>

        {/* RIGHT SIDE DRAWER */}
        <AnimatePresence>
          {drawerOpen && selectedEpisode && (
            <>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} exit={{ opacity: 0 }} onClick={() => setDrawerOpen(false)} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
              <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md border-l border-border/80 bg-card p-6 overflow-y-auto shadow-2xl flex flex-col justify-between font-mono">
                <div>
                  <div className="flex items-center justify-between border-b border-border/60 pb-4 mb-6">
                    <div>
                      <span className="text-xs uppercase tracking-widest text-muted-foreground">Detailed Analysis</span>
                      <h2 className="text-2xl font-bold tracking-tight text-foreground uppercase mt-0.5">EVENT DETAILS</h2>
                    </div>
                    <button onClick={() => setDrawerOpen(false)} className="px-3 py-1.5 border border-border hover:border-primary hover:text-primary rounded text-xs uppercase font-bold tracking-wider transition">CLOSE</button>
                  </div>

                  <div className="space-y-6 text-xs uppercase tracking-wider">
                    <div className="border border-border/60 rounded p-4 bg-background/30 space-y-2">
                      <div className="flex justify-between border-b border-border/20 pb-1.5 mb-1.5 font-bold">
                        <span className="text-muted-foreground">EVENT ID</span>
                        <span className="text-primary">{selectedEpisode.event_id || selectedEpisode.episode_id || 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">TIMESTAMP</span>
                        <span className="text-foreground">{fmtTimestamp(selectedEpisode.timestamp)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">START TIME</span>
                        <span className="text-foreground">{fmtTimestamp(selectedEpisode.start_time)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">END TIME</span>
                        <span className="text-foreground">{fmtTimestamp(selectedEpisode.end_time)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">DURATION</span>
                        <span className="text-foreground">
                          {selectedEpisode.event_summary?.duration_minutes != null
                            ? `${selectedEpisode.event_summary.duration_minutes.toFixed(0)} MIN`
                            : selectedEpisode.duration ?? 'N/A'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">ANOMALY POINTS</span>
                        <span className="text-foreground">{selectedEpisode.components?.ml_anomaly?.anomaly_points ?? selectedEpisode.anomalous_observations ?? 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">ML ANOMALY SCORE</span>
                        <span className="text-foreground font-semibold">{selectedEpisode.components?.ml_anomaly?.anomaly_score ?? selectedEpisode.peak_anomaly_score ?? 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">SDI SCORE</span>
                        <span className="text-amber-300 font-bold">{selectedEpisode.sdi_score != null ? `${Number(selectedEpisode.sdi_score).toFixed(2)} / 100` : 'N/A'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">CONFIDENCE</span>
                        <span className="text-foreground font-bold">{selectedEpisode.confidence != null ? `${Math.round(selectedEpisode.confidence * 100)}%` : 'N/A'}</span>
                      </div>
                    </div>

                    <div>
                      <div className="font-bold text-muted-foreground text-xs tracking-widest border-l-2 border-primary pl-2 mb-3">PHYSICAL EVENT SIGNATURE</div>
                      <div className="grid gap-2">
                        {[
                          { key: 'proton_flux', label: 'PROTON FLUX', unit: '' },
                          { key: 'alpha_proton_ratio', label: 'ALPHA / PROTON RATIO', unit: '' },
                          { key: 'magnetic_field_bz', label: 'MAGNETIC FIELD Bz', unit: 'nT' }
                        ].map(compItem => {
                          const c = selectedEpisode.components ? selectedEpisode.components[compItem.key] : null
                          const hasVal = c && c.value !== undefined && c.value !== null
                          const isElevated = c && (c.status === 'ELEVATED' || c.status === 'WARNING')
                          const isCritical = c && c.status === 'CRITICAL'
                          const textCol = isCritical ? 'text-rose-400 font-bold' : isElevated ? 'text-amber-300 font-bold' : 'text-primary font-semibold'
                          return (
                            <div key={compItem.key} className="flex justify-between border border-border/40 p-2.5 rounded bg-background/20">
                              <span className="text-muted-foreground/80">{compItem.label}</span>
                              <div className="text-right">
                                <div className="text-foreground font-semibold">{hasVal ? `${c.value} ${compItem.unit}`.trim() : 'N/A'}</div>
                                <div className={`text-xs mt-0.5 ${textCol}`}>{c && c.z_score !== undefined && c.z_score !== null ? `Z-SCORE ${c.z_score}` : 'Z-SCORE: N/A'}</div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {selectedEpisode.why && (
                      <div>
                        <div className="font-bold text-muted-foreground text-xs tracking-widest border-l-2 border-primary pl-2 mb-3">WHY THIS EVENT</div>
                        <div className="border border-border/40 p-3 rounded bg-background/20 space-y-2">
                          <p className="text-xs text-foreground normal-case leading-relaxed">&ldquo;{selectedEpisode.why.explanation}&rdquo;</p>
                          <div className="border-t border-border/20 pt-2 flex justify-between text-xs">
                            <span className="text-muted-foreground">TOP DRIVER:</span>
                            <span className="text-amber-300 font-bold">{formatDriverName(selectedEpisode.why.top_driver)}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedEpisode.infrastructure_risks && (
                      <div>
                        <div className="font-bold text-muted-foreground text-xs tracking-widest border-l-2 border-primary pl-2 mb-3">INFRASTRUCTURE RISK</div>
                        <div className="grid gap-2">
                          {Object.entries(selectedEpisode.infrastructure_risks).map(([key, val]: [string, any]) => {
                            let levelColor = 'text-primary'
                            if (val.level === 'HIGH') levelColor = 'text-rose-400 font-bold'
                            else if (val.level === 'MODERATE') levelColor = 'text-amber-300 font-bold'
                            else if (val.level === 'LOW') levelColor = 'text-emerald-400 font-bold'
                            return (
                              <div key={key} className="border border-border/40 p-3 rounded bg-background/20">
                                <div className="flex justify-between font-bold border-b border-border/20 pb-1 mb-1.5">
                                  <span>{key.replace(/_/g, ' ').toUpperCase()}</span>
                                  <span className={levelColor}>{val.level}</span>
                                </div>
                                <p className="text-[8.5px] text-muted-foreground leading-relaxed normal-case select-none">{val.detail}</p>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-8 border-t border-border/60 pt-4 flex justify-end">
                  <button onClick={() => setDrawerOpen(false)} className="w-full py-2.5 border border-border hover:border-primary hover:text-primary rounded text-center text-xs uppercase font-bold tracking-widest transition">
                    CLOSE EVENT PANEL
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    </Shell>
  )
}
