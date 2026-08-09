'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Download, Filter, CalendarDays, ArrowUpRight, BrainCircuit, ShieldAlert, Wind, Satellite, Radio, Zap } from 'lucide-react'
import { GlassCard, Metric, SectionLabel, Shell, StatusPill } from '@/components/site-shell'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getDashboardSummary } from '@/lib/api'

// Static observation window chart data (Aditya-L1 Jul–Aug 2026 window)
const mockTrendData = [
  { date: 'JUL 03', anomalyScore: 0.12, isCandidate: false },
  { date: 'JUL 06', anomalyScore: 0.18, isCandidate: false },
  { date: 'JUL 09', anomalyScore: 0.22, isCandidate: false },
  { date: 'JUL 12', anomalyScore: 0.45, isCandidate: true },
  { date: 'JUL 15', anomalyScore: 0.15, isCandidate: false },
  { date: 'JUL 18', anomalyScore: 0.32, isCandidate: false },
  { date: 'JUL 21', anomalyScore: 0.68, isCandidate: true },
  { date: 'JUL 24', anomalyScore: 0.28, isCandidate: false },
  { date: 'JUL 27', anomalyScore: 0.88, isCandidate: true },
  { date: 'JUL 30', anomalyScore: 0.35, isCandidate: false },
  { date: 'AUG 02', anomalyScore: 0.21, isCandidate: false }
]

const defaultEpisodes = [
  { episode_id: 'EP-2026-0727A', start_time: '2026-07-27 14:10 UTC', duration_minutes: 42, anomaly_points: 38, peak_anomaly_score: 0.88 },
  { episode_id: 'EP-2026-0721B', start_time: '2026-07-21 08:32 UTC', duration_minutes: 72, anomaly_points: 64, peak_anomaly_score: 0.91 },
  { episode_id: 'EP-2026-0712A', start_time: '2026-07-12 19:05 UTC', duration_minutes: 30, anomaly_points: 21, peak_anomaly_score: 0.74 },
  { episode_id: 'EP-2026-0708C', start_time: '2026-07-08 02:40 UTC', duration_minutes: 54, anomaly_points: 41, peak_anomaly_score: 0.65 }
]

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

