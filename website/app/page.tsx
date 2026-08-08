'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, BarChart3, BrainCircuit, ShieldCheck, Satellite, Globe2, Radio, ChevronDown, Zap, Navigation } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { GlassCard, SectionLabel, Shell } from '@/components/site-shell'

const features = [
  { 
    title: 'DETECT EARLY', 
    text: 'Identify unusual solar-wind behavior before it becomes an operational concern.' 
  },
  { 
    title: 'EXPLAIN THE SIGNAL', 
    text: 'Expose the physical parameters behind a candidate event instead of presenting an unexplained score.' 
  },
  { 
    title: 'TRANSLATE TO IMPACT', 
    text: 'Connect space-weather disturbances to infrastructure categories such as GNSS, HF radio, power grids and satellites.' 
  }
]

const pipelineSteps = [
  {
    num: '01',
    title: 'OBSERVE',
    desc: 'Aditya-L1 SWIS / ASPEX Level-2 telemetry',
  },
  {
    num: '02',
    title: 'DETECT',
    desc: 'Isolation Forest identifies unusual solar-wind behavior',
  },
  {
    num: '03',
    title: 'GROUP',
    desc: "Nearby anomalies are grouped into candidate event episodes",
  },
  {
    num: '04',
    title: 'CHARACTERIZE',
    desc: 'Proton flux, α/proton ratio and magnetic-field Bz provide physical context',
  },
  {
    num: '05',
    title: 'SCORE',
    desc: 'The physical signals feed the Solar Disturbance Index layer',
  },
  {
    num: '06',
    title: 'PROTECT',
    desc: 'The resulting event intelligence is translated into infrastructure-specific risk',
  }
]

function AnimatedMetric({ label, value, detail, tooltip }: { label: string; value: string; detail: string; tooltip: string }) {
  const [displayValue, setDisplayValue] = useState('')
  const [hasAnimated, setHasAnimated] = useState(false)
  const elementRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated) {
          setHasAnimated(true)
          triggerAnimation()
        }
      },
      { threshold: 0.1 }
    )

    if (elementRef.current) {
      observer.observe(elementRef.current)
    }

    return () => observer.disconnect()
  }, [value, hasAnimated])

  const triggerAnimation = () => {
    const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) {
      setDisplayValue(value)
      return
    }

    if (value === 'DEMO MODE') {
      const target = 'DEMO MODE'
      const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#@$%'
      let iterations = 0
      const interval = setInterval(() => {
        setDisplayValue(
          target
            .split('')
            .map((char, index) => {
              if (index < iterations) {
                return target[index]
              }
              return chars[Math.floor(Math.random() * chars.length)]
            })
            .join('')
        )
        if (iterations >= target.length) {
          clearInterval(interval)
        }
        iterations += 1/3
      }, 40)
    } else {
      setDisplayValue(value)
    }
  }

  useEffect(() => {
    if (!hasAnimated) {
      setDisplayValue(value)
    }
  }, [value, hasAnimated])

  return (
    <div ref={elementRef} className="group relative cursor-help">
      <div className="font-mono text-xs sm:text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-foreground min-h-[32px]">{displayValue}</div>
      <div className="mt-1 font-mono text-xs sm:text-xs text-primary">{detail}</div>
      
      {/* HUD Info Tooltip */}
      <div className="absolute bottom-full left-0 mb-2 hidden group-hover:block z-30 bg-background/95 border border-primary/40 px-2.5 py-1.5 rounded font-mono text-xs sm:text-xs text-primary uppercase tracking-wider max-w-[180px] shadow-[0_0_12px_rgba(20,184,166,0.15)] leading-normal backdrop-blur-sm">
        {tooltip}
      </div>
    </div>
  )
}

function AnimatedStat({ label, value, prefix = '', suffix = '' }: { label: string; value: number; prefix?: string; suffix?: string }) {
  const [displayValue, setDisplayValue] = useState(0)
  const [hasAnimated, setHasAnimated] = useState(false)
  const elementRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !hasAnimated) {
          setHasAnimated(true)
          triggerCountUp()
        }
      },
      { threshold: 0.1 }
    )

    if (elementRef.current) {
      observer.observe(elementRef.current)
    }

    return () => observer.disconnect()
  }, [value, hasAnimated])

  const triggerCountUp = () => {
    const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) {
      setDisplayValue(value)
      return
    }

    const duration = 1500
    const startTime = performance.now()

    const animate = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      const easeProgress = progress * (2 - progress)
      setDisplayValue(Math.floor(easeProgress * value))

      if (progress < 1) {
        requestAnimationFrame(animate)
      } else {
        setDisplayValue(value)
      }
    }
    requestAnimationFrame(animate)
  }

  return (
    <div ref={elementRef} className="border border-border/50 bg-card/20 p-5 rounded-lg text-center select-none min-h-[110px] flex flex-col justify-center transition-all duration-300 hover:border-primary/40">
      <div className="text-3xl font-bold tracking-tight text-foreground font-mono">
        {prefix}{displayValue.toLocaleString()}{suffix}
      </div>
      <div className="mt-2 font-mono text-xs sm:text-xs uppercase tracking-wider text-muted-foreground leading-normal">
        {label}
      </div>
    </div>
  )
}

