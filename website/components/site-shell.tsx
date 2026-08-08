'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, Radio, Satellite, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

const links = [
  { href: '/', label: 'Home' },
  { href: '/mission-control', label: 'Mission Control' },
  { href: '/analytics', label: 'Analytics' }
]

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 lg:px-8">
          <Link href="/" className="flex items-center gap-3" onClick={() => setOpen(false)}>
            <span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Satellite className="size-4" /></span>
            <span className="font-mono text-base font-semibold tracking-[0.22em]">A-LARM<span className="text-primary">/</span>OPS</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {links.map((link) => <Link key={link.href} href={link.href} className={`rounded-md px-3 py-2 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors ${pathname === link.href ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground'}`}>{link.label}</Link>)}
          </nav>
          <div className="hidden items-center gap-3 md:flex"><span className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted-foreground"><motion.span animate={{ opacity: [0.4, 1, 0.4], scale: [0.9, 1.1, 0.9] }} transition={{ repeat: Infinity, duration: 2.5, ease: "easeInOut" }} className="size-1.5 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.5)]" />DEMO MODE</span><Link href="/mission-control" className="rounded-md border border-primary/50 px-3 py-2 font-mono text-xs uppercase tracking-widest text-primary transition-colors hover:bg-primary hover:text-primary-foreground">Live console</Link></div>
          <button className="rounded-md p-2 md:hidden" onClick={() => setOpen(!open)} aria-label={open ? 'Close menu' : 'Open menu'}>{open ? <X /> : <Menu />}</button>
        </div>
        <AnimatePresence>{open && <motion.nav initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-border/60 px-5 pb-4 md:hidden"><div className="flex flex-col gap-1 pt-3">{links.map(link => <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="rounded-md px-3 py-3 font-mono text-sm uppercase tracking-widest text-muted-foreground hover:bg-primary/10 hover:text-primary">{link.label}</Link>)}</div></motion.nav>}</AnimatePresence>
      </header>
      <main className="relative">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
      <footer className="border-t border-border/60 bg-card/30"><div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 font-mono text-xs uppercase tracking-widest text-muted-foreground sm:flex-row sm:items-center sm:justify-between lg:px-8"><span>A-LARM / Atmospheric &amp; Lagrange-point Anomaly Risk Monitor</span><span className="flex items-center gap-2"><Radio className="size-3 text-primary" /> Data relay: L1 · 1.5M km upstream</span></div></footer>
    </div>
  )
}

export function SectionLabel({ children }: { children: React.ReactNode }) { return <div className="mb-4 flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-primary"><span className="h-px w-8 bg-primary" />{children}</div> }
export function Metric({ label, value, detail }: { label: string; value: string; detail: string }) { return <div><div className="font-mono text-xs uppercase tracking-widest text-muted-foreground">{label}</div><div className="mt-1 text-3xl font-semibold tracking-tight text-foreground">{value}</div><div className="mt-1 font-mono text-xs text-primary">{detail}</div></div> }
export function GlassCard({ children, className = '', style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) { return <div className={`rounded-xl border border-border/70 bg-card/60 backdrop-blur-sm ${className}`} style={style}>{children}</div> }
export function StatusPill({ children, tone = 'good' }: { children: React.ReactNode; tone?: 'good' | 'warn' | 'critical' }) { return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 font-mono text-xs uppercase tracking-wider ${tone === 'good' ? 'border-primary/30 bg-primary/10 text-primary' : tone === 'warn' ? 'border-amber-400/30 bg-amber-400/10 text-amber-300' : 'border-destructive/30 bg-destructive/10 text-destructive'}`}><span className="size-1.5 rounded-full bg-current" />{children}</span> }
export function Shell({ children }: { children: React.ReactNode }) { return <SiteShell>{children}</SiteShell> }
export function ActivityIcon() { return <Activity className="size-4" /> }
