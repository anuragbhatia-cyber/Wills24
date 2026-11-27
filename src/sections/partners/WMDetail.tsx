import { useState } from 'react'
import data from '@/../product/sections/partners/data.json'
import { WMDetail } from './components/WMDetail'
import { navigateToScreen } from '@/lib/preview-navigation'
import { toast } from '@/components/ui/toaster'
import type { WMTeamMember } from '@/../product/sections/partners/types'

export default function WMDetailPreview() {
  // Use WPAT-00001 (Rakesh Mehra) — Gold tier, active, has follow-ups, wallet txns, team members
  const wm = data.wealthManagers[0]
  const followUps = data.wmFollowUps.filter((fu: any) => fu.wmId === wm.id)
  const walletTransactions = data.wmWalletTransactions.filter((txn: any) => txn.wmId === wm.id)
  const customers = data.wmCustomers.filter((c: any) => c.wmId === wm.id)
  const packages = data.wmPackages.filter((p: any) => p.wmId === wm.id)

  const [teamMembers, setTeamMembers] = useState<WMTeamMember[]>(
    () => data.wmTeamMembers.filter((tm: any) => tm.wmId === wm.id) as WMTeamMember[]
  )

  return (
    <WMDetail
      wealthManager={wm as any}
      followUps={followUps as any[]}
      walletTransactions={walletTransactions as any[]}
      teamMembers={teamMembers}
      customers={customers as any[]}
      packages={packages as any[]}
      onEdit={() => console.log('Edit WM:', wm.id)}
      onToggleStatus={() => console.log('Toggle status:', wm.id)}
      onAddFollowUp={() => console.log('Add follow-up')}
      onViewCustomer={() => navigateToScreen('customers', 'CustomerDetail')}
      onAddTeamMember={({ passwordSetup, password: _password, ...member }) => {
        const now = new Date().toISOString()
        setTeamMembers((prev) => [
          ...prev,
          {
            ...member,
            id: `WTM-${String(Date.now()).slice(-4)}`,
            wmId: wm.id,
            code: `${wm.id}-S${String(prev.length + 1).padStart(2, '0')}`,
            status: passwordSetup === 'manual' ? 'active' : 'invited',
            joinedAt: now,
            invitedAt: now,
            assignedLeads: 0,
            assignedCustomers: 0,
            assignedCases: 0,
            creditsUsed: 0,
          },
        ])
      }}
      onEditTeamMember={(id, { passwordSetup: _ps, password: _pw, ...changes }) => {
        setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...changes } : m)))
        toast.success('Team member updated', `${changes.firstName} ${changes.lastName}'s details were saved`)
      }}
      onToggleTeamMemberStatus={(id) => {
        const member = teamMembers.find((m) => m.id === id)
        if (!member) return
        const status = member.status === 'active' ? 'inactive' : 'active'
        setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)))
        toast.success(status === 'active' ? 'Member activated' : 'Member deactivated', `${member.firstName} ${member.lastName}`)
      }}
      onResendTeamInvite={(id) => {
        const member = teamMembers.find((m) => m.id === id)
        if (!member) return
        setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, invitedAt: new Date().toISOString() } : m)))
        toast.success('Invite resent', `A new login link was sent to ${member.email}`)
      }}
      onRemoveTeamMember={(id) => {
        const member = teamMembers.find((m) => m.id === id)
        setTeamMembers((prev) => prev.filter((m) => m.id !== id))
        if (member) toast.info(member.status === 'invited' ? 'Invite cancelled' : 'Member removed', `${member.firstName} ${member.lastName}`)
      }}
      onBack={() => navigateToScreen('partners', 'WMList')}
    />
  )
}