function StatsAndTimeline() {
  return (
    <div className="space-y-6">
      {/* Main stats counters */}
      <div className="grid grid-cols-3 gap-4 border-t border-border/70 pt-5">
        <AnimatedMetric 
          label="L1 OBSERVATION POINT" 
          value="~1.5M km" 
          detail="~1.5M km upstream" 
          tooltip="Upstream observation point"
        />
        <AnimatedMetric 
          label="DATA SIGNALS" 
          value="04 SWIS" 
          detail="SWIS parameters monitoring" 
          tooltip="Solar Wind Speed • Density • Temperature • Proton Flux"
        />
        <AnimatedMetric 
          label="SYSTEM STATE" 
          value="DEMO MODE" 
          detail="Telemetry pipeline online" 
          tooltip="Telemetry pipeline ready in demo mode"
        />
      </div>

      {/* Illustrative Mission Warning Timeline */}
      <div className="border-t border-border/40 pt-5 select-none">
        <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.2em] text-muted-foreground/60 mb-3">
          <span>Mission Warning Timeline</span>
          <span>DEMO TIMELINE • ESTIMATED TRANSIT</span>
        </div>
        <div className="relative flex items-center justify-between px-2">
          {/* Connector Track */}
          <div className="absolute left-4 right-4 top-1.5 h-[1px] bg-gradient-to-r from-amber-400/20 via-primary/30 to-sky-300/20" />
          
          {[
            { time: 'T−60 MIN', label: 'OBSERVE' },
            { time: 'T−45 MIN', label: 'DETECT' },
            { time: 'T−30 MIN', label: 'SDI EVAL' },
            { time: 'T−15 MIN', label: 'RISK MAP' },
            { time: 'T−00', label: 'WARNING' }
          ].map((item, i) => (
            <div key={item.time} className="relative z-10 flex flex-col items-center">
              <div className={`size-2.5 rounded-full border border-background flex items-center justify-center ${
                i === 0 ? 'bg-amber-400 shadow-[0_0_6px_#f59e0b]' :
                i === 4 ? 'bg-sky-400 shadow-[0_0_6px_#0ea5e9]' :
                'bg-primary shadow-[0_0_6px_var(--primary)]'
              }`} />
              <span className="mt-1 font-mono text-[6.5px] sm:text-[11px] font-semibold text-foreground tracking-wider">{item.time}</span>
              <span className="font-mono text-[5.5px] text-muted-foreground/75 tracking-wider mt-0.5">{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function InitializationOverlay({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState(0)
  
  useEffect(() => {
    const timers = [
      setTimeout(() => setStep(1), 600),
      setTimeout(() => setStep(2), 1200),
      setTimeout(() => setStep(3), 1800),
      setTimeout(() => setStep(4), 2400),
      setTimeout(() => setStep(5), 3000),
      setTimeout(() => setStep(6), 3600),
      setTimeout(() => setStep(7), 4200),
      setTimeout(() => onComplete(), 5400)
    ]
    return () => timers.forEach(clearTimeout)
  }, [onComplete])

  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }} 
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-[#0b0f19] flex flex-col justify-between p-8 sm:p-16 select-none font-mono text-xs sm:text-sm uppercase tracking-widest text-foreground"
    >
      <div className="absolute inset-0 opacity-[0.03] [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:40px_40px] pointer-events-none" />

      {/* Grid Scan Line overlay */}
      <motion.div
        animate={{ y: ['-10%', '110%'] }}
        transition={{ repeat: Infinity, duration: 4, ease: 'linear' }}
        className="absolute inset-x-0 h-[1.5px] bg-primary/20 pointer-events-none z-10 opacity-60"
      />

      <div className="flex items-center justify-between border-b border-border/20 pb-4">
        <span className="text-muted-foreground text-xs sm:text-xs">SYSTEM INITIALIZATION MODULE</span>
        <span className="text-primary/70 animate-pulse text-xs sm:text-xs">SYS_INIT_v1.6.3</span>
      </div>

      {step < 7 ? (
        <div className="max-w-md mx-auto w-full flex flex-col gap-6 my-auto text-left pl-4 border-l border-primary/20 py-4">
          <div className="font-bold text-foreground tracking-[0.25em] text-sm sm:text-base flex items-center justify-between">
            <span>A-LARM <span className="text-primary">/</span> MISSION CONTROL</span>
            <span className="text-[11px] text-amber-400 font-bold border border-amber-400/30 px-1.5 py-0.5 rounded bg-amber-400/5 select-none">DEMO MODE</span>
          </div>

          <div className="transition-opacity duration-300 text-muted-foreground">
            INITIALIZING OPERATIONS CONSOLE...
          </div>

          {step >= 2 && (
            <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1">
              <span className="text-muted-foreground">DATA PIPELINE</span>
              <span className="text-primary font-semibold flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
                READY
              </span>
            </motion.div>
          )}

          {step >= 3 && (
            <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1">
              <span className="text-muted-foreground">ANOMALY ENGINE</span>
              <span className="text-primary font-semibold flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
                READY
              </span>
            </motion.div>
          )}

          {step >= 4 && (
            <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1">
              <span className="text-muted-foreground">PHYSICAL SIGNATURE</span>
              <span className="text-primary font-semibold flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
                READY
              </span>
            </motion.div>
          )}

          {step >= 5 && (
            <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1">
              <span className="text-muted-foreground">SDI ENGINE</span>
              <span className="text-primary font-semibold flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
                READY
              </span>
            </motion.div>
          )}

          {step >= 6 && (
            <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-1 mt-2">
              <span className="text-muted-foreground">MISSION CONTROL</span>
              <span className="text-emerald-400 font-semibold flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#10b981]" />
                ONLINE
              </span>
            </motion.div>
          )}
        </div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }} 
          animate={{ opacity: 1, scale: 1 }} 
          className="flex flex-col items-center justify-center my-auto text-center gap-4"
        >
          <div className="text-xs text-primary/75 tracking-[0.3em] font-semibold animate-pulse">A-LARM / OPS</div>
          <h2 className="text-4xl font-bold tracking-[0.2em] text-foreground">MISSION CONTROL</h2>
          <div className="border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 rounded font-semibold text-emerald-400 text-sm tracking-widest flex items-center gap-2 select-none">
            <span className="size-2 rounded-full bg-emerald-400 animate-ping" />
            SYSTEM READY
          </div>
          <div className="text-xs text-muted-foreground/60">ESTABLISHING DEMO INTERFACE SECURE TUNNEL...</div>
        </motion.div>
      )}

      <div className="flex flex-col gap-2 w-full border-t border-border/20 pt-4">
        <div className="flex justify-between text-xs sm:text-xs text-muted-foreground">
          <span>INITIALIZING INTERPLANETARY STREAM</span>
          <span>{Math.min(Math.round((step / 7) * 100), 100)}%</span>
        </div>
        <div className="h-1 w-full bg-muted/20 rounded-full overflow-hidden">
          <motion.div 
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 4.8, ease: 'linear' }}
            className="h-full bg-primary"
          />
        </div>
      </div>
    </motion.div>
  )
}

