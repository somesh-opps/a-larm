const BASE_URL = 'http://localhost:8000'

export interface HealthResponse {
  status: string
}

export async function getHealth(): Promise<HealthResponse> {
  const res = await fetch(`${BASE_URL}/health`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Health check failed')
  return res.json()
}

export async function getDashboardSummary(): Promise<any> {
  const res = await fetch(`${BASE_URL}/api/dashboard/summary`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Dashboard summary fetch failed')
  return res.json()
}

export async function getStatus(): Promise<any> {
  const res = await fetch(`${BASE_URL}/api/telemetry/status`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Status fetch failed')
  return res.json()
}

export async function getHistory(limit = 60): Promise<any[]> {
  const res = await fetch(`${BASE_URL}/api/telemetry/history?limit=${limit}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('History fetch failed')
  return res.json()
}

export async function getEvent(eventId: string): Promise<any> {
  const res = await fetch(`${BASE_URL}/api/telemetry/events/${eventId}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Event details fetch failed')
  return res.json()
}

export async function getAlerts(params?: { status?: string; severity?: string; limit?: number }): Promise<any[]> {
  const query = new URLSearchParams()
  if (params?.status) query.set('status', params.status)
  if (params?.severity) query.set('severity', params.severity)
  if (params?.limit) query.set('limit', String(params.limit))
  const res = await fetch(`${BASE_URL}/api/alerts?${query.toString()}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Alerts fetch failed')
  return res.json()
}

export async function getAlert(alertId: string): Promise<any> {
  const res = await fetch(`${BASE_URL}/api/alerts/${alertId}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Alert details fetch failed')
  return res.json()
}

export async function getIntelligenceLatest(): Promise<any> {
  const res = await fetch(`${BASE_URL}/api/intelligence/latest`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Intelligence fetch failed')
  return res.json()
}

export async function getIntelligenceByEvent(eventId: string): Promise<any> {
  const res = await fetch(`${BASE_URL}/api/intelligence/${eventId}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Intelligence event fetch failed')
  return res.json()
}

export async function getRiskZones(): Promise<any[]> {
  const res = await fetch(`${BASE_URL}/api/risk/infra`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Risk zones fetch failed')
  return res.json()
}

export async function getRiskZone(zoneId: string): Promise<any> {
  const res = await fetch(`${BASE_URL}/api/risk/infra/${zoneId}`, { cache: 'no-store' })
  if (!res.ok) throw new Error('Risk zone fetch failed')
  return res.json()
}
