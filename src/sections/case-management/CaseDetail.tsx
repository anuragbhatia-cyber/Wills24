import data from '@/../product/sections/case-management/data.json'
import { CaseDetail } from './components/CaseDetail'
import { navigateToScreen } from '@/lib/preview-navigation'

export default function CaseDetailPreview() {
  // Use W24-CASE-00001 (Prakash Jain) — court-filing, 4 follow-ups, 2 docs
  const caseData = data.cases[0] as any
  const followUps = data.caseFollowUps.filter(fu => fu.caseId === caseData.id) as any[]
  const documents = data.caseDocuments.filter(d => d.caseId === caseData.id) as any[]

  return (
    <CaseDetail
      caseData={caseData}
      followUps={followUps}
      documents={documents}
      onDownloadDocument={(docId) => console.log('Download document:', docId)}
      onBack={() => navigateToScreen('case-management', 'CaseList')}
    />
  )
}