function AnomalyTrendChart({ data }: { data: any[] }) {
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const dp = payload[0].payload
      return (
        <div className="border border-border/80 bg-popover/90 backdrop-blur-md p-3 rounded font-mono text-xs sm:text-xs space-y-1.5 shadow-md uppercase tracking-wider select-none">
          <div className="flex justify-between gap-4"><span className="text-muted-foreground">DATE</span><span className="text-foreground font-semibold">{dp.date}</span></div>
          <div className="flex justify-between gap-4"><span className="text-muted-foreground">ANOMALY SCORE</span><span className="text-foreground font-semibold">{dp.anomalyScore}</span></div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">CLASSIFICATION</span>
            <span className={dp.isCandidate ? 'text-amber-300 font-bold' : 'text-primary'}>{dp.isCandidate ? 'CANDIDATE EPISODE' : 'BASELINE OBS'}</span>
          </div>
        </div>
      )
    }
    return null
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ top: 15, right: 8, left: -22, bottom: 0 }}>
        <defs>
          <linearGradient id="anomalyFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="date" tick={{ fill: 'var(--muted-foreground)', fontSize: 9, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
        <YAxis domain={[0, 1.0]} tick={{ fill: 'var(--muted-foreground)', fontSize: 9, fontFamily: 'monospace' }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip />} />
        <Area type="monotone" dataKey="anomalyScore" stroke="var(--primary)" fill="url(#anomalyFill)" strokeWidth={2.2} name="ANOMALY SCORE" />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export default function Analytics() {
  const [backendStatus, setBackendStatus] = useState<'ONLINE' | 'OFFLINE'>('OFFLINE')
  const [dataMode, setDataMode] = useState<'LIVE MODE' | 'DEMO MODE'>('DEMO MODE')

  // Metrics — start with static research values, overridden with live counts if available
  const [metrics, setMetrics] = useState({
    totalEvents: 0,
    normalEvents: 0,
    watchEvents: 0,
    warningEvents: 0,
    criticalEvents: 0,
    mlReadyObservations: 162106,
    validPercentage: '99% of valid observations',
    anomaliesDetected: 1622,
    anomalyRate: '1.0% anomaly rate',
    candidateEpisodes: 38,
    episodesDetail: 'selected from 101 detected anomaly episodes'
  })

  // Physical params from live status
  const [physicalParams, setPhysicalParams] = useState<any[]>([
    { name: 'MAGNETIC FIELD BZ', value: 'N/A', zScore: 'N/A', percent: 0 },
    { name: 'PROTON FLUX', value: 'N/A', zScore: 'N/A', percent: 0 },
    { name: 'ALPHA / PROTON RATIO', value: 'N/A', zScore: 'N/A', percent: 0 }
  ])

  // Current SDI for summary strip
  const [currentSdi, setCurrentSdi] = useState<number | null>(null)
  const [currentAlertLevel, setCurrentAlertLevel] = useState<string>('N/A')
  const [currentEventId, setCurrentEventId] = useState<string>('N/A')

  // Episode catalog
  const [episodes, setEpisodes] = useState<any[]>(defaultEpisodes)

  useEffect(() => {
    async function checkBackend() {
      try {
        const summary = await getDashboardSummary()
        const health = summary.health
        if (health && health.status === 'ok') {
          setBackendStatus('ONLINE')
          setDataMode('LIVE MODE')

          // Fetch latest status for physical params
          try {
            const status = summary.status
            if (status) {
              setCurrentSdi(status.sdi_score)
              setCurrentAlertLevel(status.alert_level || 'N/A')
              setCurrentEventId(status.event_id || 'N/A')

              // Map physical params from live status
              const c = status.components || {}
              const bzVal = c.magnetic_field_bz?.value
              const bzZ = c.magnetic_field_bz?.z_score
              const pfVal = c.proton_flux?.value
              const pfZ = c.proton_flux?.z_score
              const apVal = c.alpha_proton_ratio?.value
              const apZ = c.alpha_proton_ratio?.z_score

              // Compute percent bars: normalize z-scores to 0-100 range (capped at z=5)
              const zToPct = (z: number | null) => z != null ? Math.min(100, Math.round(Math.abs(z) / 5 * 100)) : 0

              setPhysicalParams([
                {
                  name: 'MAGNETIC FIELD BZ',
                  value: bzVal != null ? `${bzVal.toFixed(2)} nT` : 'N/A',
                  zScore: bzZ != null ? (bzZ > 0 ? `+${bzZ.toFixed(2)}` : bzZ.toFixed(2)) : 'N/A',
                  percent: zToPct(bzZ)
                },
                {
                  name: 'PROTON FLUX',
                  value: pfVal != null ? String(pfVal) : 'N/A',
                  zScore: pfZ != null ? (pfZ > 0 ? `+${pfZ.toFixed(2)}` : pfZ.toFixed(2)) : 'N/A',
                  percent: zToPct(pfZ)
                },
                {
                  name: 'ALPHA / PROTON RATIO',
                  value: apVal != null ? String(apVal) : 'N/A',
                  zScore: apZ != null ? (apZ > 0 ? `+${apZ.toFixed(2)}` : apZ.toFixed(2)) : 'N/A',
                  percent: zToPct(apZ)
                }
              ])
            }
          } catch { /* non-fatal */ }

          // Fetch history to derive real event counts and episode catalog
          try {
            const hData = summary.history || []
            if (Array.isArray(hData) && hData.length > 0) {
              const total = hData.length
              const normal = hData.filter(h => h.alert_level === 'NORMAL').length
              const watch = hData.filter(h => h.alert_level === 'WATCH').length
              const warning = hData.filter(h => h.alert_level === 'WARNING').length
              const critical = hData.filter(h => h.alert_level === 'CRITICAL').length
              const candidates = watch + warning + critical

              setMetrics(prev => ({
                ...prev,
                totalEvents: total,
                normalEvents: normal,
                watchEvents: watch,
                warningEvents: warning,
                criticalEvents: critical,
                candidateEpisodes: candidates,
                episodesDetail: `${candidates} elevated events from ${total} total records`
              }))

              // Build episode catalog from elevated events
              const elevated = hData
                .filter(h => h.alert_level !== 'NORMAL')
                .map((h, i) => ({
                  episode_id: h.event_id || h._id || `EP-${i + 1}`,
                  start_time: fmtTimestamp(h.timestamp),
                  duration_minutes: h.duration_minutes || 'N/A',
                  anomaly_points: h.anomaly_points ?? 'N/A',
                  peak_anomaly_score: h.sdi_score != null ? +(h.sdi_score / 100).toFixed(3) : 'N/A'
                }))

              if (elevated.length > 0) {
                setEpisodes(elevated.slice(0, 20))
              }
            }
          } catch { /* non-fatal */ }
        }
      } catch {
        setBackendStatus('OFFLINE')
        setDataMode('DEMO MODE')
      }
    }
    checkBackend()
  }, [])

  const handleExport = () => {
    const headers = 'Episode,Start Time,Duration (m),Anomaly Points,Peak Anomaly Score\n'
    const csvContent = episodes.map(ep =>
      `${ep.episode_id},${ep.start_time},${ep.duration_minutes},${ep.anomaly_points},${ep.peak_anomaly_score}`
    ).join('\n')
    const blob = new Blob([headers + csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', 'ALARM_Candidate_Event_Catalog.csv')
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <Shell>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-20 pt-24 sm:pt-28 relative">

        {/* HEADER */}
        <div className="flex flex-col gap-5 border-b border-border/60 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <SectionLabel>Operations / analysis</SectionLabel>
            <h1 className="text-4xl font-semibold tracking-tight">Analytics</h1>
            <p className="mt-2 font-mono text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap select-none">
              <span>HISTORICAL SOLAR-WEATHER ANALYSIS</span>
              <span>·</span>
              <span>JUL 03 — AUG 02 2026</span>
              <span>·</span>
              <span className={`text-xs uppercase font-bold tracking-wider px-2 py-0.5 rounded border select-none ${dataMode === 'LIVE MODE' ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-400' : 'border-amber-400/30 bg-amber-400/5 text-amber-300'}`}>
                ● {dataMode}
              </span>
            </p>
            <div className="mt-1 font-mono text-xs text-muted-foreground/60 uppercase select-none">SOURCE: ADITYA-L1 / ASPEX-SWIS LEVEL-2</div>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1.5 font-mono text-xs uppercase tracking-wider select-none">
            <div className="flex items-center gap-1.5">
              <span className={`size-1.5 rounded-full ${backendStatus === 'ONLINE' ? 'bg-emerald-400 animate-pulse shadow-[0_0_6px_#34d399]' : 'bg-rose-500 shadow-[0_0_6px_#f43f5e]'}`} />
              <span className="text-muted-foreground">BACKEND</span>
              <span className={backendStatus === 'ONLINE' ? 'text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                {backendStatus === 'ONLINE' ? 'ONLINE' : 'OFFLINE'}
              </span>
            </div>
            <button
              onClick={handleExport}
              className="inline-flex items-center justify-center gap-2 rounded-md border border-border px-4 py-2 font-mono text-xs uppercase tracking-widest hover:border-primary hover:text-primary transition"
            >
              <Download className="size-3" /> Export report
            </button>
          </div>
        </div>

        {/* LIVE SDI SUMMARY STRIP (only when backend is online) */}
        {backendStatus === 'ONLINE' && currentSdi !== null && (
          <div className="mt-6 flex flex-wrap gap-4 border border-primary/20 bg-primary/5 rounded-lg p-4 font-mono text-xs uppercase tracking-widest">
            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">LATEST SDI</span>
              <span className="text-2xl font-bold text-foreground">{currentSdi.toFixed(2)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">ALERT LEVEL</span>
              <span className={`text-2xl font-bold ${currentAlertLevel === 'CRITICAL' ? 'text-rose-400' : currentAlertLevel === 'WARNING' || currentAlertLevel === 'WATCH' ? 'text-amber-300' : 'text-emerald-400'}`}>
                {currentAlertLevel}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-muted-foreground">EVENT ID</span>
              <span className="text-sm font-bold text-primary">{currentEventId}</span>
            </div>
            <div className="flex flex-col gap-0.5 ml-auto justify-center">
              <span className="size-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_#34d399] self-end" />
              <span className="text-muted-foreground">LIVE DATA</span>
            </div>
          </div>
        )}

        {/* TOP METRIC CARDS — derived from live history when backend online, otherwise static */}
        <div className="mt-8 grid gap-4 grid-cols-1 sm:grid-cols-3">
          <GlassCard className="p-5 flex flex-col justify-between min-h-[110px]">
            <Metric
              label="ML-READY OBSERVATIONS"
              value={metrics.mlReadyObservations.toLocaleString()}
              detail={metrics.validPercentage}
            />
          </GlassCard>
          <GlassCard className="p-5 flex flex-col justify-between min-h-[110px]">
            <Metric
              label="ANOMALIES DETECTED"
              value={metrics.anomaliesDetected.toLocaleString()}
              detail={metrics.anomalyRate}
            />
          </GlassCard>
          <GlassCard className="p-5 flex flex-col justify-between min-h-[110px]">
            <Metric
              label="CANDIDATE EPISODES"
              value={metrics.candidateEpisodes.toString()}
              detail={metrics.episodesDetail}
            />
          </GlassCard>
        </div>

        {/* LIVE EVENT BREAKDOWN (only when backend online and data available) */}
        {backendStatus === 'ONLINE' && metrics.totalEvents > 0 && (
          <div className="mt-4 grid gap-4 grid-cols-2 sm:grid-cols-4">
            {[
              { label: 'TOTAL RECORDS', value: metrics.totalEvents, color: 'text-foreground' },
              { label: 'WATCH EVENTS', value: metrics.watchEvents, color: 'text-amber-300' },
              { label: 'WARNING EVENTS', value: metrics.warningEvents, color: 'text-orange-400' },
              { label: 'CRITICAL EVENTS', value: metrics.criticalEvents, color: 'text-rose-400' }
            ].map(item => (
              <GlassCard key={item.label} className="p-4 flex flex-col gap-1">
                <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{item.label}</span>
                <span className={`text-3xl font-bold font-mono ${item.color}`}>{item.value}</span>
              </GlassCard>
            ))}
          </div>
        )}

        {/* TREND CHART + PARAMETERS COMPARISON */}
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.25fr_.75fr]">
          <GlassCard className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Solar-wind anomaly activity</div>
                <h2 className="mt-2 text-2xl font-medium">Solar-wind anomaly activity</h2>
                <p className="text-[9.5px] font-mono text-muted-foreground/60 mt-1 select-none">
                  Isolation Forest anomaly detection across the Aditya-L1 SWIS observation window.
                </p>
              </div>
              <button aria-label="Filter trend" className="rounded-md border border-border p-2 hover:border-primary transition">
                <Filter className="size-4" />
              </button>
            </div>
            <div className="mt-5">
              <AnomalyTrendChart data={mockTrendData} />
            </div>
            <div className="flex flex-wrap gap-5 font-mono text-xs text-muted-foreground mt-4 select-none">
              <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-primary" />ANOMALY SCORE</span>
              <span className="flex items-center gap-2"><span className="size-2 rounded-full bg-amber-400" />CANDIDATE EPISODE REGION</span>
            </div>
          </GlassCard>

          <GlassCard className="p-6 flex flex-col justify-between">
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">SDI PARAMETER MATRIX</div>
              <h2 className="mt-2 text-2xl font-medium">PHYSICAL SIGNATURE</h2>
              <p className="text-[9.5px] font-mono text-muted-foreground/60 mt-1 select-none">
                {backendStatus === 'ONLINE' ? 'Live physical measurements from latest event' : 'Physical measurements used to characterize candidate events'}
              </p>
              <div className="mt-4 flex flex-col gap-3.5 select-none font-mono">
                {physicalParams.map((p: any) => (
                  <div key={p.name} className="border border-border/40 p-2.5 rounded bg-background/25">
                    <div className="flex items-end justify-between text-xs border-b border-border/20 pb-1.5 mb-2">
                      <span className="text-muted-foreground font-bold">{p.name}</span>
                      <span className="text-foreground font-extrabold">{p.value}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-primary font-bold">Z-SCORE {p.zScore}</span>
                      <span className="text-muted-foreground/60">OBSERVED DEVIATION</span>
                    </div>
                    <div className="mt-2 h-1 w-full rounded-full bg-muted overflow-hidden">
                      <motion.div
                        className="h-full bg-primary"
                        initial={{ width: 0 }}
                        animate={{ width: `${p.percent}%` }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-6 border-t border-border/60 pt-4 font-mono text-xs text-muted-foreground/60 select-none">
              Statistical baseline window: <span className="text-foreground">Jul 03 to Aug 02, 2026 L2 records.</span>
            </div>
          </GlassCard>
        </div>

        {/* ANALYSIS PIPELINE */}
        <GlassCard className="mt-4 p-6">
          <div className="border-b border-border/40 pb-3 mb-5">
            <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">System Framework</div>
            <h2 className="mt-1 text-2xl font-medium font-mono">ANALYSIS PIPELINE</h2>
          </div>

          <div className="flex flex-col md:flex-row items-center justify-between gap-4 font-mono text-xs uppercase tracking-widest text-center select-none py-3">
            {[
              'ADITYA-L1 SWIS',
              'PREPROCESSING',
              'FEATURE ENGINEERING',
              'ISOLATION FOREST',
              'ANOMALY EPISODES',
              'PHYSICAL CHARACTERIZATION',
              'SDI LAYER'
            ].map((stage, idx, arr) => (
              <div key={stage} className="flex flex-col md:flex-row items-center gap-4 w-full md:w-auto">
                <div className="border border-primary/20 bg-primary/5 px-3 py-2 rounded text-foreground font-bold hover:border-primary/50 transition duration-300 min-w-[130px] shadow-[0_0_8px_rgba(20,184,166,0.03)]">
                  {stage}
                </div>
                {idx < arr.length - 1 && (
                  <span className="text-primary/40 font-extrabold text-sm">
                    <span className="md:hidden">↓</span>
                    <span className="hidden md:inline">→</span>
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="mt-6 border-t border-border/60 pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 font-mono text-xs text-muted-foreground select-none">
            <div className="flex items-center gap-2">
              <span className="size-2 rounded-full bg-amber-400 animate-pulse shadow-[0_0_8px_#f59e0b]" />
              <span>CURRENT STAGE: <span className="text-amber-300 font-bold">PHYSICAL SDI INPUT VALIDATION</span></span>
            </div>
            <span className="text-xs normal-case text-muted-foreground/60 leading-normal max-w-md sm:text-right">
              The final Solar Disturbance Index formula and weighting thresholds are currently undergoing validation models.
            </span>
          </div>
        </GlassCard>

        {/* EVENT CATALOG */}
        <GlassCard className="mt-4 overflow-hidden shadow-[0_0_20px_rgba(0,0,0,0.3)]">
          <div className="flex flex-col gap-4 border-b border-border/60 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Event catalog</div>
              <h2 className="mt-1 text-2xl font-medium">CANDIDATE EVENT CATALOG</h2>
              <p className="text-[9.5px] font-mono text-muted-foreground/60 mt-1 select-none">
                {backendStatus === 'ONLINE' ? `${episodes.length} elevated events from live backend data` : 'Anomaly episodes identified by the A-LARM detection pipeline.'}
              </p>
            </div>
            <div className="flex gap-2 font-mono text-xs uppercase tracking-wider select-none">
              <button className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2">
                <CalendarDays className="size-3 text-primary" /> 03 JUL 2026 → 02 AUG 2026
              </button>
              <button className="rounded-md border border-border p-2 hover:border-primary transition">
                <Filter className="size-3" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left">
              <thead>
                <tr className="border-b border-border/60 font-mono text-xs uppercase tracking-widest text-muted-foreground">
                  <th className="px-6 py-4 font-normal">EPISODE / EVENT ID</th>
                  <th className="px-6 py-4 font-normal">START</th>
                  <th className="px-6 py-4 font-normal">DURATION</th>
                  <th className="px-6 py-4 font-normal">ANOMALY POINTS</th>
                  <th className="px-6 py-4 font-normal">PEAK ANOMALY</th>
                  <th className="px-6 py-4 font-normal" />
                </tr>
              </thead>
              <tbody>
                {episodes.map(ep => (
                  <tr key={ep.episode_id} className="border-b border-border/40 text-sm sm:text-base last:border-0 hover:bg-primary/5 transition duration-300">
                    <td className="px-6 py-4 font-mono text-primary font-bold">{ep.episode_id}</td>
                    <td className="px-6 py-4 font-mono text-sm text-muted-foreground">{ep.start_time}</td>
                    <td className="px-6 py-4 font-mono text-sm text-foreground font-semibold">
                      {ep.duration_minutes !== 'N/A' ? `${ep.duration_minutes} MIN` : 'N/A'}
                    </td>
                    <td className="px-6 py-4 font-mono text-sm text-muted-foreground">{ep.anomaly_points}</td>
                    <td className="px-6 py-4">
                      <StatusPill tone={Number(ep.peak_anomaly_score) > 0.6 ? 'warn' : 'good'}>
                        {ep.peak_anomaly_score} PEAK
                      </StatusPill>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <ArrowUpRight className="ml-auto size-4 text-muted-foreground" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>
    </Shell>
  )
}
