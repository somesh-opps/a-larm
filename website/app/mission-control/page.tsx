'use client'

import Image from 'next/image'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertTriangle, ChevronDown, Clock3, Crosshair, Download, Pause, Play, RotateCcw, ShieldAlert, Wind, Satellite, Navigation, Radio, Zap, BrainCircuit } from 'lucide-react'
import { GlassCard, SectionLabel, Shell, StatusPill } from '@/components/site-shell'
import { SdiHistoryChart } from '@/components/telemetry-chart'
import { getHealth, getStatus, getHistory, getEvent } from '@/lib/api'

const telemetryData = [
  { label: 'SOLAR WIND SPEED', value: '428 km/s', baseline: '+12% baseline', status: 'ELEVATED', tone: 'warn', icon: Wind },
  { label: 'PROTON FLUX', value: '45', baseline: '+31% baseline', status: 'ELEVATED', tone: 'warn', icon: Satellite },
  { label: 'NUMBER DENSITY', value: '6.2 cm⁻³', baseline: '+5% baseline', status: 'NORMAL', tone: 'good', icon: Radio },
  { label: 'TEMPERATURE', value: '1.16 × 10⁵ K', baseline: '+8% baseline', status: 'NORMAL', tone: 'good', icon: Zap }
]

const defaultHistory = [
  { timestamp: '13:00 UTC', sdi_score: 34.2, alert_level: 'NORMAL' },
  { timestamp: '13:30 UTC', sdi_score: 35.8, alert_level: 'NORMAL' },
  { timestamp: '14:00 UTC', sdi_score: 38.1, alert_level: 'NORMAL' },
  { timestamp: '14:30 UTC', sdi_score: 41.2, alert_level: 'NORMAL' },
  { timestamp: '15:00 UTC', sdi_score: 42.0, alert_level: 'NORMAL' },
  { timestamp: '15:30 UTC', sdi_score: 45.6, alert_level: 'NORMAL' },
  { timestamp: '16:00 UTC', sdi_score: 48.0, alert_level: 'NORMAL' },
  { timestamp: '16:30 UTC', sdi_score: 51.5, alert_level: 'WATCH' },
  { timestamp: '17:00 UTC', sdi_score: 55.4, alert_level: 'WATCH', episode_id: 'EP-2026-0802C' },
  { timestamp: '17:30 UTC', sdi_score: 58.1, alert_level: 'WATCH', episode_id: 'EP-2026-0802B' },
  { timestamp: '18:00 UTC', sdi_score: 62.3, alert_level: 'WARNING', episode_id: 'EP-2026-0802A' },
  { timestamp: '18:30 UTC', sdi_score: 65.8, alert_level: 'WARNING', episode_id: 'EP-2026-0802A' },
  { timestamp: '19:00 UTC', sdi_score: 68.2, alert_level: 'WARNING', episode_id: 'EP-2026-0802A' },
  { timestamp: '19:22 UTC', sdi_score: 92.6, alert_level: 'CRITICAL', episode_id: 'EP-2026-0802A' }
]

