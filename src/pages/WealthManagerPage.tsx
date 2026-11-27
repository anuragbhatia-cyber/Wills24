import { useEffect } from 'react'
import { AppShell } from '@/shell/components'
import { navigateToSection, navigateToScreen } from '@/lib/preview-navigation'
import { DashboardHome } from '@/sections/dashboard-home/components/DashboardHome'
import data from '@/../product/sections/dashboard-home/data.json'

const navigationItems = [
  { label: 'Dashboard Home', href: '/dashboard-home', isActive: true },
  { label: 'Sales CRM', href: '/sales-crm' },
  { label: 'Customers', href: '/customers' },
  { label: 'Case Management', href: '/case-management' },
  { label: 'Partners', href: '/partners' },
  { label: 'Reports & Analytics', href: '/reports-analytics' },
]

const user = {
  name: 'Anurag Bhatia',
  role: 'Product Manager',
  avatarUrl: undefined,
}

const quickActionTargets: Record<string, [string, string]> = {
  'qa-1': ['sales-crm', 'LeadForm'],
  'qa-2': ['case-management', 'AddCaseForm'],
  'qa-3': ['sales-crm', 'LeadsList'],
  'qa-4': ['case-management', 'CaseList'],
  'qa-5': ['partners', 'AddWMForm'],
  'qa-8': ['case-management', 'CaseList'],
  'qa-9': ['sales-crm', 'LeadsList'],
}

const activityTypeTargets: Record<string, [string, string]> = {
  lead: ['sales-crm', 'LeadDetail'],
  case: ['case-management', 'CaseDetail'],
  customer: ['customers', 'CustomerDetail'],
  partner: ['partners', 'WMDetail'],
  wm: ['partners', 'WMDetail'],
}

export function WealthManagerPage() {
  useEffect(() => {
    const applyTheme = () => {
      const theme = localStorage.getItem('theme') || 'system'
      const root = document.documentElement

      if (theme === 'system') {
        const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        root.classList.toggle('dark', systemDark)
      } else {
        root.classList.toggle('dark', theme === 'dark')
      }
    }

    applyTheme()

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'theme') applyTheme()
    }
    window.addEventListener('storage', handleStorageChange)
    const interval = setInterval(applyTheme, 100)

    return () => {
      window.removeEventListener('storage', handleStorageChange)
      clearInterval(interval)
    }
  }, [])

  return (
    <AppShell
      navigationItems={navigationItems}
      user={user}
      breadcrumbs={[
        { label: 'Dashboard', href: '/dashboard-home' },
        { label: 'Dashboard Home' },
      ]}
      onNavigate={(href) => navigateToSection(href)}
      onLogout={() => console.log('Logout')}
    >
      <DashboardHome
        kpiStats={data.kpiStats}
        activityFeed={data.activityFeed as any}
        pendingItems={data.pendingItems as any}
        salesTrend={data.salesTrend}
        caseStatusDistribution={data.caseStatusDistribution}
        monthlyRevenue={data.monthlyRevenue}
        conversionFunnel={data.conversionFunnel}
        quickActions={data.quickActions}
        user={data.user}
        onDateRangeChange={(range) => console.log('Date range:', range)}
        onQuickAction={(id) => {
          const target = quickActionTargets[id]
          if (target) navigateToScreen(target[0], target[1])
        }}
        onActivityClick={(type, id) => {
          const target = activityTypeTargets[type]
          if (target) navigateToScreen(target[0], target[1])
          else console.log('Activity:', type, id)
        }}
        onPendingItemClick={(id) => console.log('Pending item:', id)}
      />
    </AppShell>
  )
}
