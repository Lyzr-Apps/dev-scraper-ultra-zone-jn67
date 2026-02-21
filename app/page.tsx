'use client'

import React, { useState, useEffect, useCallback, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import parseLLMJson from '@/lib/jsonParser'
import { listSchedules, getScheduleLogs, pauseSchedule, resumeSchedule, cronToHuman, triggerScheduleNow } from '@/lib/scheduler'
import type { Schedule, ExecutionLog } from '@/lib/scheduler'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Slider } from '@/components/ui/slider'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  FiSearch, FiStar, FiSettings, FiCalendar, FiMail, FiPlay, FiPause, FiClock,
  FiExternalLink, FiChevronDown, FiChevronUp, FiRefreshCw, FiGrid,
  FiTrendingUp, FiGlobe, FiCheck, FiTag, FiAward, FiZap, FiCode, FiCpu,
  FiTool, FiBookOpen, FiUsers, FiSliders, FiSave, FiArchive,
  FiMenu, FiX
} from 'react-icons/fi'

// ─── Constants ───────────────────────────────────────────────────────────────

const COORDINATOR_ID = '6997d1b3ea437a36da81636b'
const EMAIL_AGENT_ID = '6997d1b4d5fa166f3112866c'
const SCHEDULE_ID = '6997d1bc399dfadeac37c248'

const AGENTS = [
  { id: '6997d1b3ea437a36da81636b', name: 'Discovery Coordinator', role: 'Orchestrates pipeline' },
  { id: '6997d18eea437a36da816363', name: 'Web Research Agent', role: 'Searches the web' },
  { id: '6997d18ed5fa166f3112866a', name: 'Content Analyzer', role: 'Evaluates content' },
  { id: '6997d18eb750be5d2dde160a', name: 'Ranking Agent', role: 'Scores and ranks' },
  { id: '6997d1b4d5fa166f3112866c', name: 'Email Delivery', role: 'Sends digest email' },
]

const DEFAULT_TOPICS = [
  { id: 'ai-ides', label: 'AI IDEs', icon: FiCode },
  { id: 'cursor-tools', label: 'Cursor-style Tools', icon: FiCpu },
  { id: 'workflow-automation', label: 'Workflow Automation', icon: FiZap },
  { id: 'ai-agents', label: 'AI Agents', icon: FiUsers },
  { id: 'no-code', label: 'No-code Builders', icon: FiTool },
  { id: 'open-source-ai', label: 'Open Source AI Tools', icon: FiBookOpen },
]

const DEFAULT_WEIGHTS = {
  practical: 30,
  novel: 25,
  well_documented: 15,
  community_validated: 15,
  free_open_source: 15,
}

const LS_SETTINGS_KEY = 'discovery-settings'
const LS_HISTORY_KEY = 'discovery-digests-history'

// ─── Types ───────────────────────────────────────────────────────────────────

interface ScoreBreakdown {
  practical: number
  novel: number
  well_documented: number
  community_validated: number
  free_open_source: number
}

interface RankedWebsite {
  rank: number
  name: string
  url: string
  summary: string
  overall_score: number
  quality_tags: string[]
  recommendation_tier: string
  justification: string
  key_features: string[]
  score_breakdown: ScoreBreakdown
}

interface TopHighlight {
  name: string
  url: string
  why: string
}

interface CategoryBreakdown {
  vibe_coding: number
  automation: number
}

interface DigestData {
  digest_title: string
  week_range: string
  generated_date: string
  total_discovered: number
  total_analyzed: number
  ranked_websites: RankedWebsite[]
  top_highlights: TopHighlight[]
  category_breakdown: CategoryBreakdown
}

interface HistoryEntry {
  id: string
  digest: DigestData
  savedAt: string
  emailSent: boolean
  emailTo: string
}

interface SettingsData {
  recipientEmail: string
  selectedTopics: string[]
  weights: ScoreBreakdown
  scheduleDay: string
  scheduleTime: string
  scheduleTimezone: string
}

// ─── Sample Data ─────────────────────────────────────────────────────────────

const SAMPLE_DIGEST: DigestData = {
  digest_title: 'Weekly Vibe Coding & Automation Digest',
  week_range: 'Feb 13 - Feb 20, 2026',
  generated_date: '2026-02-20',
  total_discovered: 14,
  total_analyzed: 12,
  ranked_websites: [
    {
      rank: 1,
      name: 'Bolt.new',
      url: 'https://bolt.new',
      summary: 'AI-powered full-stack web development tool that generates and deploys complete applications from natural language prompts.',
      overall_score: 88.5,
      quality_tags: ['practical', 'novel', 'community_validated'],
      recommendation_tier: 'Must Try',
      justification: 'Best-in-class vibe coding tool with remarkable code generation quality and instant deployment. The community momentum is undeniable.',
      key_features: ['Full-stack app generation', 'One-click deployment', 'Multi-framework support', 'Real-time editing', 'Version control'],
      score_breakdown: { practical: 28.0, novel: 22.5, well_documented: 13.5, community_validated: 14.5, free_open_source: 10.0 },
    },
    {
      rank: 2,
      name: 'Windsurf',
      url: 'https://windsurf.com',
      summary: 'Cascade-powered AI IDE that understands your entire codebase context for intelligent code generation and refactoring.',
      overall_score: 82.3,
      quality_tags: ['practical', 'well_documented', 'novel'],
      recommendation_tier: 'Must Try',
      justification: 'Deep codebase understanding sets it apart from competitors. The cascade model provides remarkably context-aware suggestions.',
      key_features: ['Cascade AI model', 'Full codebase context', 'Intelligent refactoring', 'Terminal integration', 'Multi-file editing'],
      score_breakdown: { practical: 26.0, novel: 21.0, well_documented: 14.0, community_validated: 12.3, free_open_source: 9.0 },
    },
    {
      rank: 3,
      name: 'N8N Cloud',
      url: 'https://n8n.io',
      summary: 'Open-source workflow automation platform with AI-powered node suggestions and 400+ integrations.',
      overall_score: 79.1,
      quality_tags: ['practical', 'free_open_source', 'community_validated'],
      recommendation_tier: 'Worth Checking',
      justification: 'Most versatile open-source automation platform. New AI features make complex workflows surprisingly accessible.',
      key_features: ['400+ integrations', 'AI workflow builder', 'Self-hostable', 'Code node support', 'Credential sharing'],
      score_breakdown: { practical: 25.0, novel: 17.5, well_documented: 12.0, community_validated: 12.6, free_open_source: 12.0 },
    },
    {
      rank: 4,
      name: 'Lovable.dev',
      url: 'https://lovable.dev',
      summary: 'AI-first app builder for non-technical founders. Describe your idea and get a deployable React app.',
      overall_score: 74.2,
      quality_tags: ['novel', 'practical'],
      recommendation_tier: 'Worth Checking',
      justification: 'Impressive no-code-to-code bridge. Ideal for MVPs and rapid prototyping without engineering overhead.',
      key_features: ['Natural language to React', 'Database setup', 'Auth integration', 'Stripe payments', 'Custom domains'],
      score_breakdown: { practical: 23.0, novel: 20.0, well_documented: 10.2, community_validated: 11.0, free_open_source: 10.0 },
    },
    {
      rank: 5,
      name: 'Repomix',
      url: 'https://repomix.com',
      summary: 'Pack your entire repo into a single AI-friendly file for use with any LLM context window.',
      overall_score: 68.0,
      quality_tags: ['free_open_source', 'practical', 'novel'],
      recommendation_tier: 'Keep an Eye On',
      justification: 'Clever utility for maximizing LLM context. Niche but increasingly relevant as codebase-aware AI tools grow.',
      key_features: ['Repo to single file', 'Token counting', 'Gitignore support', 'Multiple output formats', 'CLI & web interface'],
      score_breakdown: { practical: 20.0, novel: 18.0, well_documented: 10.0, community_validated: 8.0, free_open_source: 12.0 },
    },
  ],
  top_highlights: [
    { name: 'Bolt.new', url: 'https://bolt.new', why: 'Most practical new vibe coding tool with strong community traction and one-click deployment' },
    { name: 'Windsurf', url: 'https://windsurf.com', why: 'Revolutionary codebase-aware AI IDE with cascade architecture' },
    { name: 'N8N Cloud', url: 'https://n8n.io', why: 'Best open-source automation platform with new AI-powered workflow builder' },
  ],
  category_breakdown: { vibe_coding: 8, automation: 4 },
}