export default function MissionControl() {
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState('')

  // Central API state variables
  const [backendStatus, setBackendStatus] = useState<'ONLINE' | 'OFFLINE'>('OFFLINE')
  const [dataMode, setDataMode] = useState<'LIVE MODE' | 'DEMO MODE'>('DEMO MODE')
  const [historyError, setHistoryError] = useState(false)

  // SDI state variables
  const [sdiScore, setSdiScore] = useState(72.4)
  const [alertLevel, setAlertLevel] = useState('WARNING') // NORMAL | WATCH | WARNING | CRITICAL | STATUS PENDING
  const [alertColor, setAlertColor] = useState('rgb(245, 158, 11)')
  const [confidence, setConfidence] = useState(0.85)
  const [lastUpdated, setLastUpdated] = useState('19:22 UTC')

  // History state array
  const [historyData, setHistoryData] = useState<any[]>(defaultHistory)

  // Episode metadata state
  const [episodeData, setEpisodeData] = useState<any>({
    episode_id: 'EP-2026-0802A',
    start_time: '2026-08-02 14:10 UTC',
    end_time: '2026-08-02 14:52 UTC',
    duration_minutes: 42,
    anomaly_points: 38,
    peak_anomaly_score: 0.88
  })

  // Physical Event Signature inputs state
  const [components, setComponents] = useState<any>({
    proton_flux: { value: 450.2, z_score: 2.1, status: 'ELEVATED' },
    alpha_proton_ratio: { value: 0.045, z_score: 1.8, status: 'NORMAL' },
    magnetic_field_bz: { value: -12.3, z_score: 2.7, status: 'ELEVATED' }
  })

  // SDI Attribution Explainability state
  const [whyData, setWhyData] = useState<any>({
    explanation: 'Southward Bz at -12.3 nT indicates strong solar wind–magnetosphere coupling',
    top_driver: 'magnetic_field_bz',
    component_contributions: {
      magnetic_field_bz: 52,
      proton_flux: 31,
      alpha_proton_ratio: 17
    }
  })

  // India Infrastructure Risks state variables
  const [risks, setRisks] = useState<any>(null)

  // SWIS Telemetry state variables
  const [swisWindSpeed, setSwisWindSpeed] = useState('428 km/s')
  const [swisProtonFlux, setSwisProtonFlux] = useState('45')
  const [swisNumberDensity, setSwisNumberDensity] = useState('6.2 cm⁻³')
  const [swisTemperature, setSwisTemperature] = useState('1.16 × 10⁵ K')
  const [isSwisLive, setIsSwisLive] = useState(false)

  // Replay storm state parameters
  const [isReplaying, setIsReplaying] = useState(false)
  const [replayIndex, setReplayIndex] = useState(0)
  const [playbackSpeed, setPlaybackSpeed] = useState(2) // 1, 2, 4
  const [replayComplete, setReplayComplete] = useState(false)
  const [peakSdi, setPeakSdi] = useState(0)
  const [showCriticalBanner, setShowCriticalBanner] = useState(false)

  // Drill-down selected episode state
  const [selectedEpisode, setSelectedEpisode] = useState<any | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)

  const radius = 95
  const circumference = 2 * Math.PI * radius
  const strokeDashoffset = circumference - (sdiScore / 100) * circumference

  useEffect(() => {
    const updateTime = () => {
      const now = new Date()
      setCurrentTime(now.toISOString().replace('T', ' ').substring(0, 19) + ' UTC')
    }
    updateTime()
    const timer = setInterval(updateTime, 1000)
    return () => clearInterval(timer)
  }, [])

  // Poll status endpoint every 5s unless storm replay is active
  useEffect(() => {
    async function checkBackend() {
      if (isReplaying) return

      try {
        const health = await getHealth()
        if (health && health.status === 'ok') {
          setBackendStatus('ONLINE')
          setDataMode('LIVE MODE')

          // Fetch status
          const data = await getStatus()
          if (data) {
            if (data.sdi_score !== undefined) setSdiScore(data.sdi_score)
            if (data.alert_level !== undefined) setAlertLevel(data.alert_level)
            if (data.alert_color !== undefined) setAlertColor(data.alert_color)
            if (data.confidence !== undefined) setConfidence(data.confidence)
            if (data.last_updated !== undefined) setLastUpdated(data.last_updated)
            if (data.components !== undefined) setComponents(data.components)
            if (data.why !== undefined) setWhyData(data.why)
            if (data.active_episode !== undefined) setEpisodeData(data.active_episode)
            if (data.infrastructure_risks !== undefined) setRisks(data.infrastructure_risks)

            // SWIS updates
            let hasLiveSwis = false
            if (data.solar_wind_speed !== undefined) {
              setSwisWindSpeed(data.solar_wind_speed)
              hasLiveSwis = true
            }
            if (data.proton_flux !== undefined) {
              setSwisProtonFlux(String(data.proton_flux))
              hasLiveSwis = true
            } else if (data.components?.proton_flux?.value !== undefined) {
              setSwisProtonFlux(String(data.components.proton_flux.value))
            }
            if (data.number_density !== undefined) {
              setSwisNumberDensity(data.number_density)
              hasLiveSwis = true
            }
            if (data.temperature !== undefined) {
              setSwisTemperature(data.temperature)
              hasLiveSwis = true
            }
            setIsSwisLive(hasLiveSwis)
          }

          // Fetch history separately
          try {
            const hData = await getHistory(60)
            if (Array.isArray(hData)) {
              setHistoryData(hData)
              setHistoryError(false)
            }
          } catch (hErr) {
            setHistoryError(true)
          }
        } else {
          throw new Error('Health check status is not ok')
        }
      } catch (err) {
        setBackendStatus('OFFLINE')
        setDataMode('DEMO MODE')
        // Gracefully preserve the last valid state on offline networks
      }
    }
    checkBackend()
    const timer = setInterval(checkBackend, 5000)
    return () => clearInterval(timer)
  }, [isReplaying])

  // Map default alert levels to colors if no custom backend color overrides
  useEffect(() => {
    if (alertLevel === 'NORMAL') setAlertColor('rgb(255, 255, 255)')
    else if (alertLevel === 'WATCH') setAlertColor('rgb(245, 158, 11)')
    else if (alertLevel === 'WARNING') setAlertColor('rgb(245, 158, 11)')
    else if (alertLevel === 'CRITICAL') setAlertColor('rgb(244, 63, 94)')
    else if (alertLevel === 'STATUS PENDING') setAlertColor('rgb(156, 163, 175)')
  }, [alertLevel])

  // Playback timer ticker logic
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
            const scores = historyData.map(h => h.sdi_score || 0)
            setPeakSdi(Math.max(...scores))
            return prev
          }
          return next
        })
      }, delay)
    }
    return () => {
      if (interval) clearInterval(interval)
    }
  }, [isReplaying, playbackSpeed, replayComplete, historyData])

  // Update panels point-by-point when replay Index increments
  useEffect(() => {
    if (isReplaying && historyData[replayIndex]) {
      const event = getEnrichedEvent(historyData[replayIndex])
      setSdiScore(event.sdi_score)
      setAlertLevel(event.alert_level)
      setLastUpdated(event.timestamp)
      if (event.components) setComponents(event.components)
      if (event.why) setWhyData(event.why)
      if (event.infrastructure_risks) setRisks(event.infrastructure_risks)
      
      if (event.alert_level === 'CRITICAL') {
        setShowCriticalBanner(true)
      } else {
        setShowCriticalBanner(false)
      }
    }
  }, [replayIndex, isReplaying, historyData])

  // Enrich timeline coordinates with robust defaults if component inputs are missing
  const getEnrichedEvent = (rawEvent: any) => {
    if (rawEvent.components && rawEvent.why && rawEvent.infrastructure_risks) {
      return rawEvent
    }

    const score = rawEvent.sdi_score || 0
    const level = rawEvent.alert_level || 'NORMAL'
    const timestamp = rawEvent.timestamp || '00:00 UTC'

    let compStatus = 'NORMAL'
    let protonVal = 120.0
    let protonZ = 0.5
    let alphaVal = 0.020
    let alphaZ = 0.4
    let bzVal = -2.0
    let bzZ = 0.3

    if (level === 'CRITICAL') {
      compStatus = 'CRITICAL'
      protonVal = +(800 + score * 0.5).toFixed(1)
      protonZ = 3.4
      alphaVal = 0.068
      alphaZ = 2.9
      bzVal = -24.8
      bzZ = 4.1
    } else if (level === 'WARNING') {
      compStatus = 'ELEVATED'
      protonVal = +(450 + score * 0.4).toFixed(1)
      protonZ = 2.1
      alphaVal = 0.045
      alphaZ = 1.8
      bzVal = -12.3
      bzZ = 2.7
    } else if (level === 'WATCH') {
      compStatus = 'ELEVATED'
      protonVal = +(220 + score * 0.3).toFixed(1)
      protonZ = 1.2
      alphaVal = 0.035
      alphaZ = 1.1
      bzVal = -6.2
      bzZ = 1.2
    }

    const mockExplanation = level === 'CRITICAL'
      ? `Extreme southward Bz at ${bzVal} nT and alpha/proton ratio anomaly confirm strong solar storm coupling.`
      : level === 'WARNING'
      ? `Southward Bz at ${bzVal} nT indicates emerging magnetosphere pressure.`
      : `Baseline L1 solar wind conditions within nominal boundaries.`

    return {
      ...rawEvent,
      timestamp,
      sdi_score: score,
      alert_level: level,
      components: {
        proton_flux: { value: protonVal, z_score: protonZ, status: compStatus },
        alpha_proton_ratio: { value: alphaVal, z_score: alphaZ, status: compStatus === 'CRITICAL' ? 'ELEVATED' : 'NORMAL' },
        magnetic_field_bz: { value: bzVal, z_score: bzZ, status: compStatus },
        solar_wind: { value: level === 'CRITICAL' ? 850 : level === 'WARNING' ? 620 : 428, status: compStatus },
        geomagnetic: { kp: level === 'CRITICAL' ? 8.33 : level === 'WARNING' ? 5.67 : 2.33, ap: level === 'CRITICAL' ? 207 : level === 'WARNING' ? 48 : 7 }
      },
      why: {
        explanation: mockExplanation,
        top_driver: score > 50 ? 'magnetic_field_bz' : 'proton_flux',
        component_contributions: {
          magnetic_field_bz: score > 50 ? 52 : 31,
          proton_flux: score > 50 ? 31 : 52,
          alpha_proton_ratio: score > 50 ? 17 : 17
        }
      },
      infrastructure_risks: {
        gnss_gps: {
          level: level === 'CRITICAL' ? 'HIGH' : level === 'WARNING' ? 'MODERATE' : 'LOW',
          detail: level === 'CRITICAL' ? 'GPS accuracy degraded 5-20m.' : 'GPS accuracy normal.'
        },
        hf_radio: {
          level: level === 'CRITICAL' ? 'HIGH' : level === 'WARNING' ? 'MODERATE' : 'LOW',
          detail: level === 'CRITICAL' ? 'HF communication attenuation active.' : 'HF signals normal.'
        },
        power_grid: {
          level: level === 'CRITICAL' ? 'MODERATE' : 'LOW',
          detail: level === 'CRITICAL' ? 'GIC check active.' : 'Nominal grid indices.'
        },
        satellite_ops: {
          level: level === 'CRITICAL' ? 'HIGH' : level === 'WARNING' ? 'MODERATE' : 'LOW',
          detail: level === 'CRITICAL' ? 'Orbital drag warning active.' : 'Standard operational bounds.'
        }
      }
    }
  }

  const toggleReplay = () => {
    if (replayComplete) {
      resetReplay()
      setIsReplaying(true)
    } else {
      setIsReplaying(prev => !prev)
    }
  }

  const resetReplay = () => {
    setIsReplaying(false)
    setReplayIndex(0)
    setReplayComplete(false)
    setShowCriticalBanner(false)
    if (historyData[0]) {
      const event = getEnrichedEvent(historyData[0])
      setSdiScore(event.sdi_score)
      setAlertLevel(event.alert_level)
      setLastUpdated(event.timestamp)
      if (event.components) setComponents(event.components)
      if (event.why) setWhyData(event.why)
      if (event.infrastructure_risks) setRisks(event.infrastructure_risks)
    }
  }

  const handlePointClick = async (episodeId: string) => {
    try {
      const data = await getEvent(episodeId)
      setSelectedEpisode(data)
      setDrawerOpen(true)
    } catch (err) {
      setSelectedEpisode({
        episode_id: episodeId,
        timestamp: '19:22 UTC',
        start_time: '18:10 UTC',
        end_time: '19:22 UTC',
        duration: '72 MIN',
        anomalous_observations: 48,
        peak_anomaly_score: 0.91,
        sdi_score: 92.6,
        confidence: 0.85,
        components: {
          proton_flux: { value: 820.4, z_score: 3.4, status: 'CRITICAL' },
          alpha_proton_ratio: { value: 0.068, z_score: 2.9, status: 'ELEVATED' },
          magnetic_field_bz: { value: -24.8, z_score: 4.1, status: 'CRITICAL' },
          solar_wind: { value: 850, status: 'CRITICAL' },
          geomagnetic: { kp: 8.33, ap: 207 }
        },
        why: {
          explanation: 'Extreme southward Bz at -24.8 nT and proton flux spike confirm strong storm magnetosphere coupling.',
          top_driver: 'magnetic_field_bz',
          component_contributions: {
            magnetic_field_bz: 62,
            proton_flux: 25,
            alpha_proton_ratio: 13
          }
        },
        infrastructure_risks: {
          gnss_gps: { level: 'HIGH', detail: 'GPS accuracy degraded 5-20m over grid points.', alert_color: 'rgb(244, 63, 94)' },
          hf_radio: { level: 'HIGH', detail: 'Severe HF signal attenuation reported.', alert_color: 'rgb(244, 63, 94)' },
          power_grid: { level: 'MODERATE', detail: 'GIC currents detected in transmission corridors.', alert_color: 'rgb(245, 158, 11)' },
          satellite_ops: { level: 'HIGH', detail: 'Spacecraft orbit decay warning active.', alert_color: 'rgb(244, 63, 94)' }
        }
      })
      setDrawerOpen(true)
    }
  }

  const formatDriverName = (key: string) => {
    if (key === 'magnetic_field_bz') return 'Magnetic Field Bz'
    if (key === 'proton_flux') return 'Proton Flux'
    if (key === 'alpha_proton_ratio') return 'Alpha / Proton Ratio'
    return key
  }

  const renderBlocks = (pct: number) => {
    const count = Math.max(1, Math.round(pct / 3.25))
    return '█'.repeat(count)
  }

  const swisTelemetryCards = [
    { label: 'SOLAR WIND SPEED', value: swisWindSpeed, baseline: '+12% baseline', status: 'ELEVATED', tone: 'warn', icon: Wind },
    { label: 'PROTON FLUX', value: swisProtonFlux, baseline: '+31% baseline', status: 'ELEVATED', tone: 'warn', icon: Satellite },
    { label: 'NUMBER DENSITY', value: swisNumberDensity, baseline: '+5% baseline', status: 'NORMAL', tone: 'good', icon: Radio },
    { label: 'TEMPERATURE', value: swisTemperature, baseline: '+8% baseline', status: 'NORMAL', tone: 'good', icon: Zap }
  ]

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
                {backendStatus === 'ONLINE' ? 'ONLINE' : 'OFFLINE'}
              </span>
            </div>
            <StatusPill tone={alertLevel === 'CRITICAL' ? 'critical' : alertLevel === 'WARNING' || alertLevel === 'WATCH' ? 'warn' : 'good'}>
              {alertLevel === 'CRITICAL' ? '● CRITICAL STORM DETECTED' : '● NOMINAL OBSERVATION STATUS'}
            </StatusPill>
          </div>
        </div>

        {/* SYSTEM STATUS BAR */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 border border-border/60 bg-card/25 p-4 rounded-lg font-mono text-xs sm:text-xs uppercase tracking-wider select-none shadow-[0_0_12px_rgba(0,0,0,0.3)]">
          <div className="flex items-center gap-2 border-b sm:border-b-0 sm:border-r border-border/40 pb-2 sm:pb-0 pr-2">
            <span className="size-2 rounded-full bg-amber-400 animate-pulse shadow-[0_0_8px_#f59e0b]" />
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">CURRENT EVENT</span>
              <span className="text-amber-300 font-bold">CANDIDATE EVENT ACTIVE</span>
            </div>
          </div>
          <div className="flex items-center gap-2 border-b sm:border-b-0 md:border-r border-border/40 pb-2 sm:pb-0 pr-2 sm:pl-2">
            <span className={`size-2 rounded-full ${alertLevel === 'CRITICAL' ? 'bg-rose-500 animate-pulse shadow-[0_0_8px_#f43f5e]' : alertLevel === 'NORMAL' ? 'bg-primary' : 'bg-amber-400 animate-pulse shadow-[0_0_8px_#f59e0b]'}`} />
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">ALERT LEVEL</span>
              <span className="text-foreground font-bold">{alertLevel}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 border-b sm:border-b-0 md:border-r border-border/40 pb-2 sm:pb-0 pr-2 sm:pl-2">
            <span className="size-2 rounded-full bg-primary" />
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">SWIS TELEMETRY</span>
              <span className="text-primary font-bold">04/04 ONLINE</span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:pl-2">
            <span className="size-2 rounded-full bg-primary animate-pulse" />
            <div className="flex flex-col">
              <span className="text-muted-foreground text-xs">TELEMETRY LINK</span>
              <span className="text-primary font-bold">L1 SECURE RELAY</span>
            </div>
          </div>
        </div>

        {/* SOLAR OBSERVATORY VISUAL */}
        <div className="mt-10 flex flex-col md:flex-row gap-6 md:gap-4 items-center md:items-start justify-center text-muted-foreground select-none relative">
          
          {/* Background subtle grid overlay */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none opacity-50 z-0"></div>

          {/* Left Telemetry Column */}
          <div className="w-full md:w-[240px] flex flex-col gap-3 z-10 md:mt-12">
            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">SOLAR WIND SPEED</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.solar_wind?.value ?? components?.solar_wind_speed?.value ?? 'N/A'}</span>
                <span className="text-xs text-muted-foreground/80">{(components?.solar_wind?.value ?? components?.solar_wind_speed?.value) !== undefined ? 'km/s' : ''}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`size-1.5 rounded-full ${components?.solar_wind?.status === 'CRITICAL' ? 'bg-rose-500' : 'bg-cyan-400'}`} />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">{components?.solar_wind?.status ?? components?.solar_wind_speed?.status ?? 'N/A'}</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">PLASMA DENSITY</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.density?.value ?? swisNumberDensity ?? 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="size-1.5 rounded-full bg-cyan-400" />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">NORMAL</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">THERMAL SPEED</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.thermal_speed?.value ?? swisTemperature ?? 'N/A'}</span>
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
            {/* Event connection overlay */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-6 flex flex-col items-center gap-1">
              <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground bg-background px-2">SOLAR OBSERVATION</span>
              <div className="h-4 w-px bg-border/60"></div>
            </div>

            <div className="relative w-full max-w-[320px] aspect-square rounded-full flex items-center justify-center p-4 mt-4">
              <div 
                className="absolute inset-4 rounded-full blur-2xl opacity-25 transition-colors duration-700" 
                style={{ backgroundColor: alertColor }}
              />
              <div 
                className="absolute inset-1 rounded-full border-2 border-dashed transition-colors duration-700 animate-[spin_60s_linear_infinite]" 
                style={{ borderColor: `${alertColor}40` }}
              />
              <Image 
                src="/solar.png" 
                alt="SDO AIA Solar Disk"
                width={400}
                height={400} 
                className="w-full h-full object-cover rounded-full z-10 shadow-[0_0_40px_rgba(0,0,0,0.8)] border border-white/5"
              />
              
              {/* Aditya-L1 / Earth flow marker */}
              <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <div className="h-10 w-px bg-gradient-to-b from-amber-400/50 to-cyan-400/50"></div>
                <div className="w-16 h-[1px] bg-cyan-400/50 mt-[-1px] relative">
                  <span className="absolute left-1/2 -top-1 -translate-x-1/2 size-2 bg-cyan-400 rounded-full shadow-[0_0_8px_#22d3ee]"></span>
                </div>
                <span className="font-mono text-xs uppercase tracking-widest text-cyan-400 mt-2">L1 OBSERVATION POINT</span>
                <span className="font-mono text-[11px] text-muted-foreground mt-0.5">~1.5M KM UPSTREAM</span>
              </div>
            </div>

            {/* Event connection info underneath Sun */}
            <div className="mt-20 flex flex-col items-center text-center font-mono relative">
              <div className="h-6 w-px bg-border/60 mb-2"></div>
              <div className="border border-border/40 bg-background/50 rounded-full px-4 py-1.5 flex items-center gap-2">
                <span className="size-1.5 rounded-full animate-pulse" style={{ backgroundColor: alertColor }} />
                <span className="text-xs uppercase tracking-wider text-foreground font-bold" style={{ color: alertColor }}>
                  {alertLevel === 'NORMAL' ? 'NOMINAL SOLAR CONDITIONS' : 'SOLAR DISTURBANCE DETECTED'}
                </span>
              </div>
              <span className="text-xs text-muted-foreground mt-2 uppercase tracking-widest">EVENT ID: {episodeData?.episode_id || 'N/A'}</span>
              <span className="text-xs text-muted-foreground mt-0.5 uppercase tracking-widest">TIMESTAMP: {lastUpdated || 'N/A'}</span>
              
              {/* Data Sources */}
              <div className="mt-4 flex gap-4 text-[11px] uppercase tracking-widest text-muted-foreground/60">
                <div className="flex flex-col items-center">
                  <span>DATA SOURCES</span>
                  <div className="flex gap-2 mt-1 font-bold text-muted-foreground">
                    <span>ADITYA-L1 SWIS</span>
                    <span>·</span>
                    <span>ADITYA-L1 MAG</span>
                    <span>·</span>
                    <span>GFZ Kp/ap</span>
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
                <span className="text-foreground font-bold text-2xl">{components?.geomagnetic?.kp ?? components?.kp?.value ?? 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="size-1.5 rounded-full bg-cyan-400" />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">{components?.geomagnetic?.status ?? components?.kp?.status ?? 'N/A'}</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">MAGNETIC FIELD Bz</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.magnetic_field_bz?.value ?? 'N/A'}</span>
                <span className="text-xs text-muted-foreground/80">{components?.magnetic_field_bz?.value !== undefined ? 'nT' : ''}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`size-1.5 rounded-full ${components?.magnetic_field_bz?.status === 'CRITICAL' ? 'bg-rose-500' : 'bg-cyan-400'}`} />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">
                  {components?.magnetic_field_bz?.value !== undefined ? (Number(components?.magnetic_field_bz?.value) < 0 ? 'SOUTHWARD' : 'NORTHWARD') : 'N/A'}
                </span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">GEOMAGNETIC ap</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{components?.geomagnetic?.ap ?? components?.ap?.value ?? 'N/A'}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="size-1.5 rounded-full bg-cyan-400" />
                <span className="text-[11px] uppercase text-cyan-400 font-mono tracking-wider">{components?.geomagnetic?.status ?? components?.ap?.status ?? 'N/A'}</span>
              </div>
            </div>

            <div className="border border-border/40 bg-background/50 rounded p-3 flex flex-col relative overflow-hidden">
              <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">ML ANOMALY</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-foreground font-bold text-2xl">{episodeData?.anomaly_points !== undefined ? 'DETECTED' : 'PENDING'}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className={`size-1.5 rounded-full ${episodeData?.anomaly_points !== undefined ? 'bg-amber-400 animate-pulse' : 'bg-muted'}`} />
                <span className="text-[11px] uppercase text-amber-300 font-mono tracking-wider">{episodeData?.anomaly_points !== undefined ? `${episodeData.anomaly_points} ANOMALY POINTS` : 'N/A'}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Downward connection into the ML pipeline and SDI section */}
        <div className="flex flex-col items-center justify-center mt-6 mb-2">
          <div className="h-12 w-px bg-gradient-to-b from-border/60 to-primary/30"></div>
          <ChevronDown className="size-4 text-primary/50 mt-[-6px]" />
        </div>

        {/* CRITICAL EVENT ALERTS BANNER */}
        <AnimatePresence>
          {showCriticalBanner && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="mt-4 overflow-hidden"
            >
              <div 
                className="flex items-center justify-between border p-4 rounded-lg font-mono text-sm text-white tracking-widest animate-pulse"
                style={{ borderColor: alertColor, backgroundColor: `${alertColor}15` }}
              >
                <div className="flex items-center gap-3">
                  <AlertTriangle className="size-5 shrink-0" style={{ color: alertColor }} />
                  <div>
                    <div className="font-extrabold text-base uppercase tracking-widest" style={{ color: alertColor }}>CRITICAL</div>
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
          
          {/* Card 2: Solar Disturbance Index gauge */}
          <GlassCard className="relative overflow-hidden p-7 flex flex-col justify-between shadow-[0_0_24px_rgba(0,0,0,0.4)] min-h-[440px]">
            <div>
              <div className="flex items-start justify-between border-b border-border/40 pb-3">
                <div>
                  <div className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">CURRENT SOLAR DISTURBANCE INDEX</div>
                  <div className="mt-2 text-7xl font-bold tracking-[-.06em]">
                    <motion.span 
                      key={sdiScore} 
                      animate={{ scale: [1, 1.05, 1], opacity: [0.8, 1] }} 
                      transition={{ duration: 0.3 }}
                      style={{ color: alertColor }}
                      className="inline-block"
                    >
                      {sdiScore !== undefined ? sdiScore : 'DATA PENDING'}
                    </motion.span>
                    <span className="text-2xl text-muted-foreground font-normal">/100</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2 font-mono text-sm select-none" style={{ color: alertColor }}>
                    <span className="size-2 rounded-full bg-current animate-pulse" />
                    {alertLevel || 'STATUS PENDING'}
                  </div>
                </div>
                <Crosshair className="size-5 text-primary" style={{ color: alertColor }} />
              </div>

              {/* Animated Circular Gauge */}
              <div className="mx-auto mt-6 flex w-[220px] h-[220px] items-center justify-center relative select-none pointer-events-none">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 220 220" style={{ filter: `drop-shadow(0 0 12px ${alertColor}1a)` }}>
                  {/* Track ring */}
                  <circle
                    cx="110"
                    cy="110"
                    r={radius}
                    className="stroke-border/40"
                    strokeWidth="10"
                    fill="none"
                  />
                  {/* Active segment */}
                  <motion.circle
                    cx="110"
                    cy="110"
                    r={radius}
                    stroke={alertColor}
                    strokeWidth="10"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                  />
                </svg>

                {/* Inner Gauge Metadata labels */}
                <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-card/85 backdrop-blur-sm shadow-inner p-4 text-center">
                  <span className="font-mono text-xs uppercase tracking-wider text-muted-foreground">SDI SCORE</span>
                  <motion.span 
                    key={sdiScore}
                    animate={{ scale: [1, 1.05, 1] }}
                    className="text-4xl font-extrabold tracking-tight mt-0.5" 
                    style={{ color: alertColor }}
                  >
                    {sdiScore !== undefined ? sdiScore : 'AWAITING'}
                  </motion.span>
                  
                  <div className="mt-2 border-t border-border/40 w-16 pt-1.5 flex flex-col">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">ALERT LEVEL</span>
                    <span className="font-mono text-xs font-bold mt-0.5" style={{ color: alertColor }}>
                      {alertLevel || 'STATUS PENDING'}
                    </span>
                  </div>

                  <div className="mt-2 border-t border-border/40 w-16 pt-1.5 flex flex-col">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">CONFIDENCE</span>
                    <span className="font-mono text-xs font-bold text-foreground mt-0.5">
                      {confidence !== undefined ? `${Math.round(confidence * 100)}%` : 'DATA PENDING'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Threshold stats details block */}
            <div className="mt-6 grid grid-cols-4 gap-2 border-t border-border/60 pt-4 font-mono text-xs sm:text-xs">
              <div>
                <div className="text-muted-foreground">Threshold</div>
                <div className="mt-1 text-foreground font-semibold">60 SDI</div>
              </div>
              <div>
                <div className="text-muted-foreground">Change</div>
                <div className="mt-1 text-foreground font-semibold">+8.4 pts</div>
              </div>
              <div>
                <div className="text-muted-foreground">Confidence</div>
                <div className="mt-1 text-muted-foreground/75 font-semibold">{confidence !== undefined ? `${Math.round(confidence * 100)}%` : 'PENDING'}</div>
              </div>
              <div>
                <div className="text-muted-foreground">Updated</div>
                <div className="mt-1 text-primary font-semibold truncate">{lastUpdated || 'PENDING'}</div>
              </div>
            </div>
          </GlassCard>

          {/* Card 3: Why is SDI 72? contribution graph */}
          <GlassCard className="p-7 flex flex-col justify-between shadow-[0_0_24px_rgba(0,0,0,0.3)] min-h-[440px]">
            <div>
              <div className="flex items-center justify-between border-b border-border/40 pb-3">
                <div>
                  <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Explainability</div>
                  <h3 className="mt-1 text-xl font-semibold tracking-wider font-mono">WHY THIS EVENT</h3>
                </div>
                <div className="flex flex-col items-end">
                  <ShieldAlert className="size-4 text-amber-300" />
                  <span className="text-[11px] text-primary/70 font-mono mt-1">DEMO ANALYSIS</span>
                </div>
              </div>

              {whyData && whyData.explanation ? (
                <div className="mt-5 space-y-5">
                  {/* Explanation */}
                  <div className="border-l border-primary/40 pl-3">
                    <div className="font-mono text-xs text-muted-foreground uppercase tracking-wider mb-1">Explanation</div>
                    <motion.p key={whyData.explanation} animate={{ opacity: [0.7, 1] }} className="text-sm text-foreground font-mono leading-relaxed select-none">
                      "{whyData.explanation}"
                    </motion.p>
                  </div>

                  {/* Top Driver */}
                  <div className="font-mono text-sm">
                    <span className="text-muted-foreground text-xs uppercase tracking-wider block mb-1">Top Driver</span>
                    <span className="text-foreground font-bold">{formatDriverName(whyData.top_driver)}</span>
                  </div>

                  {/* Component Contributions */}
                  <div>
                    <span className="font-mono text-muted-foreground text-xs uppercase tracking-wider block mb-2.5">Component Contributions</span>
                    <div className="space-y-3 font-mono text-xs sm:text-xs select-none">
                      {whyData.component_contributions && Object.entries(whyData.component_contributions).map(([key, value]: [string, any]) => {
                        const isTop = key === whyData.top_driver
                        return (
                          <div key={key} className="grid grid-cols-[140px_1fr_40px] items-center gap-3">
                            <span className={isTop ? 'text-foreground font-bold' : 'text-muted-foreground'}>
                              {formatDriverName(key).toUpperCase()}
                            </span>
                            <motion.div 
                              key={`${key}-${value}`}
                              initial={{ opacity: 0.5, scaleX: 0.95 }}
                              animate={{ opacity: 1, scaleX: 1 }}
                              className={`overflow-hidden tracking-normal text-xs origin-left ${isTop ? 'text-amber-400' : 'text-primary/50'}`}
                            >
                              {renderBlocks(value)}
                            </motion.div>
                            <span className={`text-right font-bold ${isTop ? 'text-amber-300' : 'text-muted-foreground/80'}`}>
                              {value}%
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 border-l border-amber-400/40 pl-3 py-2 font-mono text-sm select-none">
                  <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">PHYSICAL INTERPRETATION</div>
                  <div className="text-amber-300 font-semibold leading-relaxed">
                    Awaiting validated SDI attribution.
                  </div>
                </div>
              )}
            </div>

            {/* Drivers block */}
            <div className="mt-6 border-t border-border/60 pt-4 font-mono text-xs sm:text-xs">
              <div className="text-muted-foreground uppercase tracking-wider text-xs mb-1">Primary Driver</div>
              <div className="text-foreground font-bold">
                {whyData && whyData.top_driver ? formatDriverName(whyData.top_driver) : 'N/A'}
              </div>
            </div>
          </GlassCard>
        </div>

        {/* PHYSICAL EVENT SIGNATURE (SDI Component telemetry inputs) */}
        <div className="mt-4">
          <div className="mb-2.5 flex flex-col pl-1 border-l border-primary/40 text-left">
            <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">PHYSICAL EVENT SIGNATURE</span>
            <span className="font-mono text-xs text-muted-foreground/60 mt-0.5 select-none">
              Physical measurements used to characterize the detected candidate event.
            </span>
          </div>

          <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
            {[
              { key: 'proton_flux', label: 'PROTON FLUX', unit: '' },
              { key: 'alpha_proton_ratio', label: 'ALPHA / PROTON RATIO', unit: '' },
              { key: 'magnetic_field_bz', label: 'MAGNETIC FIELD Bz', unit: 'nT' }
            ].map(item => {
              const comp = components ? components[item.key] : null
              const hasValue = comp && comp.value !== undefined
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
                        <motion.span 
                          key={comp.value} 
                          initial={{ opacity: 0.6 }} 
                          animate={{ opacity: 1, scale: [1, 1.03, 1] }} 
                          transition={{ duration: 0.2 }}
                          className="inline-block"
                        >
                          {comp.value} {item.unit}
                        </motion.span>
                      ) : 'DATA PENDING'}
                    </div>
                    <div className={`mt-1.5 font-mono text-xs uppercase tracking-wider ${textClass}`}>
                      {comp && comp.z_score !== undefined ? (
                        <motion.span key={comp.z_score} animate={{ opacity: [0.7, 1] }}>
                          Z-SCORE {comp.z_score}
                        </motion.span>
                      ) : 'Z-SCORE: DATA PENDING'}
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
                    <Icon className={`size-4 ${t.tone === 'warn' ? 'text-amber-300' : 'text-primary/70'}`} />
                  </div>
                  <div className="mt-3">
                    <div className="text-3xl font-bold tracking-tight text-foreground">{t.value}</div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-xs sm:text-xs">
                      <span className="text-primary">{t.baseline}</span>
                      <span className={`font-semibold flex items-center gap-1 ${t.tone === 'warn' ? 'text-amber-300' : 'text-foreground/90'}`}>
                        <span className={`size-1 rounded-full ${t.tone === 'warn' ? 'bg-amber-300' : 'bg-primary'}`} />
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
            <span className="font-mono text-xs text-muted-foreground/60 mt-0.5 select-none">
              Potential operational exposure associated with the current disturbance state.
            </span>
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

              // Define colors based on severity
              let color = 'rgb(20, 184, 166)' // Default cyan
              if (hasData) {
                if (comp.alert_color) {
                  color = comp.alert_color
                } else {
                  if (comp.level === 'HIGH') color = 'rgb(244, 63, 94)' // red
                  else if (comp.level === 'MODERATE') color = 'rgb(245, 158, 11)' // orange
                  else if (comp.level === 'LOW') color = 'rgb(16, 185, 129)' // green
                }
              }

              const borderStyle = hasData 
                ? { borderColor: `${color}30`, backgroundColor: `${color}05` }
                : { borderColor: 'rgba(255,255,255,0.07)', backgroundColor: 'rgba(255,255,255,0.02)' }

              return (
                <GlassCard 
                  key={item.key} 
                  className="group p-5 flex flex-col justify-between min-h-[145px] transition-all duration-300 border-border/70 hover:shadow-[0_0_12px_rgba(20, 184, 166, 0.03)] cursor-help"
                  style={borderStyle}
                >
                  <div className="flex items-center justify-between border-b border-border/20 pb-2">
                    <span className="font-mono text-xs sm:text-[9.5px] uppercase tracking-wider text-muted-foreground">{item.label}</span>
                    <Icon className="size-4" style={{ color: hasData ? color : 'rgba(255,255,255,0.2)' }} />
                  </div>
                  
                  <div className="mt-3 flex flex-col justify-between flex-1">
                    <div>
                      {hasData ? (
                        <motion.div 
                          key={comp.level}
                          initial={{ opacity: 0.6 }}
                          animate={{ opacity: 1, scale: [1, 1.04, 1] }}
                          transition={{ duration: 0.2 }}
                          className="text-lg font-extrabold tracking-wider font-mono uppercase" 
                          style={{ color }}
                        >
                          {comp.level}
                        </motion.div>
                      ) : (
                        <div className="text-xs font-mono font-semibold text-muted-foreground/40 uppercase">
                          RISK DATA PENDING
                        </div>
                      )}
                    </div>
                    
                    {hasData && comp.detail ? (
                      <p className="mt-2.5 text-[9.5px] sm:text-xs text-muted-foreground/60 transition-colors duration-300 group-hover:text-muted-foreground/95 leading-relaxed select-none">
                        {comp.detail}
                      </p>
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
                  <span className="text-primary font-bold">
                    {historyError ? 'ERROR' : `${historyData.length} EVENTS`}
                  </span>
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
              <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Alert timeline</div>
              <Clock3 className="size-4 text-muted-foreground" />
            </div>
            <div className="mt-6 flex flex-col gap-6">
              {[
                ['14:28', 'SDI crossed elevated threshold', 'warn'],
                ['14:11', 'Proton flux quality check passed', 'good'],
                ['13:42', 'CME signature classified', 'good'],
                ['12:06', 'Telemetry relay synchronized', 'good']
              ].map(([time, text, tone]) => (
                <div key={time} className="flex gap-3">
                  <div className={`mt-1 size-2 shrink-0 rounded-full ${tone === 'warn' ? 'bg-amber-300 animate-pulse' : 'bg-primary'}`} />
                  <div>
                    <div className="font-mono text-xs text-muted-foreground">{time} UTC</div>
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
            
            {/* Speed & Control buttons */}
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1 border border-border/80 rounded p-1 select-none font-mono text-xs">
                {['1×', '2×', '4×'].map(sp => {
                  const val = parseInt(sp)
                  return (
                    <button 
                      key={sp} 
                      onClick={() => setPlaybackSpeed(val)}
                      className={`px-2 py-1 rounded transition-colors uppercase font-bold ${playbackSpeed === val ? 'bg-primary text-black' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                      {sp}
                    </button>
                  )
                })}
              </div>

              <div className="flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider">
                <button 
                  onClick={toggleReplay} 
                  className="flex items-center gap-1 px-3 py-2 rounded-md border border-border hover:border-primary hover:text-primary transition"
                >
                  {isReplaying ? <><Pause className="size-3" /> PAUSE</> : <><Play className="size-3" /> PLAY</>}
                </button>
                <button 
                  onClick={resetReplay}
                  className="flex items-center gap-1 px-3 py-2 rounded-md border border-border hover:border-primary hover:text-primary transition"
                >
                  <RotateCcw className="size-3" /> RESET
                </button>
              </div>
            </div>
          </div>

          {/* Replay state indicators */}
          {(isReplaying || replayIndex > 0) && (
            <div className="font-mono text-[9.5px] tracking-wider uppercase space-y-3">
              <div className="flex justify-between items-center text-xs">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_var(--primary)]" />
                  <span className="text-primary font-bold">REPLAY MODE ACTIVE</span>
                </div>
                <span className="text-muted-foreground font-semibold">EVENT {replayIndex + 1} / {historyData.length}</span>
              </div>
              
              {/* Progress bar */}
              <div className="h-1.5 w-full bg-border/40 rounded overflow-hidden">
                <div 
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${((replayIndex + 1) / historyData.length) * 100}%` }}
                />
              </div>

              {/* Complete details summary */}
              {replayComplete && (
                <div className="border border-primary/30 bg-primary/5 p-3 rounded-md mt-3 font-mono text-xs sm:text-xs">
                  <div className="flex items-center justify-between border-b border-primary/20 pb-2 mb-2">
                    <span className="text-primary font-extrabold tracking-widest text-xs">REPLAY COMPLETE</span>
                    <span className="text-muted-foreground font-semibold">EVENT {historyData.length} / {historyData.length}</span>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2 text-center pb-2 border-b border-primary/10">
                    <div>
                      <span className="text-muted-foreground text-xs block">PEAK SDI</span>
                      <span className="text-amber-300 text-base font-bold mt-0.5 block">{peakSdi}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground text-xs block">FINAL SDI</span>
                      <span className="text-foreground text-base font-bold mt-0.5 block">{sdiScore}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground text-xs block">FINAL ALERT LEVEL</span>
                      <span className="text-primary text-base font-bold mt-0.5 block">{alertLevel}</span>
                    </div>
                  </div>
                  
                  <div className="flex justify-end pt-2">
                    <button 
                      onClick={resetReplay}
                      className="px-3 py-1.5 border border-border hover:border-primary hover:text-primary rounded text-xs uppercase font-bold tracking-widest transition"
                    >
                      EXIT REPLAY
                    </button>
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
              {/* Backdrop */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.4 }}
                exit={{ opacity: 0 }}
                onClick={() => setDrawerOpen(false)}
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
              />
              
              {/* Drawer Container */}
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                className="fixed top-0 right-0 bottom-0 z-50 w-full max-w-md border-l border-border/80 bg-card p-6 overflow-y-auto shadow-2xl flex flex-col justify-between font-mono"
              >
                <div>
                  {/* Header */}
                  <div className="flex items-center justify-between border-b border-border/60 pb-4 mb-6">
                    <div>
                      <span className="text-xs uppercase tracking-widest text-muted-foreground">Detailed Analysis</span>
                      <h2 className="text-2xl font-bold tracking-tight text-foreground uppercase mt-0.5">EVENT DETAILS</h2>
                    </div>
                    <button 
                      onClick={() => setDrawerOpen(false)}
                      className="px-3 py-1.5 border border-border hover:border-primary hover:text-primary rounded text-xs uppercase font-bold tracking-wider transition"
                    >
                      CLOSE
                    </button>
                  </div>

                  {/* Body Content */}
                  <div className="space-y-6 text-xs uppercase tracking-wider">
                    {/* General Metadata */}
                    <div className="border border-border/60 rounded p-4 bg-background/30 space-y-2">
                      <div className="flex justify-between border-b border-border/20 pb-1.5 mb-1.5 font-bold">
                        <span className="text-muted-foreground">EPISODE ID</span>
                        <span className="text-primary">{selectedEpisode.episode_id}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">TIMESTAMP</span>
                        <span className="text-foreground">{selectedEpisode.timestamp}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">START TIME</span>
                        <span className="text-foreground">{selectedEpisode.start_time}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">END TIME</span>
                        <span className="text-foreground">{selectedEpisode.end_time}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">DURATION</span>
                        <span className="text-foreground">{selectedEpisode.duration}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">ANOMALOUS OBS</span>
                        <span className="text-foreground">{selectedEpisode.anomalous_observations}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">PEAK ANOMALY SCORE</span>
                        <span className="text-foreground font-semibold">{selectedEpisode.peak_anomaly_score}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">SDI SCORE</span>
                        <span className="text-amber-300 font-bold">{selectedEpisode.sdi_score} / 100</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">CONFIDENCE</span>
                        <span className="text-foreground font-bold">{Math.round(selectedEpisode.confidence * 100)}%</span>
                      </div>
                    </div>

                    {/* Physical Event Signature */}
                    <div>
                      <div className="font-bold text-muted-foreground text-xs tracking-widest border-l-2 border-primary pl-2 mb-3">
                        PHYSICAL EVENT SIGNATURE
                      </div>
                      <div className="grid gap-2">
                        {[
                          { key: 'proton_flux', label: 'PROTON FLUX', unit: '' },
                          { key: 'alpha_proton_ratio', label: 'ALPHA / PROTON RATIO', unit: '' },
                          { key: 'magnetic_field_bz', label: 'MAGNETIC FIELD Bz', unit: 'nT' }
                        ].map(compItem => {
                          const c = selectedEpisode.components ? selectedEpisode.components[compItem.key] : null
                          const hasVal = c && c.value !== undefined
                          const isElevated = c && (c.status === 'ELEVATED' || c.status === 'WARNING')
                          const isCritical = c && c.status === 'CRITICAL'
                          const textCol = isCritical ? 'text-rose-400 font-bold' : isElevated ? 'text-amber-300 font-bold' : 'text-primary font-semibold'
                          
                          return (
                            <div key={compItem.key} className="flex justify-between border border-border/40 p-2.5 rounded bg-background/20">
                              <span className="text-muted-foreground/80">{compItem.label}</span>
                              <div className="text-right">
                                <div className="text-foreground font-semibold">{hasVal ? `${c.value} ${compItem.unit}`.trim() : 'DATA PENDING'}</div>
                                <div className={`text-xs mt-0.5 ${textCol}`}>{c && c.z_score !== undefined ? `Z-SCORE ${c.z_score}` : 'Z-SCORE: PENDING'}</div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Why This Event */}
                    {selectedEpisode.why && (
                      <div>
                        <div className="font-bold text-muted-foreground text-xs tracking-widest border-l-2 border-primary pl-2 mb-3">
                          WHY THIS EVENT
                        </div>
                        <div className="border border-border/40 p-3 rounded bg-background/20 space-y-2">
                          <p className="text-xs text-foreground normal-case leading-relaxed">
                            "{selectedEpisode.why.explanation}"
                          </p>
                          <div className="border-t border-border/20 pt-2 flex justify-between text-xs">
                            <span className="text-muted-foreground">TOP DRIVER:</span>
                            <span className="text-amber-300 font-bold">{formatDriverName(selectedEpisode.why.top_driver)}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Infrastructure Risk */}
                    {selectedEpisode.infrastructure_risks && (
                      <div>
                        <div className="font-bold text-muted-foreground text-xs tracking-widest border-l-2 border-primary pl-2 mb-3">
                          INFRASTRUCTURE RISK
                        </div>
                        <div className="grid gap-2">
                          {Object.entries(selectedEpisode.infrastructure_risks).map(([key, val]: [string, any]) => {
                            let levelColor = 'text-primary'
                            if (val.level === 'HIGH') levelColor = 'text-rose-400 font-bold'
                            else if (val.level === 'MODERATE') levelColor = 'text-amber-300 font-bold'
                            else if (val.level === 'LOW') levelColor = 'text-emerald-400 font-bold'

                            return (
                              <div key={key} className="border border-border/40 p-3 rounded bg-background/20">
                                <div className="flex justify-between font-bold border-b border-border/20 pb-1 mb-1.5">
                                  <span>{key.replace('_', ' ').toUpperCase()}</span>
                                  <span className={levelColor}>{val.level}</span>
                                </div>
                                <p className="text-[8.5px] text-muted-foreground leading-relaxed normal-case select-none">
                                  {val.detail}
                                </p>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-8 border-t border-border/60 pt-4 flex justify-end">
                  <button 
                    onClick={() => setDrawerOpen(false)}
                    className="w-full py-2.5 border border-border hover:border-primary hover:text-primary rounded text-center text-xs uppercase font-bold tracking-widest transition"
                  >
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