export default function Home() {
  const router = useRouter()
  const [isInitializing, setIsInitializing] = useState(false)

  // Telemetry HUD state simulation variables
  const [hudWind, setHudWind] = useState(428)
  const [hudFlux, setHudFlux] = useState(450)
  const [hudBz, setHudBz] = useState(-12.3)
  const [hudRatio, setHudRatio] = useState(0.045)

  // Simulated Micro-Events state
  const [eventLog, setEventLog] = useState('SYSTEM NOMINAL')
  const [eventStatus, setEventStatus] = useState('NORMAL') // 'NORMAL' | 'ALERT' | 'ANALYZING'

  useEffect(() => {
    const timer = setInterval(() => {
      setHudWind(prev => +(prev + (Math.random() - 0.5) * 4).toFixed(0))
      setHudFlux(prev => +(prev + (Math.random() - 0.5) * 6).toFixed(0))
      setHudBz(prev => +(prev + (Math.random() - 0.5) * 0.4).toFixed(1))
      setHudRatio(prev => +(prev + (Math.random() - 0.5) * 0.002).toFixed(3))
    }, 2500)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const triggerEvent = () => {
      setEventLog('SOLAR WIND VARIATION DETECTED')
      setEventStatus('ALERT')
      
      setTimeout(() => {
        setEventLog('ANALYZING TELEMETRY...')
        setEventStatus('ANALYZING')
        
        setTimeout(() => {
          setEventLog('CANDIDATE EVENT')
          setEventStatus('NORMAL')
        }, 3000)
      }, 3000)
    }

    const interval = setInterval(triggerEvent, 12000)
    return () => clearInterval(interval)
  }, [])

  const handleEnterMissionControl = (e: React.MouseEvent) => {
    e.preventDefault()
    setIsInitializing(true)
  }

  const handleInitializationComplete = useCallback(() => {
    router.replace('/mission-control')
  }, [router])

  return (
    <Shell>
      <AnimatePresence>
        {isInitializing && (
          <InitializationOverlay onComplete={handleInitializationComplete} />
        )}
      </AnimatePresence>

      {/* Hero Section */}
      <section className="relative flex min-h-[700px] items-center overflow-hidden border-b border-border/60 pt-16">
        {/* Background Grid */}
        <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(var(--border)_1px,transparent_1px),linear-gradient(90deg,var(--border)_1px,transparent_1px)] [background-size:80px_80px] [mask-image:linear-gradient(to_bottom,black,transparent_80%)]" />
        
        {/* Background star/particle field with subtle movement */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
          {[...Array(12)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute rounded-full bg-foreground"
              style={{
                width: i % 3 === 0 ? '2px' : '1px',
                height: i % 3 === 0 ? '2px' : '1px',
                left: `${(i * 17) % 100}%`,
                top: `${(i * 23) % 100}%`,
                opacity: 0.2 + ((i * 0.1) % 0.6),
              }}
              animate={{
                y: [0, -12, 0],
                opacity: [0.2, 0.7, 0.2],
              }}
              transition={{
                duration: 8 + (i * 2),
                repeat: Infinity,
                ease: "easeInOut",
                delay: i * 0.5,
              }}
            />
          ))}
        </div>

        <div className="absolute right-[8%] top-28 size-80 rounded-full bg-primary/10 blur-3xl animate-pulse duration-[8000ms]" />
        
        <div className="relative mx-auto grid w-full max-w-7xl gap-12 px-5 py-12 lg:py-16 lg:grid-cols-[46fr_54fr] lg:items-start lg:px-8">
          {/* Left Column (Text & on-desktop Stats/Timeline) */}
          <div className="flex flex-col">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .7 }}>
              <div className="mb-6 flex items-center gap-3 font-mono text-xs uppercase tracking-[0.22em] text-primary">
                <span className="size-2 rounded-full bg-primary shadow-[0_0_18px_var(--primary)]" />
                Early warning for a changing Sun
              </div>
              <h1 className="max-w-3xl text-balance text-4xl sm:text-6xl lg:text-7xl font-semibold leading-[1.02] sm:leading-[.98] tracking-[-0.055em] text-foreground">
                From L1 space-weather telemetry<br /><span className="text-primary">to actionable early warnings.</span>
              </h1>
              <p className="mt-6 max-w-xl text-pretty text-lg leading-7 text-muted-foreground">
                A-LARM processes upstream space-weather observations from Aditya-L1 and turns detected anomalies and physical signatures into explainable event intelligence for infrastructure operators.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button onClick={handleEnterMissionControl} className="group inline-flex items-center gap-3 rounded-md bg-primary px-5 py-3 font-mono text-sm uppercase tracking-widest text-primary-foreground transition-transform hover:-translate-y-0.5 cursor-pointer z-10">
                  Enter mission control <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </button>
                <Link href="/analytics" className="font-mono text-sm uppercase tracking-widest text-muted-foreground hover:text-foreground z-10">
                  View Analytics <span className="ml-2">↗</span>
                </Link>
              </div>
            </motion.div>

            {/* Desktop Statistics Row & Timeline Wrapper */}
            <div className="hidden lg:block mt-8">
              <StatsAndTimeline />
            </div>
          </div>

          {/* Right Column (Hero Visualization Panel) */}
          <div className="flex flex-col items-center">
            <div className="relative flex min-h-[350px] sm:min-h-[390px] lg:min-h-[440px] w-full items-center justify-center border border-border/40 rounded-xl bg-card/10 p-4" aria-label="Illustration showing solar wind travelling from the Sun through Aditya-L1 toward Earth">
              <style dangerouslySetInnerHTML={{ __html: `
                @keyframes solarWindParticle {
                  0% {
                    left: 20%;
                    opacity: 0;
                    transform: translate(-50%, -50%) scale(0.5);
                    background-color: rgb(245, 158, 11);
                    box-shadow: 0 0 6px rgb(245, 158, 11);
                  }
                  10% { opacity: 0.8; }
                  45% {
                    background-color: rgb(245, 158, 11);
                    box-shadow: 0 0 6px rgb(245, 158, 11);
                  }
                  50% {
                    left: 50%;
                    opacity: 1;
                    transform: translate(-50%, -50%) scale(1.1);
                    background-color: rgb(20, 184, 166);
                    box-shadow: 0 0 12px rgb(20, 184, 166);
                  }
                  55% {
                    background-color: rgb(14, 165, 233);
                    box-shadow: 0 0 6px rgb(14, 165, 233);
                  }
                  90% { opacity: 0.7; }
                  100% {
                    left: 80%;
                    opacity: 0;
                    transform: translate(-50%, -50%) scale(0.5);
                    background-color: rgb(14, 165, 233);
                    box-shadow: 0 0 6px rgb(14, 165, 233);
                  }
                }

                @keyframes adityaPulse {
                  0%, 100% {
                    transform: scale(1);
                  }
                  50% {
                    transform: scale(1.05);
                  }
                }
              ` }} />

              {/* Floating Telemetry HUD - Positioned left and top, compact padding */}
              <div className="absolute left-2.5 top-2.5 border border-primary/20 bg-background/95 p-1.5 sm:p-2 rounded font-mono text-[10px] sm:text-[11px] uppercase tracking-wider w-[105px] sm:w-[125px] text-left select-none backdrop-blur-sm z-20 shadow-[0_0_12px_rgba(0,0,0,0.5)]">
                <div className="text-primary/70 font-semibold mb-1 flex items-center justify-between border-b border-primary/10 pb-0.5">
                  <span className="text-[11px]">HUD MONITOR</span>
                  <span className="text-[7px] text-muted-foreground/60">DEMO</span>
                </div>
                <div className="space-y-0.5 text-muted-foreground">
                  <div className="flex justify-between items-baseline"><span className="text-[10px]">WIND:</span> <span className="text-foreground font-semibold text-xs">{hudWind} km/s</span></div>
                  <div className="flex justify-between items-baseline"><span className="text-[10px]">FLUX:</span> <span className="text-foreground font-semibold text-xs">{hudFlux}</span></div>
                  <div className="flex justify-between items-baseline"><span className="text-[10px]">Bz:</span> <span className="text-foreground font-semibold text-xs">{hudBz} nT</span></div>
                  <div className="flex justify-between items-baseline"><span className="text-[10px]">α / p:</span> <span className="text-foreground font-semibold text-xs">{hudRatio}</span></div>
                </div>
                <div className="mt-1 text-[7px] text-muted-foreground/50 border-t border-primary/10 pt-0.5 text-center font-bold">
                  DEMO TELEMETRY
                </div>
              </div>

              {/* Floating Micro-Event notification - Positioned right and top, limited max-width */}
              <div className="absolute right-2.5 top-2.5 border border-primary/20 bg-background/95 p-1.5 sm:p-2 rounded font-mono text-[11px] sm:text-xs uppercase tracking-wider max-w-[100px] sm:max-w-[145px] text-right select-none backdrop-blur-sm z-20 shadow-[0_0_12px_rgba(0,0,0,0.5)]">
                <div className="flex items-center gap-1.5 justify-end mb-1 border-b border-primary/10 pb-0.5">
                  <span className="text-[5px] text-muted-foreground/60">EVENT</span>
                  <span className={`size-1 rounded-full ${
                    eventStatus === 'ALERT' ? 'bg-amber-400 animate-pulse shadow-[0_0_8px_#f59e0b]' :
                    eventStatus === 'ANALYZING' ? 'bg-sky-400 animate-pulse shadow-[0_0_8px_#0ea5e9]' :
                    'bg-primary'
                  }`} />
                </div>
                <div className={`font-semibold tracking-wide truncate ${
                  eventStatus === 'ALERT' ? 'text-amber-300' :
                  eventStatus === 'ANALYZING' ? 'text-sky-300' :
                  'text-muted-foreground'
                }`}>
                  {eventLog}
                </div>
              </div>

              {/* Bottom Status Area - Placed cleanly in bottom-right corner to prevent overlaps */}
              <div className="absolute right-2.5 bottom-2.5 flex flex-col items-end gap-0.5 text-[6.5px] sm:text-[11px] font-mono uppercase tracking-widest text-muted-foreground select-none pointer-events-none z-20">
                <span className="flex items-center gap-1"><span className="size-1 rounded-full bg-primary animate-pulse" /> TELEMETRY LINK: SWIS</span>
                <span className="flex items-center gap-1"><span className="size-1 rounded-full bg-primary" /> DEMO TELEMETRY READY</span>
              </div>

              {/* Horizontal scanning grid line */}
              <motion.div
                animate={{ y: ['-10%', '110%'] }}
                transition={{ repeat: Infinity, duration: 8, ease: 'linear' }}
                className="absolute inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-primary/10 to-transparent pointer-events-none z-10"
              />

              {/* Solar flares/particles emerging from Sun */}
              {[...Array(4)].map((_, i) => (
                <motion.div
                  key={`flare-${i}`}
                  className="absolute rounded-full bg-amber-400 shadow-[0_0_6px_#f59e0b] pointer-events-none"
                  style={{
                    width: '3px',
                    height: '3px',
                    left: '18%',
                    top: '50%',
                  }}
                  animate={{
                    x: [0, (i % 2 === 0 ? 32 : -32) + (Math.random() - 0.5) * 12],
                    y: [0, (i < 2 ? 42 : -42) + (Math.random() - 0.5) * 12],
                    opacity: [0.85, 0],
                    scale: [1, 0.4]
                  }}
                  transition={{
                    duration: 2.8 + i * 0.4,
                    repeat: Infinity,
                    ease: "easeOut",
                    delay: i * 0.7
                  }}
                />
              ))}

              <div className="absolute size-32 sm:size-48 lg:size-60 rounded-full bg-amber-300/10 blur-2xl left-[18%] top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none" />

              {/* Sun Radar Scanning Glow */}
              <motion.div 
                animate={{ scale: [1, 1.35], opacity: [0.35, 0] }}
                transition={{ repeat: Infinity, duration: 6, ease: "linear" }}
                className="absolute left-[18%] top-1/2 -translate-x-1/2 -translate-y-1/2 size-24 sm:size-32 lg:size-46 rounded-full border border-amber-300/30 bg-transparent pointer-events-none"
              />

              {/* Subtle Cyan Glow around L1 */}
              <div className="absolute left-[50%] top-1/2 -translate-x-1/2 -translate-y-1/2 size-20 rounded-full bg-primary/5 blur-xl pointer-events-none" />

              {/* Cool Blue Glow around Earth */}
              <div className="absolute left-[82%] top-1/2 -translate-x-1/2 -translate-y-1/2 size-20 sm:size-28 lg:size-36 rounded-full bg-sky-400/5 blur-2xl pointer-events-none" />

              <div className="absolute left-[18%] right-[18%] top-1/2 h-px bg-gradient-to-r from-amber-300/20 via-primary/30 to-sky-300/20 -translate-y-1/2 pointer-events-none" />

              <div className="absolute left-[34%] top-1/2 -translate-y-1/2 -translate-x-1/2 font-mono text-xs text-amber-300/30 select-none pointer-events-none">→</div>
              <div className="absolute left-[66%] top-1/2 -translate-y-1/2 -translate-x-1/2 font-mono text-xs text-primary/30 select-none pointer-events-none">→</div>

              {/* Spatial labels - Positions optimized vertically to prevent overlap */}
              <div className="absolute left-[50%] top-[22%] -translate-x-1/2 font-mono text-[6.5px] sm:text-[11px] uppercase tracking-[0.18em] text-primary/55 pointer-events-none select-none">
                [ L1 OBSERVATION POINT ]
              </div>
              <div className="absolute left-[82%] top-[22%] -translate-x-1/2 font-mono text-[6.5px] sm:text-[11px] uppercase tracking-[0.18em] text-sky-200/55 pointer-events-none select-none">
                [ EARTH IMPACT ZONE ]
              </div>
              <div className="absolute left-[34%] top-[64%] -translate-x-1/2 font-mono text-[11px] sm:text-xs uppercase tracking-[0.2em] text-amber-300/45 pointer-events-none select-none">
                Solar Wind Telemetry
              </div>

              {/* Staggered particle solar wind stream */}
              <div className="absolute inset-0 pointer-events-none">
                {[...Array(20)].map((_, idx) => (
                  <div 
                    key={`wind-${idx}`}
                    className="absolute rounded-full"
                    style={{
                      width: idx % 2 === 0 ? '3px' : '4px',
                      height: idx % 2 === 0 ? '3px' : '4px',
                      top: `calc(50% + ${(idx - 10) * 1.5}px)`,
                      animation: `solarWindParticle ${3.5 + (idx % 3)}s infinite linear`,
                      animationDelay: `${idx * 0.4}s`
                    }}
                  />
                ))}
              </div>

              {/* Sun Central Body (3D) */}
              <motion.div 
                animate={{ scale: [1, 1.01, 1] }} 
                transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut' }} 
                className="absolute left-[18%] top-1/2 -translate-x-1/2 -translate-y-1/2 flex size-24 sm:size-32 lg:size-46 items-center justify-center rounded-full shadow-[0_0_50px_rgba(245,158,11,.1),inset_-10px_-10px_20px_rgba(0,0,0,0.8)] overflow-hidden bg-amber-500/10"
              >
                {/* Real Solar Texture */}
                <img src="/solar.png" alt="3D Sun" className="absolute inset-0 w-full h-full object-cover mix-blend-screen opacity-90 animate-[spin_120s_linear_infinite]" />
                {/* Surface activity overlay and volumetric depth */}
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,transparent_0%,rgba(0,0,0,0.6)_80%,#000_100%)] mix-blend-overlay pointer-events-none" />
                <div className="absolute inset-0 border border-dashed border-amber-400/20 rounded-full animate-[spin_60s_linear_infinite]" />
                <span className="font-mono text-[10px] sm:text-xs uppercase tracking-widest text-white/90 z-10 select-none shadow-black drop-shadow-md bg-black/30 px-2 py-0.5 rounded">Sun</span>
              </motion.div>

              {/* Aditya-L1 Center (3D) */}
              <div className="absolute left-[50%] top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                <div className="absolute -inset-5 sm:-inset-7 rounded-full border border-primary/10 border-dashed animate-[spin_40s_linear_infinite] pointer-events-none" />
                <span className="mb-1 sm:mb-2 font-mono text-[6.5px] sm:text-[11px] uppercase tracking-[0.15em] text-primary/60 select-none">SWIS / TELEMETRY</span>
                <div 
                  className="relative flex size-10 sm:size-12 lg:size-16 items-center justify-center rounded-full"
                  style={{
                    animation: 'adityaPulse 2s infinite ease-in-out',
                    animationDelay: '1s'
                  }}
                >
                  {/* 3D Satellite CSS Composite */}
                  <div className="relative flex items-center justify-center w-full h-full transform hover:scale-110 transition-transform">
                    {/* Solar panels */}
                    <div className="absolute w-full h-[6px] sm:h-[8px] bg-sky-900 rounded-sm shadow-[inset_0_1px_2px_rgba(255,255,255,0.4)]" />
                    {/* Solar panel grid lines */}
                    <div className="absolute w-full h-[6px] sm:h-[8px] bg-[linear-gradient(90deg,rgba(0,0,0,0.5)_1px,transparent_1px)] bg-[size:4px_100%] rounded-sm" />
                    {/* Main bus */}
                    <div className="absolute w-[12px] h-[16px] sm:w-[16px] sm:h-[20px] bg-gradient-to-br from-slate-200 via-slate-400 to-slate-700 rounded-sm shadow-[inset_-2px_-2px_4px_rgba(0,0,0,0.5),0_0_10px_rgba(20,184,166,0.3)] z-10" />
                    {/* Antenna */}
                    <div className="absolute bottom-[100%] w-[1px] h-[8px] bg-slate-300" />
                    <div className="absolute bottom-[100%] mb-[6px] size-1.5 rounded-full bg-primary shadow-[0_0_4px_var(--primary)]" />
                  </div>
                </div>
                <span className="mt-2 sm:mt-3 font-mono text-xs sm:text-xs uppercase tracking-wider text-primary font-medium select-none">Aditya-L1</span>
              </div>

              {/* Earth (3D) */}
              <div className="absolute left-[82%] top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 sm:gap-2">
                {/* Faint Orbit Ring */}
                <div className="absolute size-20 sm:size-24 lg:size-36 border border-sky-300/15 rounded-full pointer-events-none animate-[spin_50s_linear_infinite]" />
                
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 80, ease: "linear" }}
                  className="flex size-14 sm:size-18 lg:size-28 items-center justify-center rounded-full shadow-[0_0_20px_rgba(14,165,233,.15),inset_-8px_-8px_16px_rgba(0,0,0,0.9),inset_4px_4px_10px_rgba(255,255,255,0.1)] relative overflow-hidden"
                  style={{
                    background: 'radial-gradient(circle at 35% 35%, #0ea5e9 0%, #0369a1 40%, #082f49 70%, #000000 100%)'
                  }}
                >
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(14,165,233,0.15)_0%,transparent_75%)] pointer-events-none" />
                  
                  {/* SVG Lat/Long lines */}
                  <svg className="absolute inset-0 size-full stroke-sky-300/30 stroke-[0.5] fill-none pointer-events-none" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="48" stroke="rgba(255,255,255,0.1)" />
                    <path d="M 50 2 M 50 98 A 48 48 0 0 0 50 2" />
                    <path d="M 50 2 M 50 98 A 25 48 0 0 0 50 2" />
                    <path d="M 50 2 M 50 98 A 25 48 0 0 1 50 2" />
                    <path d="M 2 50 Q 50 25 98 50" />
                    <path d="M 2 50 Q 50 75 98 50" />
                    <line x1="2" y1="50" x2="98" y2="50" />
                  </svg>
                </motion.div>
                <span className="font-mono text-xs sm:text-xs uppercase tracking-wider text-sky-200 select-none font-medium mt-1">Earth</span>
              </div>
            </div>

            {/* Scale caption placed separately below the visualization to prevent overlap */}
            <div className="mt-3 text-center font-mono text-[11px] sm:text-xs uppercase tracking-[0.18em] text-muted-foreground/60 select-none pointer-events-none">
              continuous solar wind telemetry · not to scale
            </div>
          </div>

          {/* Tablet/Mobile Statistics Row & Timeline Wrapper */}
          <div className="lg:hidden w-full mt-8">
            <StatsAndTimeline />
          </div>
        </div>
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 text-muted-foreground">
          <ChevronDown className="size-5 animate-bounce" />
        </div>
      </section>

      {/* Why It Matters */}
      <section className="border-t border-border/60 mx-auto max-w-7xl px-5 py-24 lg:px-8">
        <SectionLabel>Why It Matters</SectionLabel>
        <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <h2 className="max-w-md text-4xl font-semibold tracking-tight sm:text-6xl">The Sun is infrastructure risk.</h2>
          <p className="max-w-xl text-xl leading-8 text-muted-foreground">
            Space-weather disturbances can affect satellite operations, navigation, communications and power infrastructure. A-LARM translates upstream observations into explainable event intelligence so operators can assess emerging risk earlier.
          </p>
        </div>
      </section>

      {/* How A-LARM Works Section */}
      <section className="border-y border-border/60 bg-card/30">
        <div className="mx-auto max-w-7xl px-5 py-24 lg:px-8">
          <div className="mb-16">
            <SectionLabel>How A-LARM Works</SectionLabel>
            <h2 className="text-4xl font-semibold tracking-tight sm:text-4xl">From Aditya-L1 observations to actionable space-weather intelligence.</h2>
          </div>
          
          <div className="grid gap-8 lg:grid-cols-6 relative">
            {/* Desktop horizontal connecting line */}
            <div className="hidden lg:block absolute top-[18px] left-[5%] right-[5%] h-[1px] bg-border pointer-events-none" />
            
            {/* Mobile vertical connecting line */}
            <div className="lg:hidden absolute left-[19px] top-[18px] bottom-[18px] w-[1px] bg-border pointer-events-none" />

            {pipelineSteps.map((step, i) => (
              <div key={step.num} className="relative z-10 flex lg:flex-col items-start gap-4 lg:gap-6 group">
                <div className="flex size-10 items-center justify-center rounded-full border border-primary bg-background shrink-0 font-mono text-xs text-primary">
                  {step.num}
                </div>
                <div>
                  <h3 className="font-mono text-sm tracking-wider text-foreground uppercase mb-2 group-hover:text-primary transition-colors">{step.title}</h3>
                  <p className="text-base text-muted-foreground leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-16 pt-8 border-t border-border/40 max-w-2xl text-sm text-muted-foreground font-mono leading-relaxed">
            <p className="mb-2">Current SDI formulation and weighting are undergoing scientific validation.</p>
            <p>Anomaly detection and Solar Disturbance Index generation are separate stages. Candidate anomalies are physically characterized before SDI-based risk assessment.</p>
          </div>
        </div>
      </section>

      {/* Why A-LARM Section */}
      <section className="border-b border-border/60 mx-auto max-w-7xl px-5 py-24 lg:px-8">
        <SectionLabel>Why A-LARM</SectionLabel>
        <div className="grid gap-6 sm:grid-cols-3 mt-12">
          {features.map(({ title, text }, i) => (
            <GlassCard key={title} className="p-6 transition-all duration-300 hover:border-primary/50">
              <h3 className="text-sm font-semibold tracking-wider font-mono text-foreground mb-3">{title}</h3>
              <p className="text-base leading-relaxed text-muted-foreground">{text}</p>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Current Analysis Strip */}
      <section className="bg-card/10 border-b border-border/60">
        <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-8">
          <div>
            <SectionLabel>Current Analysis</SectionLabel>
            <div className="mt-4 font-mono text-xs uppercase tracking-wider text-muted-foreground leading-relaxed">
              SOURCE: ADITYA-L1 / ASPEX-SWIS LEVEL-2<br/>
              OBSERVATION WINDOW: JUL 03 — AUG 02 2026
            </div>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-6">
            <div>
              <div className="text-3xl font-semibold">166,016</div>
              <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground mt-1">Valid Observations</div>
            </div>
            <div>
              <div className="text-3xl font-semibold">162,106</div>
              <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground mt-1">ML-Ready</div>
            </div>
            <div>
              <div className="text-3xl font-semibold">1,622</div>
              <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground mt-1">Anomalies</div>
            </div>
            <div>
              <div className="text-3xl font-semibold">101</div>
              <div className="font-mono text-xs uppercase tracking-widest text-muted-foreground mt-1">Anomaly Episodes</div>
            </div>
            <div>
              <div className="text-3xl font-semibold text-primary">38</div>
              <div className="font-mono text-xs uppercase tracking-widest text-primary font-bold mt-1">Candidate Episodes</div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-32 text-center">
        <div className="mx-auto max-w-xl px-5">
          <h2 className="text-4xl font-semibold tracking-tight mb-8">Ready for the signal.</h2>
          <button onClick={handleEnterMissionControl} className="inline-flex items-center justify-center gap-3 rounded-md bg-primary px-6 py-4 font-mono text-base uppercase tracking-widest text-primary-foreground cursor-pointer transition-transform hover:-translate-y-1 hover:shadow-[0_4px_20px_rgba(20,184,166,0.4)]">
            Enter mission control <ArrowRight className="size-5" />
          </button>
        </div>
      </section>
    </Shell>
  )
}