// ─── ErrorBoundary ───────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ─── Markdown Renderer ───────────────────────────────────────────────────────

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">{part}</strong>
    ) : (
      part
    )
  )
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

// ─── Helper: Tier Color ──────────────────────────────────────────────────────

function getTierClasses(tier: string): string {
  const t = (tier ?? '').toLowerCase()
  if (t.includes('must try')) return 'bg-green-500/20 text-green-400 border-green-500/30'
  if (t.includes('worth checking')) return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
  if (t.includes('keep an eye')) return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
  if (t.includes('niche')) return 'bg-muted text-muted-foreground border-border'
  return 'bg-muted text-muted-foreground border-border'
}

function getTagColor(tag: string): string {
  const t = (tag ?? '').toLowerCase().replace(/[_\s]/g, '')
  if (t === 'practical') return 'bg-blue-500/15 text-blue-400 border-blue-500/20'
  if (t === 'novel') return 'bg-pink-500/15 text-pink-400 border-pink-500/20'
  if (t === 'welldocumented') return 'bg-yellow-500/15 text-yellow-400 border-yellow-500/20'
  if (t === 'communityvalidated') return 'bg-green-500/15 text-green-400 border-green-500/20'
  if (t === 'freeopensource') return 'bg-orange-500/15 text-orange-400 border-orange-500/20'
  return 'bg-muted text-muted-foreground border-border'
}

// ─── Helper: Score color ─────────────────────────────────────────────────────

function scoreColor(score: number): string {
  if (score >= 80) return 'from-green-500 to-emerald-400'
  if (score >= 60) return 'from-purple-500 to-indigo-400'
  if (score >= 40) return 'from-yellow-500 to-amber-400'
  return 'from-red-500 to-rose-400'
}

// ─── Website Card ────────────────────────────────────────────────────────────

