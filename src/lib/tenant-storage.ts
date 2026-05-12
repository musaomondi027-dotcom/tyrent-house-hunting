export type TenantLandlordContact = {
    name: string
    phone: string
    email: string
    verified: boolean
  }
  
  export type TenantLease = {
    id: string
    propertyId: string
    property: string
    unit: string
    location: string
    landlord: TenantLandlordContact
    rent: number
    deposit: number
    leaseStart: string
    leaseEnd: string
    nextPaymentDue: string
    imageUrl?: string
  }
  
  export type PaymentStatus = "paid" | "pending" | "failed"
  export type PaymentMethod = "M-Pesa" | "Card" | "Bank"
  
  export type TenantPayment = {
    id: string
    date: string
    amount: number
    status: PaymentStatus
    method: PaymentMethod
    reference: string
    note?: string
  }
  
  export type MaintenanceStatus = "pending" | "in-progress" | "resolved"
  export type MaintenancePriority = "low" | "medium" | "high"
  
  export type TenantMaintenanceRequest = {
    id: string
    title: string
    description: string
    status: MaintenanceStatus
    priority: MaintenancePriority
    submittedDate: string
    category: string
  }
  
  export type TenantDocument = {
    id: string
    name: string
    type: "PDF" | "TXT"
    size: string
    uploadedDate: string
    content?: string
  }
  
  export type TenantMessage = {
    id: string
    createdAt: string
    to: "landlord"
    subject: string
    body: string
  }
  
  const KEYS = {
    LEASE: "tyrent_tenant_lease_v1",
    PAYMENTS: "tyrent_tenant_payments_v1",
    MAINTENANCE: "tyrent_tenant_maintenance_v1",
    DOCUMENTS: "tyrent_tenant_documents_v1",
    MESSAGES: "tyrent_tenant_messages_v1",
  } as const
  
  function isBrowser() {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  }
  
  function safeParseJson<T>(value: string | null): T | null {
    if (!value) return null
    try {
      return JSON.parse(value) as T
    } catch {
      return null
    }
  }
  
  export function generateId(prefix: string) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
  }
  
  export function getTenantLease(): TenantLease | null {
    if (!isBrowser()) return null
    return safeParseJson<TenantLease>(window.localStorage.getItem(KEYS.LEASE))
  }
  
  export function saveTenantLease(lease: TenantLease) {
    if (!isBrowser()) return
    window.localStorage.setItem(KEYS.LEASE, JSON.stringify(lease))
  }
  
  export function getTenantPayments(): TenantPayment[] {
    if (!isBrowser()) return []
    const parsed = safeParseJson<TenantPayment[]>(window.localStorage.getItem(KEYS.PAYMENTS))
    return Array.isArray(parsed) ? parsed : []
  }
  
  export function saveTenantPayments(payments: TenantPayment[]) {
    if (!isBrowser()) return
    window.localStorage.setItem(KEYS.PAYMENTS, JSON.stringify(payments))
  }
  
  export function addTenantPayment(payment: TenantPayment) {
    const existing = getTenantPayments()
    const next = [payment, ...existing]
    saveTenantPayments(next)
    return next
  }
  
  export function getTenantMaintenanceRequests(): TenantMaintenanceRequest[] {
    if (!isBrowser()) return []
    const parsed = safeParseJson<TenantMaintenanceRequest[]>(window.localStorage.getItem(KEYS.MAINTENANCE))
    return Array.isArray(parsed) ? parsed : []
  }
  
  export function saveTenantMaintenanceRequests(requests: TenantMaintenanceRequest[]) {
    if (!isBrowser()) return
    window.localStorage.setItem(KEYS.MAINTENANCE, JSON.stringify(requests))
  }
  
  export function addTenantMaintenanceRequest(req: TenantMaintenanceRequest) {
    const existing = getTenantMaintenanceRequests()
    const next = [req, ...existing]
    saveTenantMaintenanceRequests(next)
    return next
  }
  
  export function updateTenantMaintenanceStatus(id: string, status: MaintenanceStatus) {
    const existing = getTenantMaintenanceRequests()
    const next = existing.map((r) => (r.id === id ? { ...r, status } : r))
    saveTenantMaintenanceRequests(next)
    return next
  }
  
  export function getTenantDocuments(): TenantDocument[] {
    if (!isBrowser()) return []
    const parsed = safeParseJson<TenantDocument[]>(window.localStorage.getItem(KEYS.DOCUMENTS))
    return Array.isArray(parsed) ? parsed : []
  }
  
  export function saveTenantDocuments(docs: TenantDocument[]) {
    if (!isBrowser()) return
    window.localStorage.setItem(KEYS.DOCUMENTS, JSON.stringify(docs))
  }
  
  export function getTenantMessages(): TenantMessage[] {
    if (!isBrowser()) return []
    const parsed = safeParseJson<TenantMessage[]>(window.localStorage.getItem(KEYS.MESSAGES))
    return Array.isArray(parsed) ? parsed : []
  }
  
  export function saveTenantMessages(messages: TenantMessage[]) {
    if (!isBrowser()) return
    window.localStorage.setItem(KEYS.MESSAGES, JSON.stringify(messages))
  }
  
  export function addTenantMessage(message: TenantMessage) {
    const existing = getTenantMessages()
    const next = [message, ...existing]
    saveTenantMessages(next)
    return next
  }