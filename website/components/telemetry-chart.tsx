'use client'

import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface SdiHistoryChartProps {
  data: any[]
  onPointClick?: (episodeId: string) => void
  activeIndex?: number
}

export function SdiHistoryChart({ data = [], onPointClick, activeIndex }: SdiHistoryChartProps) {
  const hasEpisodes = data.some(d => d.episode_id)

  const CustomizedDot = (props: any) => {
    const { cx, cy, payload, index } = props
    const isHighlighted = activeIndex !== undefined 
      ? index === activeIndex
      : index === data.length - 1
    const hasEp = !!payload.episode_id

    let dotColor = 'var(--primary)' // Default cyan/primary
    if (payload.alert_level === 'CRITICAL') dotColor = 'rgb(244, 63, 94)' // red
    else if (payload.alert_level === 'WARNING' || payload.alert_level === 'WATCH') dotColor = 'rgb(245, 158, 11)' // orange/yellow

    if (isHighlighted) {
      return (
        <g key={`dot-${index}`} className={hasEp ? 'cursor-pointer' : ''}>
          {/* Pulsing ring outer */}
          <circle cx={cx} cy={cy} r={8} fill="none" stroke={dotColor} strokeWidth={1.5} className="animate-pulse" />
          <circle cx={cx} cy={cy} r={5} fill={dotColor} stroke="#fff" strokeWidth={1.5} />
        </g>
      )
    }

    return (
      <circle 
        key={`dot-${index}`} 
        cx={cx} 
        cy={cy} 
        r={3} 
        fill={dotColor} 
        stroke="var(--card)" 
        strokeWidth={1} 
        className={hasEp ? 'cursor-pointer' : ''}
      />
    )
  }

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const dataPoint = payload[0].payload
      let levelColor = 'text-primary'
      if (dataPoint.alert_level === 'CRITICAL') levelColor = 'text-rose-400 font-bold'
      else if (dataPoint.alert_level === 'WARNING' || dataPoint.alert_level === 'WATCH') levelColor = 'text-amber-300 font-bold'

      return (
        <div className="border border-border/80 bg-popover/90 backdrop-blur-md p-3 rounded font-mono text-xs sm:text-xs space-y-1.5 shadow-md uppercase tracking-wider select-none">
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">TIME</span>
            <span className="text-foreground font-semibold">{dataPoint.timestamp}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">SDI SCORE</span>
            <span className="text-foreground font-semibold">{dataPoint.sdi_score}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">ALERT LEVEL</span>
            <span className={levelColor}>{dataPoint.alert_level}</span>
          </div>
          {dataPoint.episode_id && (
            <div className="border-t border-border/20 pt-1 text-center text-[11px] text-primary/70 font-semibold animate-pulse mt-1">
              CLICK FOR DETAILS
            </div>
          )}
        </div>
      )
    }
    return null
  }

  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart 
        data={data} 
        margin={{ top: 15, right: 8, left: -16, bottom: 0 }}
        onClick={(state: any) => {
          if (onPointClick && state && state.activePayload && state.activePayload.length) {
            const clickedPoint = state.activePayload[0].payload
            if (clickedPoint && clickedPoint.episode_id) {
              onPointClick(clickedPoint.episode_id)
            }
          }
        }}
        className={hasEpisodes ? 'cursor-pointer' : ''}
      >
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
        <XAxis 
          dataKey="timestamp" 
          tick={{ fill: 'var(--muted-foreground)', fontSize: 9, fontFamily: 'monospace' }} 
          axisLine={false} 
          tickLine={false} 
        />
        <YAxis 
          domain={[0, 100]} 
          tick={{ fill: 'var(--muted-foreground)', fontSize: 9, fontFamily: 'monospace' }} 
          axisLine={false} 
          tickLine={false} 
        />
        <Tooltip content={<CustomTooltip />} />
        <Line 
          type="monotone" 
          dataKey="sdi_score" 
          stroke="var(--primary)" 
          strokeWidth={2.2} 
          dot={<CustomizedDot />}
          activeDot={false}
          name="SDI Score" 
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

// Keeping fallback components for safety
const baseData = [{ t: '00:00', flux: 42, density: 5.1, speed: 412 }, { t: '04:00', flux: 45, density: 5.8, speed: 428 }, { t: '08:00', flux: 51, density: 7.2, speed: 446 }, { t: '12:00', flux: 49, density: 6.4, speed: 439 }, { t: '16:00', flux: 58, density: 8.1, speed: 471 }, { t: '20:00', flux: 63, density: 9.4, speed: 486 }, { t: '24:00', flux: 61, density: 8.7, speed: 479 }]

export function TelemetryChart({ compact = false }: { compact?: boolean }) {
  return <ResponsiveContainer width="100%" height={compact ? 180 : 280}><AreaChart data={baseData} margin={{ top: 10, right: 4, left: -20, bottom: 0 }}><defs><linearGradient id="fluxFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} /><stop offset="100%" stopColor="var(--primary)" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="t" tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontFamily: 'monospace', fontSize: 11 }} /><Area type="monotone" dataKey="flux" stroke="var(--primary)" fill="url(#fluxFill)" strokeWidth={2} name="Particle flux" /><Line type="monotone" dataKey="speed" stroke="var(--chart-2)" strokeWidth={1.5} dot={false} name="Wind speed" /></AreaChart></ResponsiveContainer>
}

export function SdiTrendChart() {
  const trend = [{ date: 'JAN 06', sdi: 28, kp: 3 }, { date: 'JAN 08', sdi: 34, kp: 4 }, { date: 'JAN 10', sdi: 31, kp: 3 }, { date: 'JAN 12', sdi: 47, kp: 5 }, { date: 'JAN 14', sdi: 42, kp: 4 }, { date: 'JAN 16', sdi: 68, kp: 7 }, { date: 'JAN 18', sdi: 56, kp: 6 }, { date: 'JAN 20', sdi: 72, font: 8 }]
  return <ResponsiveContainer width="100%" height={280}><LineChart data={trend} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}><CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} /><XAxis dataKey="date" tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} /><YAxis domain={[0, 100]} tick={{ fill: 'var(--muted-foreground)', fontSize: 10, fontFamily: 'monospace' }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontFamily: 'monospace', fontSize: 11 }} /><Line type="monotone" dataKey="sdi" stroke="var(--primary)" strokeWidth={2.5} dot={{ r: 3, fill: 'var(--primary)' }} name="SDI" /><Line type="monotone" dataKey="kp" stroke="var(--chart-3)" strokeWidth={1.5} dot={false} name="Kp index" /></LineChart></ResponsiveContainer>
}
