import { useMemo, useState } from 'react'
import { formatDate, timeAgo } from '@/lib/format'
import {
  Users,
  UserPlus,
  Search,
  MoreVertical,
  Eye,
  Pencil,
  Send,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Mail,
  Phone,
  Calendar,
  Clock,
  Shield,
  ShieldCheck,
  Briefcase,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Lock,
  Target,
  UserCog,
  FileText,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet'
import type {
  WealthManager,
  WMTeamMember,
  WMPermission,
  WMTier,
  TeamMemberStatus,
  TeamMemberFormData,
  TeamAccessLevel,
  TeamMemberAccess,
} from '@/../product/sections/partners/types'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MONO = "font-[family-name:var(--font-mono,'IBM_Plex_Mono',ui-monospace,monospace)]"

const ROW_GRID = 'grid-cols-[minmax(220px,2.2fr)_minmax(180px,1.7fr)_minmax(170px,1.6fr)_76px_56px_60px_120px_32px]'

const INPUT_CLASS =
  'w-full rounded-lg border bg-white px-3 py-2 text-sm text-neutral-900 placeholder-neutral-400 focus:outline-none focus:ring-1 dark:bg-neutral-800 dark:text-neutral-100 dark:placeholder-neutral-500'
const INPUT_OK = 'border-neutral-300 focus:border-yellow-500 focus:ring-yellow-500 dark:border-neutral-700'
const INPUT_ERR = 'border-red-400 focus:border-red-500 focus:ring-red-500 dark:border-red-700'

const ALL_PERMISSIONS: WMPermission[] = ['leads', 'customers', 'cases', 'documents']

const PERMISSION_CONFIG: Record<WMPermission, { label: string; short: string; description: string }> = {
  leads: { label: 'Leads', short: 'Leads', description: 'Create, follow up and convert leads' },
  customers: { label: 'Customers', short: 'Cust.', description: 'Customer profiles and contact history' },
  cases: { label: 'Cases', short: 'Cases', description: 'Will & estate case progress' },
  documents: { label: 'Documents', short: 'Docs', description: 'Upload and download documents' },
}

/** Modules with graded access; documents is a simple on/off toggle */
const LEVELED_MODULES: WMPermission[] = ['leads', 'customers', 'cases']

const ACCESS_LEVELS: TeamAccessLevel[] = ['view', 'comment', 'edit']

const ACCESS_LEVEL_CONFIG: Record<TeamAccessLevel, { label: string; chip: string }> = {
  edit: { label: 'Edit', chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400' },
  comment: { label: 'Comment', chip: 'bg-violet-50 text-violet-700 dark:bg-violet-950/30 dark:text-violet-400' },
  view: { label: 'View', chip: 'bg-sky-50 text-sky-700 dark:bg-sky-950/30 dark:text-sky-400' },
}

const DOCS_CHIP = 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400'
const REVOKED_CHIP = 'bg-neutral-100 text-neutral-400 line-through dark:bg-neutral-800 dark:text-neutral-500'

const MODULE_FORM_LABEL: Partial<Record<WMPermission, string>> = {
  leads: 'Leads (CRM)',
  customers: 'Customers',
  cases: 'Cases',
}

const TIER_LABEL: Record<WMTier, string> = { platinum: 'Platinum', gold: 'Gold', silver: 'Silver', bronze: 'Bronze' }

const STATUS_CONFIG: Record<TeamMemberStatus, { label: string; dot: string; text: string; bg: string }> = {
  active: { label: 'Active', dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/30' },
  invited: { label: 'Invite Pending', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/30' },
  inactive: { label: 'Deactivated', dot: 'bg-neutral-400', text: 'text-neutral-500 dark:text-neutral-400', bg: 'bg-neutral-100 dark:bg-neutral-800' },
}

type StatusFilter = 'all' | TeamMemberStatus

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getInitials(name: string) {
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2)
}

function fullName(m: { firstName: string; lastName: string }) {
  return `${m.firstName} ${m.lastName}`.trim()
}

/** The partner's own level per module — the ceiling for any team member */
function wmMaxAccess(wm: WealthManager): Partial<Record<WMPermission, TeamAccessLevel>> {
  const out: Partial<Record<WMPermission, TeamAccessLevel>> = {}
  for (const p of wm.permissions) out[p] = wm.moduleAccess?.[p] ?? 'edit'
  return out
}

function grantedModules(access: TeamMemberAccess) {
  return ALL_PERMISSIONS.filter((p) => access[p] && access[p] !== 'revoked')
}

function formatPhone(raw: string) {
  const digits = raw.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
  if (digits.length !== 10) return raw
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
}

// ---------------------------------------------------------------------------
// Team Tab
// ---------------------------------------------------------------------------

export interface WMTeamTabProps {
  teamMembers: WMTeamMember[]
  /** The partner this team belongs to — caps member access and supplies company / package context */
  wealthManager: WealthManager
  onAddTeamMember?: (data: TeamMemberFormData) => void
  onEditTeamMember?: (memberId: string, data: TeamMemberFormData) => void
  onToggleTeamMemberStatus?: (memberId: string) => void
  onResendTeamInvite?: (memberId: string) => void
  onRemoveTeamMember?: (memberId: string) => void
}

export function WMTeamTab({
  teamMembers,
  wealthManager,
  onAddTeamMember,
  onEditTeamMember,
  onToggleTeamMemberStatus,
  onResendTeamInvite,
  onRemoveTeamMember,
}: WMTeamTabProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [openMenu, setOpenMenu] = useState<string | null>(null)

  const [formOpen, setFormOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<WMTeamMember | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ type: 'toggle' | 'remove'; member: WMTeamMember } | null>(null)

  const viewingMember = teamMembers.find((m) => m.id === viewingId) ?? null

  const counts = useMemo(() => ({
    all: teamMembers.length,
    active: teamMembers.filter((m) => m.status === 'active').length,
    invited: teamMembers.filter((m) => m.status === 'invited').length,
    inactive: teamMembers.filter((m) => m.status === 'inactive').length,
  }), [teamMembers])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return teamMembers.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false
      if (!q) return true
      return [fullName(m), m.code, m.email, m.phone, m.designation].some((v) => v.toLowerCase().includes(q))
    })
  }, [teamMembers, search, statusFilter])

  function openAdd() {
    setEditingMember(null)
    setFormOpen(true)
  }

  function openEdit(member: WMTeamMember) {
    setEditingMember(member)
    setViewingId(null)
    setFormOpen(true)
  }

  function handleConfirm() {
    if (!confirm) return
    if (confirm.type === 'toggle') onToggleTeamMemberStatus?.(confirm.member.id)
    else {
      onRemoveTeamMember?.(confirm.member.id)
      setViewingId(null)
    }
    setConfirm(null)
  }

  const filterTabs: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'invited', label: 'Invited' },
    { key: 'inactive', label: 'Inactive' },
  ]

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Team Members</h2>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-yellow-500 rounded-lg hover:bg-yellow-600 transition-colors cursor-pointer shadow-sm shrink-0"
        >
          <UserPlus size={12} />
          Add Member
        </button>
      </div>

      {teamMembers.length === 0 ? (
        <div className="bg-white dark:bg-neutral-900 border border-dashed border-neutral-300 dark:border-neutral-700 rounded-xl py-14 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-yellow-50 dark:bg-yellow-950/30 text-yellow-500 flex items-center justify-center mb-3">
            <Users size={22} />
          </div>
          <p className="font-medium text-neutral-700 dark:text-neutral-200">No team members yet</p>
          <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-1 max-w-xs mx-auto">
            Invite associates and relationship managers so they can manage leads and customers for this partner.
          </p>
          <button
            onClick={openAdd}
            className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-yellow-500 rounded-lg hover:bg-yellow-600 transition-colors cursor-pointer"
          >
            <UserPlus size={12} />
            Invite first member
          </button>
        </div>
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-1 overflow-x-auto">
              {filterTabs.map((t) => {
                const isActive = statusFilter === t.key
                return (
                  <button
                    key={t.key}
                    onClick={() => setStatusFilter(t.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900'
                        : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`}
                  >
                    {t.label}
                    <span className={`text-[10px] font-bold tabular-nums ${isActive ? 'opacity-70' : 'text-neutral-400 dark:text-neutral-600'}`}>
                      {counts[t.key]}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="relative sm:w-64">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, phone…"
                className={`${INPUT_CLASS} ${INPUT_OK} pl-8 py-1.5 text-xs`}
              />
            </div>
          </div>

          {/* Table */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-xs dark:shadow-none">
            <div className={`hidden lg:grid ${ROW_GRID} gap-4 px-5 py-3.5 bg-neutral-50 dark:bg-neutral-800/40 border-b border-neutral-200 dark:border-neutral-800 rounded-t-xl text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400`}>
              <span>Team Member</span>
              <span>Contact</span>
              <span>Access</span>
              <span className="text-center">Customers</span>
              <span className="text-center">Cases</span>
              <span className="text-center">Credits</span>
              <span>Status</span>
              <span />
            </div>

            {filtered.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">No members match</p>
                <button
                  onClick={() => { setSearch(''); setStatusFilter('all') }}
                  className="mt-1 text-xs text-yellow-600 dark:text-yellow-400 hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              filtered.map((member, idx) => {
                const isLast = idx === filtered.length - 1
                const name = fullName(member)
                const isMenuOpen = openMenu === member.id
                const dimmed = member.status === 'inactive' ? 'opacity-60' : ''
                const lastSeenLine =
                  member.status === 'invited'
                    ? `Invited ${formatDate(member.invitedAt ?? member.joinedAt)} · not logged in yet`
                    : `Added ${formatDate(member.joinedAt)}${member.lastActiveAt ? ` · last login ${timeAgo(member.lastActiveAt)}` : ''}`

                const menu = (
                  <div className="relative" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setOpenMenu(isMenuOpen ? null : member.id)}
                      className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                      aria-label={`Actions for ${name}`}
                      aria-haspopup="menu"
                      aria-expanded={isMenuOpen}
                    >
                      <MoreVertical size={14} />
                    </button>
                    {isMenuOpen && (
                      <>
                        <div className="fixed inset-0 z-10" onClick={() => setOpenMenu(null)} />
                        <div className="absolute right-0 top-8 z-20 w-48 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl shadow-lg py-1.5 text-sm">
                          <MenuItem icon={<Eye size={13} />} label="View Details" onClick={() => { setViewingId(member.id); setOpenMenu(null) }} />
                          <MenuItem icon={<Pencil size={13} />} label="Edit Member" onClick={() => { openEdit(member); setOpenMenu(null) }} />
                          {member.status === 'invited' && (
                            <MenuItem icon={<Send size={13} />} label="Resend Invite" onClick={() => { onResendTeamInvite?.(member.id); setOpenMenu(null) }} />
                          )}
                          <div className="my-1 border-t border-neutral-100 dark:border-neutral-700" />
                          {member.status !== 'invited' && (
                            <MenuItem
                              icon={member.status === 'active' ? <ToggleLeft size={13} /> : <ToggleRight size={13} />}
                              label={member.status === 'active' ? 'Deactivate' : 'Activate'}
                              onClick={() => { setConfirm({ type: 'toggle', member }); setOpenMenu(null) }}
                            />
                          )}
                          <MenuItem
                            icon={<Trash2 size={13} />}
                            label={member.status === 'invited' ? 'Cancel Invite' : 'Remove'}
                            danger
                            onClick={() => { setConfirm({ type: 'remove', member }); setOpenMenu(null) }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                )

                return (
                  <div
                    key={member.id}
                    onClick={() => setViewingId(member.id)}
                    className={`cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/30 transition-colors ${isLast ? 'rounded-b-xl' : 'border-b border-neutral-100 dark:border-neutral-800/60'}`}
                  >
                    {/* Desktop row */}
                    <div className={`hidden lg:grid ${ROW_GRID} gap-4 px-5 py-4 items-center`}>
                      <div className={`flex items-center gap-3 min-w-0 ${dimmed}`}>
                        <MemberAvatar name={name} />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">{name}</p>
                          <p className="text-xs text-neutral-400 dark:text-neutral-500 truncate mt-0.5">
                            <span className={MONO}>{member.code}</span> · {member.designation}
                          </p>
                          <p className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate mt-0.5">{lastSeenLine}</p>
                        </div>
                      </div>
                      <div className={`min-w-0 ${dimmed}`}>
                        <p className="text-sm text-neutral-700 dark:text-neutral-200 truncate">{member.email}</p>
                        <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">{member.phone}</p>
                      </div>
                      <div className={dimmed}>
                        <AccessChips access={member.access} />
                      </div>
                      <CountCell value={member.assignedCustomers ?? 0} dimmed={dimmed} />
                      <CountCell value={member.assignedCases ?? 0} highlight dimmed={dimmed} />
                      <CountCell value={member.creditsUsed ?? 0} dimmed={dimmed} />
                      <StatusPill status={member.status} />
                      <div className="flex justify-end">{menu}</div>
                    </div>

                    {/* Mobile / tablet card */}
                    <div className="lg:hidden px-4 py-4">
                      <div className="flex items-start gap-3">
                        <div className={dimmed}><MemberAvatar name={name} /></div>
                        <div className="min-w-0 flex-1">
                          <div className={dimmed}>
                            <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate">{name}</p>
                            <p className="text-xs text-neutral-400 dark:text-neutral-500 truncate">
                              <span className={MONO}>{member.code}</span> · {member.designation}
                            </p>
                            <p className="text-[11px] text-neutral-400 dark:text-neutral-500 truncate">{lastSeenLine}</p>
                          </div>
                          <div className="mt-2"><StatusPill status={member.status} /></div>
                          <div className={`mt-2.5 ${dimmed}`}><AccessChips access={member.access} /></div>
                          <div className={`flex items-center gap-4 mt-2.5 text-xs text-neutral-500 dark:text-neutral-400 ${dimmed}`}>
                            <span><span className="font-semibold text-neutral-800 dark:text-neutral-200">{member.assignedCustomers ?? 0}</span> customers</span>
                            <span><span className="font-semibold text-neutral-800 dark:text-neutral-200">{member.assignedCases ?? 0}</span> cases</span>
                            <span><span className="font-semibold text-neutral-800 dark:text-neutral-200">{member.creditsUsed ?? 0}</span> credits</span>
                          </div>
                          <p className={`text-[11px] text-neutral-400 dark:text-neutral-500 mt-2 truncate ${dimmed}`}>{member.email} · {member.phone}</p>
                        </div>
                        {menu}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </>
      )}

      {/* Add / Edit flow */}
      <TeamMemberFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        member={editingMember}
        wealthManager={wealthManager}
        existingEmails={teamMembers.filter((m) => m.id !== editingMember?.id).map((m) => m.email.toLowerCase())}
        onSubmit={(data) => {
          if (editingMember) onEditTeamMember?.(editingMember.id, data)
          else onAddTeamMember?.(data)
        }}
      />

      {/* Member detail drawer */}
      <TeamMemberSheet
        member={viewingMember}
        onClose={() => setViewingId(null)}
        onEdit={openEdit}
        onResendInvite={(m) => onResendTeamInvite?.(m.id)}
        onToggleStatus={(m) => setConfirm({ type: 'toggle', member: m })}
        onRemove={(m) => setConfirm({ type: 'remove', member: m })}
      />

      {/* Confirmation */}
      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800">
          {confirm && (
            <>
              <DialogHeader>
                <DialogTitle className="text-neutral-900 dark:text-neutral-100">
                  {confirm.type === 'remove'
                    ? confirm.member.status === 'invited' ? 'Cancel Invite' : 'Remove Team Member'
                    : confirm.member.status === 'active' ? 'Deactivate Team Member' : 'Activate Team Member'}
                </DialogTitle>
                <DialogDescription className="text-neutral-500 dark:text-neutral-400">
                  {confirm.type === 'remove'
                    ? confirm.member.status === 'invited'
                      ? `The invite link sent to ${confirm.member.email} will stop working.`
                      : `${fullName(confirm.member)} will lose access immediately. Their ${confirm.member.assignedLeads ?? 0} leads and ${confirm.member.assignedCustomers ?? 0} customers will be reassigned to ${wealthManager.name}.`
                    : confirm.member.status === 'active'
                      ? `${fullName(confirm.member)} won't be able to log in until reactivated. Their assignments are kept.`
                      : `${fullName(confirm.member)} will regain access with their previous permissions.`}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <button
                  onClick={() => setConfirm(null)}
                  className="rounded-lg border border-neutral-300 dark:border-neutral-600 px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirm}
                  className={
                    confirm.type === 'remove' || confirm.member.status === 'active'
                      ? 'rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors cursor-pointer'
                      : 'rounded-lg bg-yellow-500 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-600 transition-colors cursor-pointer'
                  }
                >
                  {confirm.type === 'remove'
                    ? confirm.member.status === 'invited' ? 'Cancel Invite' : 'Remove'
                    : confirm.member.status === 'active' ? 'Deactivate' : 'Activate'}
                </button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Add / Edit Team Member — two-step dialog
// ---------------------------------------------------------------------------

type Step = 0 | 1 | 'done'

interface FormState {
  name: string
  designation: string
  email: string
  phone: string
  passwordSetup: 'link' | 'manual'
  password: string
  access: TeamMemberAccess
}

const EMPTY_FORM: FormState = {
  name: '',
  designation: '',
  email: '',
  phone: '',
  passwordSetup: 'link',
  password: '',
  access: {},
}

function TeamMemberFormDialog({
  open,
  onOpenChange,
  member,
  wealthManager: wm,
  existingEmails,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: WMTeamMember | null
  wealthManager: WealthManager
  existingEmails: string[]
  onSubmit: (data: TeamMemberFormData) => void
}) {
  const isEdit = !!member
  const maxAccess = wmMaxAccess(wm)
  const [step, setStep] = useState<Step>(0)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [touched, setTouched] = useState(false)
  const [lastSubmitted, setLastSubmitted] = useState<TeamMemberFormData | null>(null)

  // Reset whenever the dialog opens
  const [openedFor, setOpenedFor] = useState<string | null | undefined>(undefined)
  const key = open ? member?.id ?? 'new' : undefined
  if (key !== openedFor) {
    setOpenedFor(key)
    if (open) {
      setForm(
        member
          ? {
              ...EMPTY_FORM,
              name: fullName(member),
              designation: member.designation,
              email: member.email,
              phone: member.phone,
              access: { ...member.access },
            }
          : EMPTY_FORM
      )
      setStep(0)
      setTouched(false)
    }
  }

  const errors = useMemo(() => {
    const e: Partial<Record<'name' | 'email' | 'phone' | 'password', string>> = {}
    if (!form.name.trim()) e.name = 'Full name is required'
    if (!form.email.trim()) e.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Enter a valid email'
    else if (existingEmails.includes(form.email.trim().toLowerCase())) e.email = 'This email is already on the team'
    const digits = form.phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')
    if (!form.phone.trim()) e.phone = 'Phone is required'
    else if (digits.length !== 10) e.phone = 'Enter a 10-digit mobile number'
    if (!isEdit && form.passwordSetup === 'manual' && form.password.length < 6) e.password = 'Use at least 6 characters'
    return e
  }, [form, existingEmails, isEdit])

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))

  function setLevel(p: WMPermission, level: TeamAccessLevel | 'none') {
    setForm((f) => {
      const next = { ...f.access }
      if (level !== 'none') next[p] = level
      // In edit mode, removing a module the member already had is recorded as revoked
      else if (member?.access[p]) next[p] = 'revoked'
      else delete next[p]
      return { ...f, access: next }
    })
  }

  const hasAnyAccess = grantedModules(form.access).length > 0

  function next() {
    if (step === 0) {
      setTouched(true)
      if (Object.keys(errors).length > 0) return
      setStep(1)
    } else if (step === 1) {
      if (!hasAnyAccess) return
      submit()
    }
  }

  function submit() {
    const [firstName, ...rest] = form.name.trim().split(/\s+/)
    const data: TeamMemberFormData = {
      firstName,
      lastName: rest.join(' '),
      designation: form.designation.trim(),
      email: form.email.trim().toLowerCase(),
      phone: formatPhone(form.phone),
      access: form.access,
      ...(isEdit ? {} : { passwordSetup: form.passwordSetup, password: form.passwordSetup === 'manual' ? form.password : undefined }),
    }
    onSubmit(data)
    if (isEdit) {
      onOpenChange(false)
    } else {
      setLastSubmitted(data)
      setStep('done')
    }
  }

  function addAnother() {
    setForm(EMPTY_FORM)
    setTouched(false)
    setStep(0)
  }

  const err = (k: keyof typeof errors) => (touched ? errors[k] : undefined)
  const creditsTotal = wm.willsRemaining + wm.willsUsed

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 sm:max-w-xl max-h-[90vh] overflow-y-auto gap-5">
        {step === 'done' && lastSubmitted ? (
          <div className="py-4 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
              <CheckCircle2 size={24} />
            </div>
            <DialogTitle className="text-neutral-900 dark:text-neutral-100">{lastSubmitted.firstName} has been added</DialogTitle>
            <DialogDescription className="text-neutral-500 dark:text-neutral-400 mt-1.5 max-w-sm mx-auto">
              {lastSubmitted.passwordSetup === 'link' ? (
                <>A set-password link was emailed to <span className="font-medium text-neutral-700 dark:text-neutral-200">{lastSubmitted.email}</span>. They'll show as <span className="font-medium text-amber-600 dark:text-amber-400">Invite Pending</span> until they set it.</>
              ) : (
                <>They can log in now with <span className="font-medium text-neutral-700 dark:text-neutral-200">{lastSubmitted.email}</span> and the password you set. Share it with them securely.</>
              )}
            </DialogDescription>
            <div className="flex items-center justify-center gap-2 mt-6">
              <button
                onClick={addAnother}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                <UserPlus size={14} />
                Add another
              </button>
              <button
                onClick={() => onOpenChange(false)}
                className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-600 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle className="text-lg font-bold text-neutral-900 dark:text-neutral-100">{isEdit ? 'Edit Team Member' : 'Add Team Member'}</DialogTitle>
              <DialogDescription className="sr-only">
                {isEdit ? `Update details and access for ${fullName(member!)}.` : `Add a team member under ${wm.name}.`}
              </DialogDescription>
            </DialogHeader>

            {/* Stepper */}
            <div className="flex items-center gap-3">
              <StepDot index={0} label="Details" step={step} />
              <span className={`flex-1 h-px ${step === 1 ? 'bg-yellow-500' : 'bg-neutral-200 dark:bg-neutral-700'}`} />
              <StepDot index={1} label="Access" step={step} />
            </div>

            {/* Step 1 — Details */}
            {step === 0 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
                  <Field label="Full name" required error={err('name')}>
                    <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Priya Nair" className={`${INPUT_CLASS} ${err('name') ? INPUT_ERR : INPUT_OK}`} />
                  </Field>
                  <Field label="Designation">
                    <input value={form.designation} onChange={(e) => set('designation', e.target.value)} placeholder="e.g. Relationship Manager" className={`${INPUT_CLASS} ${INPUT_OK}`} />
                  </Field>
                  <Field label="Email (login ID)" required error={err('email')}>
                    <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="name@company.com" className={`${INPUT_CLASS} ${err('email') ? INPUT_ERR : INPUT_OK}`} />
                  </Field>
                  <Field label="Phone" required error={err('phone')}>
                    <input type="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" className={`${INPUT_CLASS} ${err('phone') ? INPUT_ERR : INPUT_OK}`} />
                  </Field>
                </div>

                {!isEdit && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">First password</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <PasswordOption
                        icon={<Send size={15} />}
                        title="Email a set-password link"
                        description="Recommended. You never see their password."
                        selected={form.passwordSetup === 'link'}
                        onSelect={() => set('passwordSetup', 'link')}
                      />
                      <PasswordOption
                        icon={<Lock size={15} />}
                        title="Set a password now"
                        description="6+ characters. Share it with them securely."
                        selected={form.passwordSetup === 'manual'}
                        onSelect={() => set('passwordSetup', 'manual')}
                      />
                    </div>
                    {form.passwordSetup === 'manual' && (
                      <div className="mt-3 sm:w-1/2">
                        <Field label="Password" required error={err('password')}>
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={form.password}
                            onChange={(e) => set('password', e.target.value)}
                            placeholder="At least 6 characters"
                            className={`${INPUT_CLASS} ${err('password') ? INPUT_ERR : INPUT_OK}`}
                          />
                        </Field>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Step 2 — Access */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">Module access</p>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">A team member can never have more access than you do in a module.</p>
                </div>

                <div className="space-y-2.5">
                  {LEVELED_MODULES.map((p) => {
                    const cap = maxAccess[p]
                    const current = form.access[p]
                    const value: TeamAccessLevel | 'none' = current && current !== 'revoked' ? current : 'none'
                    return (
                      <div key={p} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-base text-neutral-800 dark:text-neutral-200">{MODULE_FORM_LABEL[p]}</p>
                          {current === 'revoked' && <p className="text-[11px] text-red-500">Access will be revoked</p>}
                        </div>
                        <div className="inline-flex w-full sm:w-auto rounded-xl bg-neutral-100 dark:bg-neutral-800 p-1">
                          {(['none', ...ACCESS_LEVELS] as const).map((l) => {
                            const disabled = l !== 'none' && (!cap || ACCESS_LEVELS.indexOf(l) > ACCESS_LEVELS.indexOf(cap))
                            const selected = value === l
                            return (
                              <button
                                key={l}
                                type="button"
                                disabled={disabled}
                                onClick={() => setLevel(p, l)}
                                title={disabled ? `You don't have ${l} access to ${PERMISSION_CONFIG[p].label}` : undefined}
                                className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-sm transition-colors ${
                                  selected
                                    ? 'bg-white dark:bg-neutral-700 text-yellow-700 dark:text-yellow-400 shadow-sm font-medium'
                                    : disabled
                                      ? 'text-neutral-300 dark:text-neutral-600 cursor-not-allowed'
                                      : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 cursor-pointer'
                                }`}
                              >
                                {l === 'none' ? 'None' : ACCESS_LEVEL_CONFIG[l].label}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {!hasAnyAccess && touched && <p className="text-xs text-red-500">Give access to at least one module</p>}

                <div className="flex items-center gap-2.5 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 px-4 py-3 text-sm text-neutral-500 dark:text-neutral-400">
                  <FileText size={15} className="shrink-0" />
                  Documents access is granted only by Wills24 admin.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 px-5 py-3.5">
                  <ContextItem label="Company" value={wm.company.name || 'Individual'} />
                  <ContextItem label="Package" value={`${TIER_LABEL[wm.currentPackageTier ?? wm.tier]} Package (shared)`} />
                  <ContextItem label="Credits left" value={`${wm.willsRemaining} of ${creditsTotal}`} />
                </div>
              </div>
            )}

            <DialogFooter className="flex-row justify-end gap-2">
              {step === 0 ? (
                <button
                  onClick={() => onOpenChange(false)}
                  className="rounded-lg border border-neutral-300 dark:border-neutral-600 px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              ) : (
                <button
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 dark:border-neutral-600 px-3 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  <ChevronLeft size={14} /> Back
                </button>
              )}
              <button
                onClick={() => { if (step === 1) setTouched(true); next() }}
                disabled={step === 1 && !hasAnyAccess}
                className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-500 px-4 py-2 text-sm font-medium text-white hover:bg-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {step === 0 ? (
                  <>Continue <ChevronRight size={14} /></>
                ) : isEdit ? (
                  'Save Changes'
                ) : (
                  <><UserPlus size={14} /> Add Member</>
                )}
              </button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function StepDot({ index, label, step }: { index: 0 | 1; label: string; step: Step }) {
  const done = typeof step === 'number' && index < step
  const current = step === index
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <span
        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
          done || current ? 'bg-yellow-500 text-white' : 'bg-neutral-100 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500'
        } ${current ? 'ring-4 ring-yellow-100 dark:ring-yellow-900/40' : ''}`}
      >
        {done ? <Check size={14} /> : index + 1}
      </span>
      <span className={`text-sm font-medium ${done || current ? 'text-neutral-900 dark:text-neutral-100' : 'text-neutral-400 dark:text-neutral-500'}`}>{label}</span>
    </div>
  )
}

function PasswordOption({
  icon,
  title,
  description,
  selected,
  onSelect,
}: {
  icon: React.ReactNode
  title: string
  description: string
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex items-start gap-3 text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
        selected
          ? 'border-yellow-400 bg-yellow-50/70 dark:border-yellow-600 dark:bg-yellow-950/20'
          : 'border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600'
      }`}
    >
      <span className={`mt-0.5 ${selected ? 'text-yellow-600 dark:text-yellow-400' : 'text-neutral-400'}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-neutral-900 dark:text-neutral-100">{title}</span>
        <span className="block text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-snug">{description}</span>
      </span>
    </button>
  )
}

function ContextItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-medium uppercase tracking-wider text-neutral-400 dark:text-neutral-500">{label}</p>
      <p className="text-sm text-neutral-800 dark:text-neutral-200 truncate mt-0.5">{value}</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Member detail drawer
// ---------------------------------------------------------------------------

function TeamMemberSheet({
  member,
  onClose,
  onEdit,
  onResendInvite,
  onToggleStatus,
  onRemove,
}: {
  member: WMTeamMember | null
  onClose: () => void
  onEdit: (m: WMTeamMember) => void
  onResendInvite: (m: WMTeamMember) => void
  onToggleStatus: (m: WMTeamMember) => void
  onRemove: (m: WMTeamMember) => void
}) {
  return (
    <Sheet open={!!member} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-800 w-full sm:max-w-md gap-0 overflow-y-auto">
        {member && (() => {
          const name = fullName(member)
          const statusCfg = STATUS_CONFIG[member.status]
          return (
            <>
              <SheetHeader className="p-5 border-b border-neutral-100 dark:border-neutral-800">
                <div className="flex items-center gap-3">
                  <MemberAvatar name={name} />
                  <div className="min-w-0">
                    <SheetTitle className="text-neutral-900 dark:text-neutral-100 truncate">{name}</SheetTitle>
                    <SheetDescription className="text-neutral-500 dark:text-neutral-400 text-xs truncate">
                      <span className={MONO}>{member.code}</span> · {member.designation}
                    </SheetDescription>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusCfg.bg} ${statusCfg.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
                        {statusCfg.label}
                      </span>
                    </div>
                  </div>
                </div>
              </SheetHeader>

              <div className="p-5 space-y-6 flex-1">
                {member.status === 'invited' && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 p-3.5 flex items-start gap-3">
                    <Send size={14} className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-amber-800 dark:text-amber-300">Waiting for {member.firstName} to accept</p>
                      <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">Invite sent {timeAgo(member.invitedAt ?? member.joinedAt)}</p>
                    </div>
                    <button
                      onClick={() => onResendInvite(member)}
                      className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer shrink-0"
                    >
                      Resend
                    </button>
                  </div>
                )}

                <section>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-3">Contact</h4>
                  <div className="space-y-2.5">
                    <InfoRow icon={<Mail size={13} />} label="Email" value={member.email} />
                    <InfoRow icon={<Phone size={13} />} label="Phone" value={member.phone} />
                    <InfoRow icon={<Calendar size={13} />} label={member.status === 'invited' ? 'Invited' : 'Joined'} value={formatDate(member.joinedAt)} />
                    {member.lastActiveAt && member.status !== 'invited' && (
                      <InfoRow icon={<Clock size={13} />} label="Last active" value={timeAgo(member.lastActiveAt)} />
                    )}
                  </div>
                </section>

                {member.status !== 'invited' && (
                  <section>
                    <h4 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-3">Workload</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <WorkloadStat icon={<Target size={10} />} label="Leads" value={member.assignedLeads ?? 0} />
                      <WorkloadStat icon={<Users size={10} />} label="Customers" value={member.assignedCustomers ?? 0} />
                      <WorkloadStat icon={<Briefcase size={10} />} label="Cases" value={member.assignedCases ?? 0} />
                      <WorkloadStat icon={<ShieldCheck size={10} />} label="Credits Used" value={member.creditsUsed ?? 0} />
                    </div>
                  </section>
                )}

                <section>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 mb-3 flex items-center gap-1.5">
                    <Shield size={11} /> Access
                  </h4>
                  <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 divide-y divide-neutral-100 dark:divide-neutral-800">
                    {ALL_PERMISSIONS.map((p) => {
                      const level = member.access[p]
                      return (
                        <div key={p} className="flex items-center justify-between px-3.5 py-2">
                          <span className={`text-sm ${level && level !== 'revoked' ? 'text-neutral-800 dark:text-neutral-200' : 'text-neutral-400 dark:text-neutral-500'}`}>{PERMISSION_CONFIG[p].label}</span>
                          {!level ? (
                            <X size={14} className="text-neutral-300 dark:text-neutral-600" />
                          ) : level === 'revoked' ? (
                            <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${REVOKED_CHIP}`}>Revoked</span>
                          ) : p === 'documents' ? (
                            <Check size={14} className="text-emerald-500" />
                          ) : (
                            <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${ACCESS_LEVEL_CONFIG[level].chip}`}>{ACCESS_LEVEL_CONFIG[level].label}</span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              </div>

              <div className="p-5 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap gap-2">
                <button
                  onClick={() => onEdit(member)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-500 px-3.5 py-2 text-xs font-medium text-white hover:bg-yellow-600 transition-colors cursor-pointer"
                >
                  <UserCog size={13} /> Edit Member
                </button>
                {member.status !== 'invited' && (
                  <button
                    onClick={() => onToggleStatus(member)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-600 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
                  >
                    {member.status === 'active' ? <ToggleLeft size={13} /> : <ToggleRight size={13} />}
                    {member.status === 'active' ? 'Deactivate' : 'Activate'}
                  </button>
                )}
                <button
                  onClick={() => onRemove(member)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer ml-auto"
                >
                  <Trash2 size={13} /> {member.status === 'invited' ? 'Cancel Invite' : 'Remove'}
                </button>
              </div>
            </>
          )
        })()}
      </SheetContent>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------
// Small sub-components
// ---------------------------------------------------------------------------

function AccessChips({ access }: { access: TeamMemberAccess }) {
  const modules = ALL_PERMISSIONS.filter((p) => access[p])
  if (modules.length === 0) return <span className="text-xs text-neutral-400 dark:text-neutral-500">No access</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {modules.map((p) => {
        const level = access[p]!
        const cfg = PERMISSION_CONFIG[p]
        if (level === 'revoked') {
          return <span key={p} title={`${cfg.label} access revoked`} className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${REVOKED_CHIP}`}>{cfg.label}</span>
        }
        if (p === 'documents') {
          return <span key={p} className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${DOCS_CHIP}`}>{cfg.short}</span>
        }
        return (
          <span key={p} className={`px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap ${ACCESS_LEVEL_CONFIG[level].chip}`}>
            {cfg.short} · {ACCESS_LEVEL_CONFIG[level].label}
          </span>
        )
      })}
    </div>
  )
}

function MemberAvatar({ name }: { name: string }) {
  return (
    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-yellow-400 to-amber-500 text-white flex items-center justify-center text-xs font-bold shrink-0">
      {getInitials(name)}
    </div>
  )
}

function CountCell({ value, highlight, dimmed }: { value: number; highlight?: boolean; dimmed?: string }) {
  const color =
    value === 0
      ? 'text-neutral-300 dark:text-neutral-600'
      : highlight
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-neutral-900 dark:text-neutral-100'
  return <p className={`text-base font-semibold text-center tabular-nums ${color} ${dimmed ?? ''}`}>{value}</p>
}

function StatusPill({ status }: { status: TeamMemberStatus }) {
  const cfg = STATUS_CONFIG[status]
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${cfg.bg} ${cfg.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  )
}

function Field({ label, required, error, hint, children }: { label: string; required?: boolean; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-red-500 mt-1">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-1">{hint}</p>
      ) : null}
    </div>
  )
}

function WorkloadStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-lg bg-neutral-50 dark:bg-neutral-800/40 px-3 py-2.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400 dark:text-neutral-500 flex items-center gap-1">{icon} {label}</p>
      <p className={`text-lg font-bold text-neutral-900 dark:text-neutral-100 ${MONO}`}>{value}</p>
    </div>
  )
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="text-neutral-400 dark:text-neutral-500 shrink-0">{icon}</span>
      <span className="text-xs text-neutral-400 dark:text-neutral-500 w-20 shrink-0">{label}</span>
      <span className="text-sm text-neutral-700 dark:text-neutral-200 truncate">{value}</span>
    </div>
  )
}

function MenuItem({ icon, label, onClick, danger }: { icon: React.ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-left text-xs transition-colors cursor-pointer ${
        danger
          ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
          : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-700/50'
      }`}
    >
      <span className={danger ? '' : 'text-neutral-400'}>{icon}</span>
      {label}
    </button>
  )
}
