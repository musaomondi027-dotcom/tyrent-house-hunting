"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DollarSign, FileText, AlertCircle, CheckCircle2, Clock,
  MapPin, Phone, Download, Wrench, MessageCircle, Home, BarChart3,
} from "lucide-react"
import { PageRoutes } from "@/constants/page-routes"
import {
  getTenantDocuments, getTenantLease, getTenantMaintenanceRequests, getTenantPayments,
  type TenantDocument, type TenantLease, type TenantMaintenanceRequest, type TenantPayment,
} from "@/lib/tenant-storage"
import { requireAuth } from "@/lib/route-guards"
import { backendTenantDashboard, type BackendTenantDashboard } from "@/lib/api/dashboard"
import { backendTenantBookings } from "@/lib/api/bookings"
import { backendListApartments, type BackendApartment } from "@/lib/api/properties"

function daysUntil(dateIso: string) {
  const target = new Date(dateIso), today = new Date()
  target.setHours(0, 0, 0, 0); today.setHours(0, 0, 0, 0)
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url)
}

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, color, delay }: { icon: React.ElementType; label: string; value: string | number; sub?: string; color: string; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay ?? 0 }}>
      <Card className="tyrent-card-hover overflow-hidden">
        <CardContent className="p-6 relative">
          <div className={`absolute -right-3 -bottom-3 w-20 h-20 rounded-full ${color} opacity-10`} />
          <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center shadow-sm mb-4`}>
            <Icon className="h-5 w-5 text-white" />
          </div>
          <p className="text-sm text-muted-foreground mb-1 font-nunito">{label}</p>
          <p className="text-2xl font-bold text-foreground font-montserrat">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-1 font-nunito">{sub}</p>}
        </CardContent>
      </Card>
    </motion.div>
  )
}

export default function TenantDashboard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedTab, setSelectedTab] = useState("overview")
  const [banner, setBanner] = useState<{ title: string; message: string } | null>(null)
  const [lease, setLease] = useState<TenantLease | null>(null)
  const [paymentHistory, setPaymentHistory] = useState<TenantPayment[]>([])
  const [maintenanceRequests, setMaintenanceRequests] = useState<TenantMaintenanceRequest[]>([])
  const [documents, setDocuments] = useState<TenantDocument[]>([])
  const [messageOpen, setMessageOpen] = useState(false)
  const [messageBody, setMessageBody] = useState("")
  const [detailsRequest, setDetailsRequest] = useState<TenantMaintenanceRequest | null>(null)
  const [backendTenant, setBackendTenant] = useState<BackendTenantDashboard | null>(null)

  useEffect(() => {
    const auth = requireAuth({ role: "tenant" })
    if (!auth.ok) { router.replace(auth.redirectTo); return }
    const load = async () => {
      try {
        const [data, bookings, apartments] = await Promise.all([
          backendTenantDashboard(),
          backendTenantBookings().catch(() => []),
          backendListApartments().catch(() => []),
        ])
        const aptList = Array.isArray(apartments) ? apartments : []
        const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")
        const abs = (url?: string | null) => !url ? "" : url.startsWith("http") ? url : `${apiBase}${url.startsWith("/") ? "" : "/"}${url}`
        const unitMap = new Map<string, { unitNumber: string; property: string; location: string; rent: number; imageUrl?: string; landlord: TenantLease["landlord"] }>()
        for (const apt of aptList as BackendApartment[]) {
          const landlord = { name: apt.landlord_info?.full_name || apt.landlord_info?.username || "Landlord", phone: apt.landlord_info?.phone_number || "", email: apt.landlord_info?.email || "", verified: String(apt.verification_status || "").toUpperCase() === "VERIFIED" }
          for (const unit of apt.units ?? []) {
            const interior = Array.isArray((unit as any).interior_images) ? (unit as any).interior_images as string[] : []
            const exterior = Array.isArray((unit as any).exterior_images) ? (unit as any).exterior_images as string[] : []
            unitMap.set(String(unit.id), { unitNumber: String((unit as any).unit_number_or_id ?? unit.id).slice(0, 16), property: apt.name, location: apt.address || "No address", rent: Number((unit as any).price_per_month ?? 0), imageUrl: abs(interior[0] || exterior[0] || apt.exterior_image_url || apt.exterior_image), landlord })
          }
        }
        const backendPayments: TenantPayment[] = (Array.isArray(bookings) ? bookings : []).map((b) => ({
          id: String(b.id), date: String((b.created_at || b.reservation_date || "").slice(0, 10) || new Date().toISOString().slice(0, 10)),
          amount: Number(b.booking_amount ?? 0), status: String(b.payment_status || "").toUpperCase() === "COMPLETED" ? "paid" : String(b.payment_status || "").toUpperCase() === "FAILED" ? "failed" : "pending",
          method: "M-Pesa", reference: String(b.booking_confirmation_code || b.id).slice(0, 16), note: `Booking ${b.booking_status || "PENDING"}`,
        }))
        const activeBooking = (Array.isArray(bookings) ? bookings : []).find((b) => ["CONFIRMED", "PAID", "PENDING"].includes(String(b.booking_status || "").toUpperCase()))
        const activeUnit = activeBooking ? unitMap.get(String(activeBooking.unit)) : null
        const backendLease: TenantLease | null = activeBooking && activeUnit ? {
          id: String(activeBooking.id), propertyId: String(activeBooking.id), property: activeUnit.property, unit: activeUnit.unitNumber, location: activeUnit.location, landlord: activeUnit.landlord, rent: activeUnit.rent, deposit: activeUnit.rent * 2, leaseStart: String(activeBooking.move_in_date || ""), leaseEnd: "", nextPaymentDue: String(activeBooking.move_in_date || ""), imageUrl: activeUnit.imageUrl,
        } : null
        setBackendTenant(data); setLease(backendLease); setPaymentHistory(backendPayments); setMaintenanceRequests([])
        setDocuments(activeBooking?.lease_agreement ? [{ id: String(activeBooking.id), name: "Lease Agreement", type: "PDF", size: "--", uploadedDate: String(activeBooking.created_at || "").slice(0, 10), content: String(activeBooking.lease_agreement) }] : [])
      } catch {
        setLease(getTenantLease()); setPaymentHistory(getTenantPayments()); setMaintenanceRequests(getTenantMaintenanceRequests()); setDocuments(getTenantDocuments())
      }
    }
    void load()
  }, [])

  useEffect(() => {
    const tab = (searchParams.get("tab") || "").toLowerCase()
    if (["overview", "payments", "maintenance", "documents"].includes(tab)) setSelectedTab(tab)
  }, [searchParams])

  const daysUntilPayment = useMemo(() => lease?.nextPaymentDue ? daysUntil(lease.nextPaymentDue) : null, [lease?.nextPaymentDue])
  const totalPaid = useMemo(() => paymentHistory.filter((p) => p.status === "paid").reduce((sum, p) => sum + p.amount, 0), [paymentHistory])
  const totalAmount = useMemo(() => paymentHistory.reduce((sum, p) => sum + p.amount, 0), [paymentHistory])
  const pendingBookingsCount = useMemo(() => paymentHistory.filter((p) => p.status === "pending").length, [paymentHistory])
  const activeMaintenanceCount = useMemo(() => maintenanceRequests.filter((r) => r.status !== "resolved").length, [maintenanceRequests])
  const paymentStatusLabel = useMemo(() => { if (!daysUntilPayment) return "N/A"; if (daysUntilPayment < 0) return "Overdue"; if (daysUntilPayment <= 7) return "Due Soon"; return "On Time" }, [daysUntilPayment])
  const paymentStatusColor = useMemo(() => { if (!daysUntilPayment) return "text-muted-foreground"; if (daysUntilPayment < 0) return "text-red-600"; if (daysUntilPayment <= 7) return "text-amber-600"; return "text-emerald-600" }, [daysUntilPayment])

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-2">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-1 font-montserrat">Tenant Dashboard</h1>
              <p className="text-muted-foreground text-sm font-nunito">
                {backendTenant?.user?.full_name ? `Welcome back, ${backendTenant.user.full_name}. ` : ""}Manage your rental
              </p>
            </div>
            <Button asChild className="tyrent-gradient text-white font-nunito w-fit">
              <Link href={PageRoutes.PROPERTIES}><Home className="h-4 w-4 mr-2" />Browse Properties</Link>
            </Button>
          </div>

          {/* Banner */}
          {banner && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 rounded-xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-foreground font-montserrat">{banner.title}</p>
                  <p className="text-sm text-muted-foreground font-nunito">{banner.message}</p>
                </div>
                <Button variant="ghost" size="sm" className="font-nunito shrink-0" onClick={() => setBanner(null)}>Dismiss</Button>
              </div>
            </motion.div>
          )}

          {/* Active lease card */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
            {!lease ? (
              <Card className="tyrent-card-hover">
                <CardContent className="p-10 text-center">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                    <Home className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <p className="font-semibold text-foreground font-montserrat mb-1">No active lease</p>
                  <p className="text-sm text-muted-foreground font-nunito mb-4">Book a property to see your lease details here</p>
                  <Button asChild className="tyrent-gradient text-white font-nunito">
                    <Link href={PageRoutes.PROPERTIES}>Browse Properties</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="tyrent-card-hover overflow-hidden">
                <CardContent className="p-0">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">
                    <div className="lg:col-span-1 relative">
                      <img src={lease.imageUrl || "/placeholder.svg"} alt={lease.property} className="w-full h-56 lg:h-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent lg:bg-gradient-to-r" />
                      <Badge className="absolute top-4 left-4 tyrent-gradient text-white border-0">Active Lease</Badge>
                    </div>
                    <div className="lg:col-span-2 p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h2 className="text-xl font-bold text-foreground font-montserrat mb-1">{lease.property}</h2>
                          <div className="flex items-center gap-2 text-sm text-muted-foreground font-nunito">
                            <MapPin className="h-4 w-4" />{lease.location}
                            <Badge variant="outline" className="text-xs">Unit {lease.unit}</Badge>
                          </div>
                        </div>
                      </div>

                      {/* Payment due alert */}
                      {(daysUntilPayment ?? 999) <= 7 && (
                        <div className="mb-4 flex items-start gap-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 p-3">
                          <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-semibold text-amber-900 dark:text-amber-100 font-montserrat">Payment Due Soon</p>
                            <p className="text-xs text-amber-800 dark:text-amber-200 font-nunito">KES {lease.rent.toLocaleString()} due on {lease.nextPaymentDue}</p>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-4 mb-5">
                        {[
                          { label: "Monthly Rent", value: `KES ${lease.rent.toLocaleString()}` },
                          { label: "Deposit", value: `KES ${lease.deposit.toLocaleString()}` },
                          { label: "Payment Status", value: paymentStatusLabel, valueClass: paymentStatusColor },
                        ].map((s) => (
                          <div key={s.label}>
                            <p className="text-xs text-muted-foreground font-nunito mb-0.5">{s.label}</p>
                            <p className={`text-base font-bold font-montserrat ${(s as any).valueClass ?? "text-foreground"}`}>{s.value}</p>
                          </div>
                        ))}
                      </div>

                      {/* Landlord card */}
                      <div className="rounded-xl border border-border p-4 flex items-center justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-sm font-semibold text-foreground font-montserrat">Your Landlord</p>
                            {lease.landlord.verified && (
                              <Badge variant="outline" className="text-emerald-600 border-emerald-500 text-xs font-nunito">
                                <CheckCircle2 className="h-3 w-3 mr-1" />Verified
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-foreground font-nunito">{lease.landlord.name}</p>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground font-nunito mt-0.5">
                            <Phone className="h-3 w-3" />{lease.landlord.phone}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" className="font-nunito bg-transparent h-8 px-3 text-xs" onClick={() => { setMessageBody(""); setMessageOpen(true) }}>
                            <MessageCircle className="h-3.5 w-3.5 mr-1" />Message
                          </Button>
                          <Button asChild variant="outline" size="sm" className="font-nunito bg-transparent h-8 px-3 text-xs">
                            <a href={`https://wa.me/${lease.landlord.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer">
                              <Phone className="h-3.5 w-3.5 mr-1" />WhatsApp
                            </a>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </motion.div>

          {/* Tabs */}
          <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-6">
            <TabsList className="bg-muted flex-wrap h-auto gap-1">
              <TabsTrigger value="overview" className="font-nunito gap-1.5"><BarChart3 className="h-4 w-4" />Overview</TabsTrigger>
              <TabsTrigger value="payments" className="font-nunito gap-1.5"><DollarSign className="h-4 w-4" />Payments</TabsTrigger>
              <TabsTrigger value="maintenance" className="font-nunito gap-1.5"><Wrench className="h-4 w-4" />Maintenance</TabsTrigger>
              <TabsTrigger value="documents" className="font-nunito gap-1.5"><FileText className="h-4 w-4" />Documents</TabsTrigger>
            </TabsList>

            {/* Overview */}
            <TabsContent value="overview" className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon={CheckCircle2} label="Total Bookings" value={(backendTenant?.stats?.active_bookings ?? 0) + (backendTenant?.stats?.past_bookings ?? 0)} sub={`${backendTenant?.stats?.active_bookings ?? 0} active · ${backendTenant?.stats?.past_bookings ?? 0} past`} color="bg-emerald-500" delay={0.05} />
                <StatCard icon={DollarSign} label="Total Amount" value={`KES ${(totalAmount / 1000).toFixed(0)}K`} sub={`${paymentHistory.length} payments`} color="tyrent-gradient" delay={0.1} />
                <StatCard icon={Clock} label="Pending Bookings" value={pendingBookingsCount} sub={pendingBookingsCount > 0 ? "Awaiting confirmation" : "All confirmed"} color="bg-amber-500" delay={0.15} />
                <StatCard icon={Wrench} label={backendTenant?.stats ? "Past Bookings" : "Maintenance"} value={backendTenant?.stats?.past_bookings ?? activeMaintenanceCount} sub={backendTenant?.stats ? "completed or cancelled" : "active requests"} color="bg-blue-500" delay={0.2} />
              </div>

              {/* Quick actions */}
              <Card>
                <CardContent className="p-6">
                  <h3 className="text-lg font-bold text-foreground font-montserrat mb-4">Quick Actions</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { label: "Message Landlord", icon: MessageCircle, disabled: !lease, onClick: () => { if (!lease) return; setMessageBody(""); setMessageOpen(true) } },
                      { label: "View Documents", icon: FileText, disabled: false, onClick: () => setSelectedTab("documents") },
                    ].map((action) => (
                      <button
                        key={action.label}
                        disabled={action.disabled}
                        onClick={action.onClick}
                        className="flex items-center gap-3 p-4 rounded-xl border border-border hover:bg-muted/40 hover:border-primary/30 transition-all disabled:opacity-40 disabled:cursor-not-allowed text-left"
                      >
                        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                          <action.icon className="h-5 w-5 text-primary" />
                        </div>
                        <span className="font-medium text-foreground font-nunito">{action.label}</span>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Payments */}
            <TabsContent value="payments" className="space-y-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h3 className="text-lg font-bold text-foreground font-montserrat">Payment History</h3>
                      <p className="text-xs text-muted-foreground font-nunito mt-0.5">KES {totalPaid.toLocaleString()} paid total</p>
                    </div>
                    <Button variant="outline" size="sm" className="font-nunito bg-transparent h-8 text-xs" disabled={paymentHistory.length === 0} onClick={() => { const rows = paymentHistory.map((p) => `${p.date}\tKES ${p.amount}\t${p.method}\t${p.reference}\t${p.status}`).join("\n"); downloadText("payments.tsv", `Date\tAmount\tMethod\tReference\tStatus\n${rows}\n`) }}>
                      <Download className="h-3.5 w-3.5 mr-1" />Export
                    </Button>
                  </div>

                  {paymentHistory.length === 0 ? (
                    <div className="text-center py-12">
                      <DollarSign className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                      <p className="font-semibold text-foreground font-montserrat">No payments yet</p>
                      <p className="text-sm text-muted-foreground font-nunito">Your payment history will appear here</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {paymentHistory.map((payment) => {
                        const isPending = payment.note?.includes("PENDING")
                        const isPaid = payment.status === "paid" && !isPending
                        return (
                          <div key={payment.id} className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl border border-border hover:bg-muted/30 transition-colors gap-3">
                            <div className="flex items-center gap-4">
                              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isPaid ? "bg-emerald-50 dark:bg-emerald-950/20" : "bg-amber-50 dark:bg-amber-950/20"}`}>
                                <CheckCircle2 className={`h-5 w-5 ${isPaid ? "text-emerald-600" : "text-amber-600"}`} />
                              </div>
                              <div>
                                <div className="flex items-center gap-2 mb-0.5">
                                  <p className="font-semibold text-foreground font-montserrat">KES {payment.amount.toLocaleString()}</p>
                                  <Badge variant="outline" className={`text-xs font-nunito ${isPending ? "text-amber-600 border-amber-500" : isPaid ? "text-emerald-600 border-emerald-500" : "text-muted-foreground"}`}>
                                    {isPending ? "Pending" : isPaid ? "Confirmed" : payment.status}
                                  </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground font-nunito">{payment.date} · {payment.method} · Ref: {payment.reference}</p>
                              </div>
                            </div>
                            <Button variant="outline" size="sm" className="font-nunito bg-transparent h-8 px-3 text-xs shrink-0" onClick={() => downloadText(`receipt_${payment.reference}.txt`, `Tyrent Receipt\n\nAmount: KES ${payment.amount.toLocaleString()}\nDate: ${payment.date}\nMethod: ${payment.method}\nReference: ${payment.reference}\nStatus: ${payment.status}\n`)}>
                              <Download className="h-3.5 w-3.5 mr-1" />Receipt
                            </Button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Maintenance */}
            <TabsContent value="maintenance" className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-bold text-foreground font-montserrat">Maintenance Requests</h3>
                  <p className="text-xs text-muted-foreground font-nunito mt-0.5">Track and manage requests</p>
                </div>
              </div>
              {maintenanceRequests.length === 0 ? (
                <Card>
                  <CardContent className="p-12 text-center">
                    <Wrench className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                    <p className="font-semibold text-foreground font-montserrat">No maintenance requests</p>
                    <p className="text-sm text-muted-foreground font-nunito">Submit a request and it will appear here</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {maintenanceRequests.map((req) => (
                    <Card key={req.id} className="tyrent-card-hover">
                      <CardContent className="p-5">
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                              <h4 className="font-semibold text-foreground font-montserrat text-sm">{req.title}</h4>
                              <Badge variant="outline" className={`text-xs font-nunito ${req.status === "resolved" ? "text-emerald-600 border-emerald-500" : req.status === "in-progress" ? "text-blue-600 border-blue-500" : "text-amber-600 border-amber-500"}`}>
                                {req.status === "resolved" ? <><CheckCircle2 className="h-3 w-3 mr-1" />Resolved</> : <><Clock className="h-3 w-3 mr-1" />{req.status === "in-progress" ? "In Progress" : "Pending"}</>}
                              </Badge>
                              <Badge variant="outline" className={`text-xs font-nunito ${req.priority === "high" ? "text-red-600 border-red-500" : req.priority === "medium" ? "text-amber-600 border-amber-500" : "text-muted-foreground"}`}>
                                {req.priority} priority
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground font-nunito mb-1">{req.description}</p>
                            <p className="text-xs text-muted-foreground font-nunito">{req.category} · {req.submittedDate}</p>
                          </div>
                          <Button variant="outline" size="sm" className="font-nunito bg-transparent h-8 px-3 text-xs shrink-0" onClick={() => setDetailsRequest(req)}>Details</Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Documents */}
            <TabsContent value="documents" className="space-y-4">
              <Card>
                <CardContent className="p-6">
                  <h3 className="text-lg font-bold text-foreground font-montserrat mb-5">Your Documents</h3>
                  {documents.length === 0 ? (
                    <div className="text-center py-12">
                      <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                      <p className="font-semibold text-foreground font-montserrat">No documents yet</p>
                      <p className="text-sm text-muted-foreground font-nunito">Your lease and other documents will appear here</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {documents.map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between p-4 rounded-xl border border-border hover:bg-muted/30 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl tyrent-gradient flex items-center justify-center shrink-0">
                              <FileText className="h-5 w-5 text-white" />
                            </div>
                            <div>
                              <p className="font-semibold text-foreground font-montserrat text-sm">{doc.name}</p>
                              <p className="text-xs text-muted-foreground font-nunito">{doc.type} · {doc.size} · Uploaded {doc.uploadedDate}</p>
                            </div>
                          </div>
                          <Button variant="outline" size="sm" className="font-nunito bg-transparent h-8 px-3 text-xs" onClick={() => downloadText(`${doc.name.replaceAll(" ", "_")}.txt`, doc.content || `${doc.name}\n\nDemo document.`)}>
                            <Download className="h-3.5 w-3.5 mr-1" />Download
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Message modal */}
          {messageOpen && lease && (
            <>
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={() => setMessageOpen(false)} />
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <Card className="w-full max-w-lg">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-5">
                      <div>
                        <h3 className="text-lg font-bold text-foreground font-montserrat">Message Landlord</h3>
                        <p className="text-sm text-muted-foreground font-nunito">To {lease.landlord.name} via WhatsApp</p>
                      </div>
                      <Button variant="ghost" size="sm" className="font-nunito shrink-0" onClick={() => setMessageOpen(false)}>Close</Button>
                    </div>
                    <label className="block text-xs font-semibold text-foreground font-montserrat mb-1.5">Message</label>
                    <textarea value={messageBody} onChange={(e) => setMessageBody(e.target.value)} rows={5} className="w-full px-4 py-3 border border-input rounded-xl bg-background focus:outline-none focus:ring-2 focus:ring-ring font-nunito text-sm resize-none mb-5" placeholder="Write your message…" />
                    <div className="flex justify-between gap-2">
                      <Button variant="outline" className="bg-transparent font-nunito" onClick={() => setMessageOpen(false)}>Cancel</Button>
                      <Button asChild className="tyrent-gradient text-white font-nunito">
                        <a href={`https://wa.me/${lease.landlord.phone.replace(/\D/g, "")}?text=${encodeURIComponent(messageBody || "Hi, I would like to contact you regarding my lease.")}`} target="_blank" rel="noopener noreferrer">
                          <MessageCircle className="h-4 w-4 mr-2" />Send via WhatsApp
                        </a>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {/* Maintenance details modal */}
          {detailsRequest && (
            <>
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={() => setDetailsRequest(null)} />
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <Card className="w-full max-w-lg">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div>
                        <h3 className="text-lg font-bold text-foreground font-montserrat">{detailsRequest.title}</h3>
                        <p className="text-sm text-muted-foreground font-nunito">{detailsRequest.category} · {detailsRequest.submittedDate}</p>
                      </div>
                      <Button variant="ghost" size="sm" className="font-nunito" onClick={() => setDetailsRequest(null)}>Close</Button>
                    </div>
                    <div className="flex gap-2 mb-3">
                      <Badge variant="outline" className="font-nunito text-xs">Status: {detailsRequest.status}</Badge>
                      <Badge variant="outline" className="font-nunito text-xs">Priority: {detailsRequest.priority}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground font-nunito whitespace-pre-wrap mb-5">{detailsRequest.description}</p>
                    <div className="flex justify-end">
                      <Button variant="outline" className="bg-transparent font-nunito" onClick={() => setDetailsRequest(null)}>Done</Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}