function WebsiteCard({ site }: { site: RankedWebsite }) {
  const [expanded, setExpanded] = useState(false)
  const score = site?.overall_score ?? 0
  const tags = Array.isArray(site?.quality_tags) ? site.quality_tags : []
  const features = Array.isArray(site?.key_features) ? site.key_features : []
  const breakdown = site?.score_breakdown

  return (
    <Card className="border border-border shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center border border-primary/30">
            <span className="text-primary font-bold text-lg">#{site?.rank ?? '?'}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <a href={site?.url ?? '#'} target="_blank" rel="noopener noreferrer" className="text-foreground font-semibold text-base hover:text-primary transition-colors flex items-center gap-1.5 tracking-tight">
                {site?.name ?? 'Unknown'}
                <FiExternalLink className="w-3.5 h-3.5 opacity-60" />
              </a>
              <Badge variant="outline" className={`text-xs border ${getTierClasses(site?.recommendation_tier ?? '')}`}>
                {site?.recommendation_tier ?? 'Unranked'}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mb-3 leading-relaxed">{site?.summary ?? ''}</p>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {tags.map((tag, i) => (
                <span key={i} className={`text-xs px-2 py-0.5 rounded-full border ${getTagColor(tag)}`}>
                  {(tag ?? '').replace(/_/g, ' ')}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                <div className={`h-full rounded-full bg-gradient-to-r ${scoreColor(score)} transition-all duration-500`} style={{ width: `${Math.min(score, 100)}%` }} />
              </div>
              <span className="text-sm font-semibold text-foreground w-12 text-right">{score.toFixed(1)}</span>
            </div>
          </div>
        </div>
        <Collapsible open={expanded} onOpenChange={setExpanded}>
          <CollapsibleTrigger asChild>
            <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary mt-3 transition-colors">
              {expanded ? <FiChevronUp className="w-3.5 h-3.5" /> : <FiChevronDown className="w-3.5 h-3.5" />}
              {expanded ? 'Hide details' : 'Show details'}
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-3 pt-3 border-t border-border">
            {site?.justification && (
              <div className="mb-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Justification</p>
                <p className="text-sm text-foreground/90 leading-relaxed">{site.justification}</p>
              </div>
            )}
            {features.length > 0 && (
              <div className="mb-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Key Features</p>
                <div className="flex flex-wrap gap-1.5">
                  {features.map((f, i) => (
                    <span key={i} className="text-xs px-2.5 py-1 rounded-lg bg-secondary text-secondary-foreground">{f}</span>
                  ))}
                </div>
              </div>
            )}
            {breakdown && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Score Breakdown</p>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {[
                    { label: 'Practical', val: breakdown?.practical ?? 0, max: 30 },
                    { label: 'Novel', val: breakdown?.novel ?? 0, max: 25 },
                    { label: 'Documented', val: breakdown?.well_documented ?? 0, max: 15 },
                    { label: 'Community', val: breakdown?.community_validated ?? 0, max: 15 },
                    { label: 'Open Source', val: breakdown?.free_open_source ?? 0, max: 15 },
                  ].map((s) => (
                    <div key={s.label} className="text-center p-2 rounded-lg bg-muted/50">
                      <div className="text-xs text-muted-foreground mb-1">{s.label}</div>
                      <div className="text-sm font-semibold text-foreground">{s.val.toFixed(1)}</div>
                      <div className="text-[10px] text-muted-foreground">/ {s.max}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  )
}

// ─── Skeleton Cards ──────────────────────────────────────────────────────────

function DigestSkeleton() {
  return (
    <div className="space-y-4">
      {[1, 2, 3, 4, 5].map((i) => (
        <Card key={i} className="border border-border">
          <CardContent className="p-5">
            <div className="flex items-start gap-4">
              <Skeleton className="w-12 h-12 rounded-xl" />
              <div className="flex-1 space-y-3">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-4 w-full" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function Page() {
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'history' | 'settings'>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [showSample, setShowSample] = useState(false)

  const [currentDigest, setCurrentDigest] = useState<DigestData | null>(null)
  const [loading, setLoading] = useState(false)
  const [runStatus, setRunStatus] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const [emailStatus, setEmailStatus] = useState('')
  const [emailSending, setEmailSending] = useState(false)

  const [schedule, setSchedule] = useState<Schedule | null>(null)
  const [scheduleLogs, setScheduleLogs] = useState<ExecutionLog[]>([])
  const [scheduleLoading, setScheduleLoading] = useState(false)
  const [scheduleMsg, setScheduleMsg] = useState('')

  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [historySearch, setHistorySearch] = useState('')
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)

  const [settings, setSettings] = useState<SettingsData>({
    recipientEmail: '',
    selectedTopics: ['ai-ides', 'cursor-tools', 'workflow-automation', 'ai-agents'],
    weights: { ...DEFAULT_WEIGHTS },
    scheduleDay: '0',
    scheduleTime: '08:00',
    scheduleTimezone: 'UTC',
  })
  const [settingsSaved, setSettingsSaved] = useState(false)

  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  // Load persisted data
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LS_SETTINGS_KEY)
      if (saved) {
        const parsed = JSON.parse(saved)
        setSettings(prev => ({ ...prev, ...parsed }))
      }
    } catch { /* ignore */ }
    try {
      const savedHistory = localStorage.getItem(LS_HISTORY_KEY)
      if (savedHistory) {
        setHistory(JSON.parse(savedHistory))
      }
    } catch { /* ignore */ }
  }, [])

  // Load schedule
  const loadSchedule = useCallback(async () => {
    setScheduleLoading(true)
    try {
      const result = await listSchedules()
      if (result.success && Array.isArray(result.schedules)) {
        const found = result.schedules.find((s: Schedule) => s.id === SCHEDULE_ID)
        if (found) {
          setSchedule(found)
        } else if (result.schedules.length > 0) {
          setSchedule(result.schedules[0])
        }
      }
    } catch { /* ignore */ }
    try {
      const logsResult = await getScheduleLogs(SCHEDULE_ID, { limit: 5 })
      if (logsResult.success && Array.isArray(logsResult.executions)) {
        setScheduleLogs(logsResult.executions)
      }
    } catch { /* ignore */ }
    if (mountedRef.current) setScheduleLoading(false)
  }, [])

  useEffect(() => { loadSchedule() }, [loadSchedule])

  const saveSettings = useCallback(() => {
    try {
      localStorage.setItem(LS_SETTINGS_KEY, JSON.stringify(settings))
      setSettingsSaved(true)
      setTimeout(() => { if (mountedRef.current) setSettingsSaved(false) }, 3000)
    } catch { /* ignore */ }
  }, [settings])

  const saveToHistory = useCallback((digest: DigestData, emailSent: boolean, emailTo: string) => {
    const entry: HistoryEntry = {
      id: `digest-${Date.now()}`,
      digest,
      savedAt: new Date().toISOString(),
      emailSent,
      emailTo,
    }
    setHistory(prev => {
      const updated = [entry, ...prev]
      try { localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(updated)) } catch { /* ignore */ }
      return updated
    })
  }, [])

  // Send email helper (defined before runDiscovery so it can be referenced)
  const sendDigestEmail = useCallback(async (digest: DigestData, recipientEmail: string) => {
    setEmailSending(true)
    setEmailStatus('Sending digest email...')
    setActiveAgentId(EMAIL_AGENT_ID)
    try {
      const emailMessage = `Send the following weekly digest via email to ${recipientEmail}. Subject: "${digest?.digest_title ?? 'Weekly Digest'} - ${digest?.week_range ?? ''}". Digest data: ${JSON.stringify(digest)}`
      const emailResult = await callAIAgent(emailMessage, EMAIL_AGENT_ID)
      if (emailResult.success) {
        // Try multiple extraction paths for email response
        const responseResult = emailResult?.response?.result
        let emailData: any = null

        if (responseResult && typeof responseResult === 'object') {
          emailData = responseResult
        } else if (responseResult && typeof responseResult === 'string') {
          emailData = parseLLMJson(responseResult)
        } else if (emailResult?.response) {
          emailData = parseLLMJson(emailResult.response)
        }

        // Look for email_sent in various locations
        const sent = emailData?.email_sent
          ?? emailData?.result?.email_sent
          ?? emailData?.emailSent
          ?? (emailResult?.response?.message && typeof emailResult.response.message === 'string' && emailResult.response.message.toLowerCase().includes('sent'))
          ?? false

        const statusMsg = emailData?.status_message
          ?? emailData?.result?.status_message
          ?? emailData?.statusMessage
          ?? emailResult?.response?.message
          ?? ''

        if (mountedRef.current) {
          setEmailStatus(sent ? `Email sent to ${recipientEmail}` : (statusMsg || 'Email delivery attempted'))
        }
      } else {
        if (mountedRef.current) setEmailStatus('Email sending failed: ' + (emailResult?.error ?? 'Unknown error'))
      }
    } catch {
      if (mountedRef.current) setEmailStatus('Failed to send email')
    } finally {
      if (mountedRef.current) {
        setEmailSending(false)
        setActiveAgentId(null)
        setTimeout(() => { if (mountedRef.current) setEmailStatus('') }, 5000)
      }
    }
  }, [])

  // Extract digest data from any response structure
  const extractDigestData = useCallback((raw: any): DigestData | null => {
    if (!raw) return null

    // If raw is a string, try to parse it first
    let obj = raw
    if (typeof raw === 'string') {
      try {
        obj = parseLLMJson(raw)
      } catch {
        return null
      }
    }
    if (!obj || typeof obj !== 'object') return null

    // Try to find ranked_websites at various nesting levels
    const findDigest = (item: any, depth: number): any => {
      if (!item || typeof item !== 'object' || depth > 8) return null
      // If this object has ranked_websites, it's the digest
      if (Array.isArray(item.ranked_websites)) return item
      if (Array.isArray(item.rankedWebsites)) return item
      // Also check for digest_title as an alternative anchor
      if (item.digest_title || item.digestTitle) {
        // Found the digest object but maybe websites are under a different key
        for (const k of Object.keys(item)) {
          if (Array.isArray(item[k]) && item[k].length > 0 && item[k][0]?.rank !== undefined) {
            return { ...item, ranked_websites: item[k] }
          }
        }
        return item
      }
      // Try common wrapper keys
      for (const key of ['result', 'response', 'data', 'output', 'content', 'message', 'text', 'answer', 'body']) {
        if (item[key] != null) {
          if (typeof item[key] === 'string') {
            try {
              const innerParsed = parseLLMJson(item[key])
              if (innerParsed && typeof innerParsed === 'object') {
                const found = findDigest(innerParsed, depth + 1)
                if (found) return found
              }
            } catch { /* continue */ }
          } else if (typeof item[key] === 'object') {
            const found = findDigest(item[key], depth + 1)
            if (found) return found
          }
        }
      }
      // Brute force: check all object values
      if (depth < 4) {
        for (const key of Object.keys(item)) {
          if (['result', 'response', 'data', 'output', 'content', 'message', 'text', 'answer', 'body'].includes(key)) continue
          const val = item[key]
          if (val && typeof val === 'object' && !Array.isArray(val)) {
            const found = findDigest(val, depth + 1)
            if (found) return found
          }
        }
      }
      return null
    }

    const found = findDigest(obj, 0)
    if (!found) return null

    // Normalize ranked websites (handle both camelCase and snake_case)
    const rawWebsites = Array.isArray(found?.ranked_websites)
      ? found.ranked_websites
      : Array.isArray(found?.rankedWebsites)
        ? found.rankedWebsites
        : []

    const normalizedWebsites: RankedWebsite[] = rawWebsites.map((w: any) => ({
      rank: w?.rank ?? 0,
      name: w?.name ?? w?.title ?? 'Unknown',
      url: w?.url ?? w?.link ?? w?.website_url ?? '#',
      summary: w?.summary ?? w?.description ?? '',
      overall_score: w?.overall_score ?? w?.overallScore ?? w?.score ?? 0,
      quality_tags: Array.isArray(w?.quality_tags) ? w.quality_tags : Array.isArray(w?.qualityTags) ? w.qualityTags : [],
      recommendation_tier: w?.recommendation_tier ?? w?.recommendationTier ?? w?.tier ?? 'Unranked',
      justification: w?.justification ?? w?.reasoning ?? '',
      key_features: Array.isArray(w?.key_features) ? w.key_features : Array.isArray(w?.keyFeatures) ? w.keyFeatures : Array.isArray(w?.features) ? w.features : [],
      score_breakdown: {
        practical: w?.score_breakdown?.practical ?? w?.scoreBreakdown?.practical ?? 0,
        novel: w?.score_breakdown?.novel ?? w?.scoreBreakdown?.novel ?? 0,
        well_documented: w?.score_breakdown?.well_documented ?? w?.scoreBreakdown?.well_documented ?? w?.scoreBreakdown?.wellDocumented ?? 0,
        community_validated: w?.score_breakdown?.community_validated ?? w?.scoreBreakdown?.community_validated ?? w?.scoreBreakdown?.communityValidated ?? 0,
        free_open_source: w?.score_breakdown?.free_open_source ?? w?.scoreBreakdown?.free_open_source ?? w?.scoreBreakdown?.freeOpenSource ?? 0,
      },
    }))

    const rawHighlights = Array.isArray(found?.top_highlights) ? found.top_highlights : Array.isArray(found?.topHighlights) ? found.topHighlights : []

    return {
      digest_title: found?.digest_title ?? found?.digestTitle ?? found?.title ?? 'Weekly Discovery Digest',
      week_range: found?.week_range ?? found?.weekRange ?? '',
      generated_date: found?.generated_date ?? found?.generatedDate ?? new Date().toISOString().split('T')[0],
      total_discovered: found?.total_discovered ?? found?.totalDiscovered ?? normalizedWebsites.length,
      total_analyzed: found?.total_analyzed ?? found?.totalAnalyzed ?? normalizedWebsites.length,
      ranked_websites: normalizedWebsites,
      top_highlights: rawHighlights.map((h: any) => ({
        name: h?.name ?? '',
        url: h?.url ?? '#',
        why: h?.why ?? h?.reason ?? '',
      })),
      category_breakdown: found?.category_breakdown ?? found?.categoryBreakdown ?? { vibe_coding: 0, automation: 0 },
    }
  }, [])

  // Run discovery pipeline
  const runDiscovery = useCallback(async () => {
    setLoading(true)
    setErrorMsg('')
    setRunStatus('Starting discovery pipeline...')
    setActiveAgentId(COORDINATOR_ID)
    setCurrentDigest(null)

    try {
      const topicLabels = DEFAULT_TOPICS.filter(t => settings.selectedTopics.includes(t.id)).map(t => t.label)
      const message = `Run the weekly discovery pipeline. Focus on these topics: ${topicLabels.join(', ')}. Use these ranking weights: Practical ${settings.weights.practical}%, Novel ${settings.weights.novel}%, Well-documented ${settings.weights.well_documented}%, Community-validated ${settings.weights.community_validated}%, Free/Open-source ${settings.weights.free_open_source}%.`

      setRunStatus('Coordinator is orchestrating research, analysis, and ranking...')
      const result = await callAIAgent(message, COORDINATOR_ID)

      if (result.success) {
        // Try multiple extraction paths for maximum resilience
        let digest: DigestData | null = null

        // Path 1: Try parsing result.response.result (normalized response)
        const responseResult = result?.response?.result
        if (responseResult) {
          if (typeof responseResult === 'string') {
            const parsed = parseLLMJson(responseResult)
            digest = extractDigestData(parsed)
          } else if (typeof responseResult === 'object') {
            digest = extractDigestData(responseResult)
          }
        }

        // Path 2: Try the full response object
        if (!digest && result?.response) {
          digest = extractDigestData(result.response)
        }

        // Path 3: Try parsing raw_response if available
        if (!digest && result?.raw_response) {
          const rawParsed = parseLLMJson(result.raw_response)
          digest = extractDigestData(rawParsed)
        }

        // Path 4: Try the entire result object
        if (!digest) {
          digest = extractDigestData(result)
        }

        // Path 5: Try response.message as a JSON string
        if (!digest && result?.response?.message) {
          const msgParsed = parseLLMJson(result.response.message)
          digest = extractDigestData(msgParsed)
        }

        if (digest && (Array.isArray(digest.ranked_websites) && digest.ranked_websites.length > 0 || digest.digest_title !== 'Weekly Discovery Digest')) {
          if (mountedRef.current) {
            setCurrentDigest(digest)
            setRunStatus('Digest generated successfully!')
          }

          if (settings.recipientEmail) {
            await sendDigestEmail(digest, settings.recipientEmail)
            saveToHistory(digest, true, settings.recipientEmail)
          } else {
            saveToHistory(digest, false, '')
          }
        } else {
          // Even if we got data but no ranked_websites, still show what we have
          if (digest) {
            if (mountedRef.current) {
              setCurrentDigest(digest)
              setRunStatus('Digest generated (no websites found in this run)')
            }
            saveToHistory(digest, false, '')
          } else {
            if (mountedRef.current) setErrorMsg('Could not extract digest data from coordinator response. The agent returned data in an unexpected format.')
          }
        }
      } else {
        if (mountedRef.current) setErrorMsg(result?.error ?? 'Discovery pipeline failed. Please try again.')
      }
    } catch {
      if (mountedRef.current) setErrorMsg('An unexpected error occurred while running the pipeline.')
    } finally {
      if (mountedRef.current) {
        setLoading(false)
        setActiveAgentId(null)
        setTimeout(() => { if (mountedRef.current) setRunStatus('') }, 5000)
      }
    }
  }, [settings, saveToHistory, sendDigestEmail, extractDigestData])

  // Schedule actions
  const handleToggleSchedule = useCallback(async () => {
    if (!schedule) return
    setScheduleMsg('')
    setScheduleLoading(true)
    if (schedule.is_active) {
      const result = await pauseSchedule(schedule.id)
      if (mountedRef.current) setScheduleMsg(result.success ? 'Schedule paused' : (result.error ?? 'Failed to pause'))
    } else {
      const result = await resumeSchedule(schedule.id)
      if (mountedRef.current) setScheduleMsg(result.success ? 'Schedule resumed' : (result.error ?? 'Failed to resume'))
    }
    await loadSchedule()
    if (mountedRef.current) {
      setScheduleLoading(false)
      setTimeout(() => { if (mountedRef.current) setScheduleMsg('') }, 4000)
    }
  }, [schedule, loadSchedule])

  const handleTriggerNow = useCallback(async () => {
    setScheduleMsg('')
    setScheduleLoading(true)
    const result = await triggerScheduleNow(SCHEDULE_ID)
    if (mountedRef.current) setScheduleMsg(result.success ? 'Schedule triggered! Running now...' : (result.error ?? 'Failed to trigger'))
    await loadSchedule()
    if (mountedRef.current) {
      setScheduleLoading(false)
      setTimeout(() => { if (mountedRef.current) setScheduleMsg('') }, 4000)
    }
  }, [loadSchedule])

  // Computed
  const displayDigest = showSample ? SAMPLE_DIGEST : currentDigest
  const rankedWebsites = Array.isArray(displayDigest?.ranked_websites) ? displayDigest.ranked_websites : []
  const topHighlights = Array.isArray(displayDigest?.top_highlights) ? displayDigest.top_highlights : []
  const categoryBreakdown = displayDigest?.category_breakdown

  const filteredHistory = history.filter(entry => {
    if (!historySearch) return true
    const search = historySearch.toLowerCase()
    const title = (entry?.digest?.digest_title ?? '').toLowerCase()
    const sites = Array.isArray(entry?.digest?.ranked_websites) ? entry.digest.ranked_websites.map(s => (s?.name ?? '').toLowerCase()).join(' ') : ''
    return title.includes(search) || sites.includes(search)
  })

  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: FiGrid },
    { id: 'history' as const, label: 'Digest History', icon: FiArchive },
    { id: 'settings' as const, label: 'Settings', icon: FiSettings },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <aside className={`${sidebarOpen ? 'w-60' : 'w-0 overflow-hidden'} transition-all duration-300 border-r border-border bg-card flex-shrink-0 flex flex-col`}>
          <div className="p-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
                <FiGlobe className="w-4 h-4 text-primary" />
              </div>
              <div>
                <h1 className="text-sm font-bold tracking-tight text-foreground">AI Discovery</h1>
                <p className="text-[10px] text-muted-foreground">Weekly Digest</p>
              </div>
            </div>
          </div>
          <nav className="flex-1 p-3 space-y-1">
            {navItems.map(item => (
              <button key={item.id} onClick={() => setActiveScreen(item.id)} className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 ${activeScreen === item.id ? 'bg-primary/15 text-primary font-medium' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}>
                <item.icon className="w-4 h-4" />
                {item.label}
              </button>
            ))}
          </nav>
          <div className="p-3 border-t border-border">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-2 px-1">Agent Pipeline</p>
            <div className="space-y-1">
              {AGENTS.map(agent => (
                <div key={agent.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs">
                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/30'}`} />
                  <span className={`truncate ${activeAgentId === agent.id ? 'text-foreground font-medium' : 'text-muted-foreground'}`}>{agent.name}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-w-0">
          <header className="border-b border-border px-4 py-3 flex items-center gap-3 bg-card/50 flex-shrink-0">
            <button onClick={() => setSidebarOpen(prev => !prev)} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
              {sidebarOpen ? <FiX className="w-4 h-4" /> : <FiMenu className="w-4 h-4" />}
            </button>
            <div className="flex-1">
              <h2 className="text-base font-bold tracking-tight">{navItems.find(n => n.id === activeScreen)?.label ?? 'Dashboard'}</h2>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch id="sample-toggle" checked={showSample} onCheckedChange={setShowSample} />
            </div>
            {schedule && (
              <div className="hidden md:flex items-center gap-1.5 text-xs text-muted-foreground bg-muted/50 px-2.5 py-1.5 rounded-lg">
                <FiClock className="w-3 h-3" />
                <span>{schedule.is_active ? 'Active' : 'Paused'}</span>
                <span className={`w-1.5 h-1.5 rounded-full ${schedule.is_active ? 'bg-green-400' : 'bg-yellow-400'}`} />
              </div>
            )}
            <Button size="sm" onClick={runDiscovery} disabled={loading} className="gap-1.5">
              {loading ? <FiRefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FiPlay className="w-3.5 h-3.5" />}
              Run Now
            </Button>
          </header>

          <ScrollArea className="flex-1">
            <div className="p-4 md:p-6 max-w-5xl mx-auto w-full space-y-6">
              {/* Status Messages */}
              {runStatus && (
                <div className="flex items-center gap-2 text-sm text-primary bg-primary/10 border border-primary/20 rounded-xl px-4 py-2.5">
                  {loading && <FiRefreshCw className="w-4 h-4 animate-spin flex-shrink-0" />}
                  {!loading && <FiCheck className="w-4 h-4 flex-shrink-0" />}
                  {runStatus}
                </div>
              )}
              {errorMsg && (
                <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-2.5">
                  <FiX className="w-4 h-4 flex-shrink-0" />
                  {errorMsg}
                </div>
              )}
              {emailStatus && (
                <div className="flex items-center gap-2 text-sm text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded-xl px-4 py-2.5">
                  <FiMail className="w-4 h-4 flex-shrink-0" />
                  {emailStatus}
                </div>
              )}

              {/* ═══════════ DASHBOARD ═══════════ */}
              {activeScreen === 'dashboard' && (
                <>
                  {/* Schedule Card */}
                  <Card className="border border-border shadow-lg">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FiCalendar className="w-4 h-4 text-primary" />
                          <CardTitle className="text-sm font-semibold">Schedule Management</CardTitle>
                        </div>
                        {scheduleMsg && <span className="text-xs text-primary">{scheduleMsg}</span>}
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
                        <div className="p-3 rounded-xl bg-muted/40 border border-border">
                          <p className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider mb-1">Schedule</p>
                          <p className="text-sm font-medium text-foreground">{cronToHuman('0 8 * * 0')}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-muted/40 border border-border">
                          <p className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider mb-1">Status</p>
                          <div className="flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${schedule?.is_active ? 'bg-green-400' : 'bg-yellow-400'}`} />
                            <p className="text-sm font-medium text-foreground">{schedule?.is_active ? 'Active' : 'Paused'}</p>
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-muted/40 border border-border">
                          <p className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider mb-1">Next Run</p>
                          <p className="text-sm font-medium text-foreground">{schedule?.next_run_time ? new Date(schedule.next_run_time).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A'}</p>
                        </div>
                        <div className="p-3 rounded-xl bg-muted/40 border border-border">
                          <p className="text-[10px] uppercase text-muted-foreground font-semibold tracking-wider mb-1">Last Run</p>
                          <p className="text-sm font-medium text-foreground">{schedule?.last_run_at ? new Date(schedule.last_run_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Button variant="outline" size="sm" onClick={handleToggleSchedule} disabled={scheduleLoading} className="gap-1.5">
                          {schedule?.is_active ? <FiPause className="w-3.5 h-3.5" /> : <FiPlay className="w-3.5 h-3.5" />}
                          {schedule?.is_active ? 'Pause Schedule' : 'Resume Schedule'}
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleTriggerNow} disabled={scheduleLoading} className="gap-1.5">
                          <FiZap className="w-3.5 h-3.5" />
                          Trigger Now
                        </Button>
                        <Button variant="ghost" size="sm" onClick={loadSchedule} disabled={scheduleLoading} className="gap-1.5">
                          <FiRefreshCw className={`w-3.5 h-3.5 ${scheduleLoading ? 'animate-spin' : ''}`} />
                          Refresh
                        </Button>
                      </div>
                      {scheduleLogs.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-border">
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Recent Executions</p>
                          <div className="space-y-1.5">
                            {scheduleLogs.slice(0, 5).map((log, idx) => (
                              <div key={log?.id ?? idx} className="flex items-center gap-2 text-xs bg-muted/30 rounded-lg px-3 py-2">
                                <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${log?.success ? 'bg-green-400' : 'bg-red-400'}`} />
                                <span className="text-muted-foreground flex-1 truncate">{log?.executed_at ? new Date(log.executed_at).toLocaleString() : 'Unknown'}</span>
                                <Badge variant="outline" className={`text-[10px] ${log?.success ? 'border-green-500/30 text-green-400' : 'border-red-500/30 text-red-400'}`}>
                                  {log?.success ? 'Success' : 'Failed'}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Loading */}
                  {loading && <DigestSkeleton />}

                  {/* Empty State */}
                  {!loading && !displayDigest && (
                    <Card className="border border-border shadow-lg">
                      <CardContent className="py-16 text-center">
                        <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                          <FiGlobe className="w-8 h-8 text-primary" />
                        </div>
                        <h3 className="text-lg font-bold tracking-tight mb-2">No Digest Yet</h3>
                        <p className="text-sm text-muted-foreground max-w-sm mx-auto mb-6">Configure your topic preferences in Settings, then click &quot;Run Now&quot; to generate your first AI-powered website discovery digest.</p>
                        <div className="flex items-center gap-3 justify-center">
                          <Button variant="outline" onClick={() => setActiveScreen('settings')} className="gap-1.5">
                            <FiSettings className="w-3.5 h-3.5" />
                            Configure Settings
                          </Button>
                          <Button onClick={runDiscovery} disabled={loading} className="gap-1.5">
                            <FiPlay className="w-3.5 h-3.5" />
                            Run Discovery
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Digest Content */}
                  {!loading && displayDigest && (
                    <>
                      {/* Header */}
                      <Card className="border border-border shadow-lg bg-gradient-to-br from-card to-secondary/30">
                        <CardContent className="p-5">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                              <h3 className="text-lg font-bold tracking-tight">{displayDigest?.digest_title ?? 'Weekly Digest'}</h3>
                              <p className="text-sm text-muted-foreground">{displayDigest?.week_range ?? ''} {displayDigest?.generated_date ? `(${displayDigest.generated_date})` : ''}</p>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-center px-3 py-1.5 rounded-lg bg-primary/10">
                                <p className="text-lg font-bold text-primary">{displayDigest?.total_discovered ?? 0}</p>
                                <p className="text-[10px] text-muted-foreground uppercase">Discovered</p>
                              </div>
                              <div className="text-center px-3 py-1.5 rounded-lg bg-primary/10">
                                <p className="text-lg font-bold text-primary">{displayDigest?.total_analyzed ?? 0}</p>
                                <p className="text-[10px] text-muted-foreground uppercase">Analyzed</p>
                              </div>
                            </div>
                          </div>
                          {categoryBreakdown && (
                            <div className="mt-3 pt-3 border-t border-border flex items-center gap-4">
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <FiCode className="w-3.5 h-3.5 text-purple-400" />
                                <span>Vibe Coding: <span className="text-foreground font-medium">{categoryBreakdown?.vibe_coding ?? 0}</span></span>
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <FiZap className="w-3.5 h-3.5 text-cyan-400" />
                                <span>Automation: <span className="text-foreground font-medium">{categoryBreakdown?.automation ?? 0}</span></span>
                              </div>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      {/* Top Highlights */}
                      {topHighlights.length > 0 && (
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <FiStar className="w-4 h-4 text-yellow-400" />
                            <h3 className="text-sm font-bold tracking-tight uppercase text-muted-foreground">Top Highlights</h3>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {topHighlights.map((h, i) => (
                              <Card key={i} className="border border-primary/20 shadow-lg shadow-primary/5 hover:shadow-xl hover:shadow-primary/10 transition-all duration-300">
                                <CardContent className="p-4">
                                  <div className="flex items-start gap-2 mb-2">
                                    <FiAward className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                                    <a href={h?.url ?? '#'} target="_blank" rel="noopener noreferrer" className="font-semibold text-sm text-foreground hover:text-primary transition-colors flex items-center gap-1">
                                      {h?.name ?? 'Unknown'}
                                      <FiExternalLink className="w-3 h-3 opacity-60" />
                                    </a>
                                  </div>
                                  <p className="text-xs text-muted-foreground leading-relaxed">{h?.why ?? ''}</p>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Ranked Websites */}
                      {rankedWebsites.length > 0 && (
                        <div>
                          <div className="flex items-center gap-2 mb-3">
                            <FiTrendingUp className="w-4 h-4 text-primary" />
                            <h3 className="text-sm font-bold tracking-tight uppercase text-muted-foreground">Ranked Discoveries ({rankedWebsites.length})</h3>
                          </div>
                          <div className="space-y-3">
                            {rankedWebsites.map((site, i) => (
                              <WebsiteCard key={site?.url ?? i} site={site} />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Email Send Section */}
                      {!showSample && currentDigest && (
                        <Card className="border border-border shadow-lg">
                          <CardHeader className="pb-3">
                            <div className="flex items-center gap-2">
                              <FiMail className="w-4 h-4 text-cyan-400" />
                              <CardTitle className="text-sm font-semibold">Send Digest via Email</CardTitle>
                            </div>
                          </CardHeader>
                          <CardContent>
                            <div className="flex flex-col sm:flex-row gap-3">
                              <div className="flex-1">
                                <Label htmlFor="email-send" className="text-xs text-muted-foreground mb-1 block">Recipient Email</Label>
                                <Input id="email-send" type="email" placeholder="you@example.com" value={settings.recipientEmail} onChange={(e) => setSettings(prev => ({ ...prev, recipientEmail: e.target.value }))} className="h-9" />
                              </div>
                              <div className="flex items-end">
                                <Button onClick={() => { if (currentDigest && settings.recipientEmail) sendDigestEmail(currentDigest, settings.recipientEmail) }} disabled={emailSending || !settings.recipientEmail} className="gap-1.5 h-9">
                                  {emailSending ? <FiRefreshCw className="w-3.5 h-3.5 animate-spin" /> : <FiMail className="w-3.5 h-3.5" />}
                                  Send Email
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </>
                  )}
                </>
              )}

              {/* ═══════════ HISTORY ═══════════ */}
              {activeScreen === 'history' && (
                <>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 relative">
                      <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input placeholder="Search by name or keyword..." value={historySearch} onChange={(e) => setHistorySearch(e.target.value)} className="pl-9 h-9" />
                    </div>
                  </div>

                  {filteredHistory.length === 0 && (
                    <Card className="border border-border shadow-lg">
                      <CardContent className="py-16 text-center">
                        <div className="w-16 h-16 rounded-2xl bg-muted flex items-center justify-center mx-auto mb-4">
                          <FiArchive className="w-8 h-8 text-muted-foreground" />
                        </div>
                        <h3 className="text-lg font-bold tracking-tight mb-2">No Past Digests Yet</h3>
                        <p className="text-sm text-muted-foreground max-w-sm mx-auto">Once you run the discovery pipeline, completed digests will appear here for future reference.</p>
                      </CardContent>
                    </Card>
                  )}

                  <div className="space-y-2">
                    {filteredHistory.map((entry) => {
                      const d = entry?.digest
                      const websites = Array.isArray(d?.ranked_websites) ? d.ranked_websites : []
                      const isExpanded = expandedHistoryId === entry.id

                      return (
                        <Card key={entry.id} className="border border-border shadow-lg">
                          <button className="w-full text-left" onClick={() => setExpandedHistoryId(isExpanded ? null : entry.id)}>
                            <CardContent className="p-4">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3 flex-1 min-w-0">
                                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                                    <FiGlobe className="w-4 h-4 text-primary" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold truncate">{d?.digest_title ?? 'Digest'}</p>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                      <span>{d?.week_range ?? ''}</span>
                                      <span>{websites.length} sites</span>
                                      {entry.emailSent && (
                                        <span className="flex items-center gap-1 text-cyan-400"><FiMail className="w-3 h-3" /> Sent</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  {websites.length > 0 && (
                                    <Badge variant="outline" className="text-xs">{websites[0]?.name ?? 'Top'}</Badge>
                                  )}
                                  {isExpanded ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
                                </div>
                              </div>
                            </CardContent>
                          </button>
                          {isExpanded && (
                            <div className="px-4 pb-4 border-t border-border pt-4 space-y-3">
                              {websites.map((site, i) => (
                                <WebsiteCard key={site?.url ?? i} site={site} />
                              ))}
                              {websites.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No ranked websites in this digest.</p>}
                            </div>
                          )}
                        </Card>
                      )
                    })}
                  </div>
                </>
              )}

              {/* ═══════════ SETTINGS ═══════════ */}
              {activeScreen === 'settings' && (
                <div className="space-y-6 max-w-2xl">
                  {/* Email */}
                  <Card className="border border-border shadow-lg">
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-2">
                        <FiMail className="w-4 h-4 text-cyan-400" />
                        <CardTitle className="text-sm font-semibold">Email Configuration</CardTitle>
                      </div>
                      <CardDescription className="text-xs">Digest will be emailed automatically after each pipeline run.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Label htmlFor="email-settings" className="text-xs text-muted-foreground mb-1.5 block">Recipient Email Address</Label>
                      <Input id="email-settings" type="email" placeholder="your@email.com" value={settings.recipientEmail} onChange={(e) => setSettings(prev => ({ ...prev, recipientEmail: e.target.value }))} />
                    </CardContent>
                  </Card>

                  {/* Topics */}
                  <Card className="border border-border shadow-lg">
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-2">
                        <FiTag className="w-4 h-4 text-pink-400" />
                        <CardTitle className="text-sm font-semibold">Topic Preferences</CardTitle>
                      </div>
                      <CardDescription className="text-xs">Select the topics to focus the discovery pipeline on.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {DEFAULT_TOPICS.map(topic => {
                          const selected = settings.selectedTopics.includes(topic.id)
                          const TopicIcon = topic.icon
                          return (
                            <button key={topic.id} onClick={() => setSettings(prev => ({ ...prev, selectedTopics: selected ? prev.selectedTopics.filter(t => t !== topic.id) : [...prev.selectedTopics, topic.id] }))} className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-sm transition-all duration-200 ${selected ? 'bg-primary/15 border-primary/30 text-primary' : 'bg-muted/30 border-border text-muted-foreground hover:border-muted-foreground/30'}`}>
                              <TopicIcon className="w-4 h-4 flex-shrink-0" />
                              <span className="text-xs font-medium truncate">{topic.label}</span>
                              {selected && <FiCheck className="w-3 h-3 ml-auto flex-shrink-0" />}
                            </button>
                          )
                        })}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Weights */}
                  <Card className="border border-border shadow-lg">
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-2">
                        <FiSliders className="w-4 h-4 text-yellow-400" />
                        <CardTitle className="text-sm font-semibold">Ranking Weights</CardTitle>
                      </div>
                      <CardDescription className="text-xs">Adjust how each criterion influences the final score.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      {([
                        { key: 'practical' as const, label: 'Practical', color: 'text-blue-400' },
                        { key: 'novel' as const, label: 'Novel', color: 'text-pink-400' },
                        { key: 'well_documented' as const, label: 'Well-documented', color: 'text-yellow-400' },
                        { key: 'community_validated' as const, label: 'Community-validated', color: 'text-green-400' },
                        { key: 'free_open_source' as const, label: 'Free / Open-source', color: 'text-orange-400' },
                      ]).map(w => (
                        <div key={w.key}>
                          <div className="flex items-center justify-between mb-2">
                            <Label className={`text-xs font-medium ${w.color}`}>{w.label}</Label>
                            <span className="text-xs text-muted-foreground font-mono">{settings.weights[w.key]}%</span>
                          </div>
                          <Slider value={[settings.weights[w.key]]} min={0} max={100} step={5} onValueChange={(val) => setSettings(prev => ({ ...prev, weights: { ...prev.weights, [w.key]: val[0] } }))} />
                        </div>
                      ))}
                      <Separator />
                      <div className="text-xs text-muted-foreground flex items-center justify-between">
                        <span>Total Weight</span>
                        <span className={`font-mono font-semibold ${(settings.weights.practical + settings.weights.novel + settings.weights.well_documented + settings.weights.community_validated + settings.weights.free_open_source) === 100 ? 'text-green-400' : 'text-yellow-400'}`}>
                          {settings.weights.practical + settings.weights.novel + settings.weights.well_documented + settings.weights.community_validated + settings.weights.free_open_source}%
                        </span>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Schedule */}
                  <Card className="border border-border shadow-lg">
                    <CardHeader className="pb-3">
                      <div className="flex items-center gap-2">
                        <FiCalendar className="w-4 h-4 text-primary" />
                        <CardTitle className="text-sm font-semibold">Schedule Configuration</CardTitle>
                      </div>
                      <CardDescription className="text-xs">The discovery pipeline currently runs {cronToHuman('0 8 * * 0')}.</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <Label className="text-xs text-muted-foreground mb-1.5 block">Day of Week</Label>
                          <Select value={settings.scheduleDay} onValueChange={(val) => setSettings(prev => ({ ...prev, scheduleDay: val }))}>
                            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="0">Sunday</SelectItem>
                              <SelectItem value="1">Monday</SelectItem>
                              <SelectItem value="2">Tuesday</SelectItem>
                              <SelectItem value="3">Wednesday</SelectItem>
                              <SelectItem value="4">Thursday</SelectItem>
                              <SelectItem value="5">Friday</SelectItem>
                              <SelectItem value="6">Saturday</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground mb-1.5 block">Time</Label>
                          <Input type="time" value={settings.scheduleTime} onChange={(e) => setSettings(prev => ({ ...prev, scheduleTime: e.target.value }))} className="h-9" />
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground mb-1.5 block">Timezone</Label>
                          <Select value={settings.scheduleTimezone} onValueChange={(val) => setSettings(prev => ({ ...prev, scheduleTimezone: val }))}>
                            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="UTC">UTC</SelectItem>
                              <SelectItem value="America/New_York">Eastern (US)</SelectItem>
                              <SelectItem value="America/Chicago">Central (US)</SelectItem>
                              <SelectItem value="America/Denver">Mountain (US)</SelectItem>
                              <SelectItem value="America/Los_Angeles">Pacific (US)</SelectItem>
                              <SelectItem value="Europe/London">London</SelectItem>
                              <SelectItem value="Europe/Berlin">Berlin</SelectItem>
                              <SelectItem value="Asia/Tokyo">Tokyo</SelectItem>
                              <SelectItem value="Asia/Kolkata">India (IST)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Save */}
                  <div className="flex items-center gap-3">
                    <Button onClick={saveSettings} className="gap-1.5">
                      <FiSave className="w-3.5 h-3.5" />
                      Save Settings
                    </Button>
                    {settingsSaved && (
                      <span className="text-sm text-green-400 flex items-center gap-1.5">
                        <FiCheck className="w-4 h-4" />
                        Settings saved successfully
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </main>
      </div>
    </ErrorBoundary>
  )
}
