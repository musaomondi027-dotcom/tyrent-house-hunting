"use client"

import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Users,
  Building2,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Eye,
  Ban,
  Shield,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
  ChevronDown,
  RefreshCw,
  Filter,
  UserCheck,
  UserX,
  Home,
  BarChart3,
} from "lucide-react"
import {
  seedAdminDemoDataIfEmpty,
  updateAdminDispute,
  getAdminDisputes,
  type AdminDispute,
  type AdminStats,
  type AdminUser,
  type AdminVerification,
} from "@/lib/admin-storage"
import { requireAuth } from "@/lib/route-guards"
import {
  adminDashboardAnalytics,
  adminListPendingUsers,
  adminListUsers,
  adminRejectUser,
  adminSuspendUser,
  adminVerifyUser,
} from "@/lib/api/admin"
import { backendListApartments, backendListUnits } from "@/lib/api/properties"
import { adminBookingStats, type BookingStats } from "@/lib/api/bookings"

// ── helpers ──────────────────────────────────────────────────────────────────
function getDefaultApiBase() {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")
}
function absolutizeApiUrl(url: string, apiBase: string) {
  if (!url || typeof url !== "string") return url
  return url.startsWith("http://") || url.startsWith("https://")
    ? url
    : `${apiBase}${url.startsWith("/") ? "" : "/"}${url}`
}

type VerificationMetaEntry = {
  nationalId?: string
  phone?: string
  documents: Array<{ label: string; url: string }>
}

function buildVerificationMetaFromUser(u: Record<string, unknown>, apiBase: string): VerificationMetaEntry {
  const abs = (url: string) => absolutizeApiUrl(url, apiBase)
  const docs: Array<{ label: string; url: string }> = []
  const pushIf = (key: string, label: string) => {
    const v = u[key]
    if (typeof v === "string" && v.trim()) docs.push({ label, url: abs(v) })
  }
  pushIf("national_id_image", "National ID Image")
  pushIf("proof_of_ownership", "Proof of Ownership")
  pushIf("kra_pin", "KRA PIN")
  pushIf("profile_picture", "Profile Picture")
  const nid = u.national_id
  const phone = u.phone_number
  return {
    nationalId: typeof nid === "string" && nid ? nid : typeof nid === "number" ? String(nid) : undefined,
    phone: typeof phone === "string" && phone ? phone : undefined,
    documents: docs,
  }
}

function mergeVerificationMeta(users: unknown[], pending: unknown[], apiBase: string): Record<string, VerificationMetaEntry> {
  const out: Record<string, VerificationMetaEntry> = {}
  for (const raw of [...(users ?? []), ...(pending ?? [])]) {
    if (raw && typeof raw === "object" && "id" in raw) {
      out[String((raw as { id: unknown }).id)] = buildVerificationMetaFromUser(raw as Record<string, unknown>, apiBase)
    }
  }
  return out
}

const PAGE_SIZE = 10

type UserFilter = { role: "all" | "landlord" | "tenant"; status: "all" | "active" | "pending" | "suspended" }

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  trend,
  trendValue,
  color,
  delay,
}: {
  icon: React.ElementType
  label: string
  value: string | number
  sub?: string
  trend?: "up" | "down"
  trendValue?: string
  color: string
  delay?: number
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay ?? 0 }}>
      <Card className="tyrent-card-hover overflow-hidden">
        <CardContent className="p-6 relative">
          {/* faint background icon */}
          <div className={`absolute -right-3 -bottom-3 w-20 h-20 rounded-full ${color} opacity-10`} />
          <div className="flex items-start justify-between mb-4">
            <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center shadow-sm`}>
              <Icon className="h-5 w-5 text-white" />
            </div>
            {trend && trendValue && (
              <div className={`flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${trend === "up" ? "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-400" : "text-red-600 bg-red-50 dark:bg-red-950/40 dark:text-red-400"}`}>
                {trend === "up" ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                {trendValue}
              </div>
            )}
          </div>
          <p className="text-sm text-muted-foreground mb-1 font-nunito">{label}</p>
          <p className="text-2xl font-bold text-foreground font-montserrat">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-1 font-nunito">{sub}</p>}
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ── Mini bar chart for analytics ──────────────────────────────────────────────
function MiniBarChart({ data, label, color = "tyrent-gradient" }: { data: number[]; label: string[]; color?: string }) {
  const max = Math.max(...data, 1)
  return (
    <div className="flex items-end justify-between gap-1.5 h-40">
      {data.map((v, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
          <div
            className={`w-full ${color} rounded-t-md transition-all hover:opacity-75`}
            style={{ height: `${Math.round((v / max) * 100)}%`, minHeight: 4 }}
            title={`${label[i]}: ${v}`}
          />
          <span className="text-[10px] text-muted-foreground font-nunito">{label[i]}</span>
        </div>
      ))}
    </div>
  )
}

// ── Filter pill ───────────────────────────────────────────────────────────────
function FilterPill({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-semibold font-nunito transition-all border ${
        active
          ? "bg-foreground text-background border-foreground"
          : "bg-transparent text-muted-foreground border-border hover:border-foreground/40 hover:text-foreground"
      }`}
    >
      {label}
    </button>
  )
}

// ── Main dashboard ────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const router = useRouter()
  const [selectedPeriod, setSelectedPeriod] = useState("month")
  const [banner, setBanner] = useState<{ title: string; message: string; tone?: "error" | "info" } | null>(null)

  const API_BASE = getDefaultApiBase()
  const absolutizeUrl = (url: string) => absolutizeApiUrl(url, API_BASE)
  const isLikelyImageUrl = (url: string) => /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url)

  const [stats, setStats] = useState<AdminStats | null>(null)
  const [allUsers, setAllUsers] = useState<AdminUser[]>([])
  const [pendingVerifications, setPendingVerifications] = useState<AdminVerification[]>([])
  const [disputes, setDisputes] = useState<AdminDispute[]>([])
  const [bookingStats, setBookingStats] = useState({ totalBookings: 0, pendingBookings: 0, paidBookings: 0, totalAmountPaid: 0 })
  const [verificationMeta, setVerificationMeta] = useState<Record<string, VerificationMetaEntry>>({})

  // pagination
  const [userPage, setUserPage] = useState(1)

  // filters
  const [userFilter, setUserFilter] = useState<UserFilter>({ role: "all", status: "all" })

  // modals
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)
  const [selectedVerification, setSelectedVerification] = useState<AdminVerification | null>(null)
  const [selectedDispute, setSelectedDispute] = useState<AdminDispute | null>(null)
  const [verifyNotes, setVerifyNotes] = useState("")
  const [rejectReason, setRejectReason] = useState("")
  const [resolutionText, setResolutionText] = useState("")

  // ── mappers ──────────────────────────────────────────────────────────────
  const mapRole = (role?: string): AdminUser["type"] => {
    const r = (role ?? "").toLowerCase()
    if (r.includes("landlord")) return "landlord"
    return "tenant"
  }

  const toAdminUser = (u: any): AdminUser => {
    const verificationStatus = (u.verification_status ?? "").toString().toLowerCase()
    const status = (u.status ?? "").toString().toLowerCase()
    const created = (u.created_at ?? u.createdAt ?? new Date().toISOString()).toString()
    const verified = verificationStatus === "verified" || verificationStatus === "approved" || Boolean(u.verified)
    let mappedStatus: AdminUser["status"] = "active"
    if (status === "suspended") mappedStatus = "suspended"
    else if (verificationStatus === "pending" || verificationStatus === "under-review") mappedStatus = "pending"
    else if (status === "pending") mappedStatus = "pending"
    return {
      id: String(u.id),
      name: (u.full_name ?? u.fullName ?? u.username ?? u.email ?? "User").toString(),
      email: (u.email ?? "").toString(),
      type: mapRole(u.role),
      status: mappedStatus,
      joinedDate: created,
      verified,
    }
  }

  const toAdminVerification = (u: any): AdminVerification => {
    const verificationStatus = (u.verification_status ?? "").toString().toLowerCase()
    const created = (u.created_at ?? u.createdAt ?? new Date().toISOString()).toString()
    let mappedStatus: AdminVerification["status"] = "pending"
    if (verificationStatus.includes("under")) mappedStatus = "under-review"
    else if (verificationStatus === "verified" || verificationStatus === "approved") mappedStatus = "approved"
    else if (verificationStatus === "rejected") mappedStatus = "rejected"
    return {
      id: String(u.id),
      landlord: (u.full_name ?? u.fullName ?? u.username ?? u.email ?? "Landlord").toString(),
      property: "N/A",
      submittedDate: created,
      documents: Array.isArray(u.documents) ? u.documents.map(String) : [],
      status: mappedStatus,
      notes: (u.verification_notes ?? u.notes ?? "").toString() || undefined,
    }
  }

  // ── load ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    const auth = requireAuth({ role: "admin" })
    if (!auth.ok) { router.replace(auth.redirectTo); return }
    seedAdminDemoDataIfEmpty()

    const load = async () => {
      try {
        const [analytics, users, pending, apartments, units, bStats] = await Promise.all([
          adminDashboardAnalytics(),
          adminListUsers(),
          adminListPendingUsers(),
          backendListApartments().catch(() => []),
          backendListUnits().catch(() => []),
          adminBookingStats(),
        ])

        const totalTenants = (analytics as any)?.total_tenants ?? 0
        const totalLandlords = (analytics as any)?.total_landlords ?? 0
        const totalUsers = totalTenants + totalLandlords
        const totalProperties = Array.isArray(apartments) ? apartments.length : 0
        const allUnits = Array.isArray(units) ? units : []
        const totalUnits = allUnits.length
        const occupiedUnits = allUnits.filter((u: any) => String(u?.status ?? "").toUpperCase() === "OCCUPIED").length
        const occupancyRate = totalUnits > 0 ? Math.round((occupiedUnits / totalUnits) * 1000) / 10 : 0
        const totalRevenue = allUnits.reduce((sum: number, u: any) => {
          const isOccupied = String(u?.status ?? "").toUpperCase() === "OCCUPIED"
          const price = Number(u?.price_per_month ?? 0)
          return sum + (isOccupied && Number.isFinite(price) ? price : 0)
        }, 0)

        setStats({ totalUsers, totalLandlords, totalTenants, totalProperties, totalUnits, occupancyRate, totalRevenue, revenueGrowth: 0 })
        setBookingStats(bStats)
        setVerificationMeta(mergeVerificationMeta(users ?? [], pending ?? [], API_BASE))

        // Sort descending by joinedDate
        const mappedUsers = (users ?? []).map(toAdminUser).sort(
          (a, b) => new Date(b.joinedDate).getTime() - new Date(a.joinedDate).getTime()
        )
        setAllUsers(mappedUsers)
        setPendingVerifications((pending ?? []).map(toAdminVerification))
        setDisputes(getAdminDisputes())
      } catch (err) {
        setBanner({ title: "Failed to load admin data", message: err instanceof Error ? err.message : "Unknown error", tone: "error" })
      }
    }
    load()
  }, [])

  const refreshLists = async () => {
    const [users, pending] = await Promise.all([adminListUsers(), adminListPendingUsers()])
    setVerificationMeta(mergeVerificationMeta(users ?? [], pending ?? [], API_BASE))
    const sorted = (users ?? []).map(toAdminUser).sort(
      (a, b) => new Date(b.joinedDate).getTime() - new Date(a.joinedDate).getTime()
    )
    setAllUsers(sorted)
    setPendingVerifications((pending ?? []).map(toAdminVerification))
  }

  // ── filtered + paginated users ────────────────────────────────────────────
  const filteredUsers = useMemo(() => {
    return allUsers.filter((u) => {
      if (userFilter.role !== "all" && u.type !== userFilter.role) return false
      if (userFilter.status !== "all" && u.status !== userFilter.status) return false
      return true
    })
  }, [allUsers, userFilter])

  const visibleUsers = filteredUsers.slice(0, userPage * PAGE_SIZE)
  const hasMore = visibleUsers.length < filteredUsers.length

  // reset page when filter changes
  useEffect(() => { setUserPage(1) }, [userFilter])

  // ── derived ───────────────────────────────────────────────────────────────
  const derived = useMemo(() => {
    const pendingCount = pendingVerifications.filter((v) => v.status === "pending" || v.status === "under-review").length
    const activeDisputes = disputes.filter((d) => d.status !== "resolved").length
    return { pendingCount, activeDisputes }
  }, [pendingVerifications, disputes])

  const platformMetrics = useMemo(() => {
    const totalPaid = bookingStats.totalAmountPaid
    return [
      { label: "Total Bookings", value: bookingStats.totalBookings.toLocaleString(), change: "+12.5%", trend: "up" as const, icon: BarChart3, color: "bg-violet-500" },
      { label: "Pending Bookings", value: bookingStats.pendingBookings.toLocaleString(), change: "-5%", trend: "down" as const, icon: Clock, color: "bg-amber-500" },
      { label: "Paid Bookings", value: bookingStats.paidBookings.toLocaleString(), change: "+8.2%", trend: "up" as const, icon: CheckCircle2, color: "bg-emerald-500" },
      { label: "Total Revenue", value: `KES ${(totalPaid / 1000000).toFixed(1)}M`, change: "+15.3%", trend: "up" as const, icon: DollarSign, color: "bg-blue-500" },
    ]
  }, [bookingStats])

  // ── actions ───────────────────────────────────────────────────────────────
  const approveUser = async (userId: string) => {
    await adminVerifyUser(userId)
    setBanner({ title: "User approved", message: "Verification approved successfully." })
    await refreshLists()
  }
  const suspendUser = async (userId: string) => {
    await adminSuspendUser(userId)
    setBanner({ title: "User suspended", message: "User suspended." })
    await refreshLists()
  }
  const approveVerification = async (id: string) => {
    await adminVerifyUser(id, { verification_notes: verifyNotes.trim() || undefined })
    setVerifyNotes(""); setSelectedVerification(null)
    setBanner({ title: "Approved", message: "Landlord verification approved." })
    await refreshLists()
  }
  const rejectVerification = async (id: string) => {
    await adminRejectUser(id, { verification_notes: rejectReason.trim() || undefined })
    setRejectReason(""); setSelectedVerification(null)
    setBanner({ title: "Rejected", message: "Landlord verification rejected." })
    await refreshLists()
  }
  const resolveDispute = (id: string) => {
    setDisputes(updateAdminDispute(id, { status: "resolved", resolution: resolutionText.trim() || undefined }))
    setResolutionText(""); setSelectedDispute(null)
    setBanner({ title: "Resolved", message: "Dispute marked as resolved." })
  }

  // ── status badge helper ───────────────────────────────────────────────────
  const statusBadge = (status: AdminUser["status"]) => {
    const map: Record<AdminUser["status"], string> = {
      active: "text-emerald-600 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30",
      pending: "text-amber-600 border-amber-500 bg-amber-50 dark:bg-amber-950/30",
      suspended: "text-red-600 border-red-500 bg-red-50 dark:bg-red-950/30",
    }
    return map[status] ?? ""
  }

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background">
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-1 font-montserrat">Admin Dashboard</h1>
              <p className="text-muted-foreground text-sm font-nunito">Platform overview and management</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="px-4 py-2 border border-input rounded-lg bg-background text-sm font-nunito"
              >
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="year">This Year</option>
              </select>
              <Button variant="outline" size="sm" className="gap-2 bg-transparent font-nunito" onClick={refreshLists}>
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
            </div>
          </div>

          {/* Banner */}
          {banner && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mb-6 rounded-xl border p-4 ${banner.tone === "error" ? "border-red-300 bg-red-50 dark:bg-red-950/30" : "border-border bg-card"}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-foreground font-montserrat">{banner.title}</p>
                  <p className="text-sm text-muted-foreground font-nunito">{banner.message}</p>
                </div>
                <Button variant="ghost" size="sm" className="font-nunito shrink-0" onClick={() => setBanner(null)}>Dismiss</Button>
              </div>
            </motion.div>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard icon={Users} label="Total Users" value={(stats?.totalUsers ?? 0).toLocaleString()} sub={`${stats?.totalLandlords ?? 0} landlords · ${stats?.totalTenants ?? 0} tenants`} trend="up" trendValue="12%" color="tyrent-gradient" delay={0.05} />
            <StatCard icon={Building2} label="Total Properties" value={(stats?.totalProperties ?? 0).toLocaleString()} sub={`${stats?.totalUnits ?? 0} units`} trend="up" trendValue="8%" color="bg-blue-500" delay={0.1} />
            <StatCard icon={DollarSign} label="Platform Revenue" value={`KES ${(((stats?.totalRevenue ?? 0) as number) / 1000000).toFixed(1)}M`} sub="this month" trend="up" trendValue={`${stats?.revenueGrowth ?? 0}%`} color="bg-emerald-500" delay={0.15} />
            <StatCard icon={AlertTriangle} label="Pending Actions" value={derived.pendingCount} sub={`${derived.activeDisputes} active disputes`} color="bg-amber-500" delay={0.2} />
          </div>

          {/* Booking metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {platformMetrics.map((m, i) => (
              <motion.div key={m.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.05 }}>
                <Card>
                  <CardContent className="p-5 flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-xl ${m.color} flex items-center justify-center shrink-0`}>
                      <m.icon className="h-5 w-5 text-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground font-nunito truncate">{m.label}</p>
                      <p className="text-xl font-bold text-foreground font-montserrat">{m.value}</p>
                    </div>
                    <div className={`flex items-center gap-0.5 text-xs font-semibold shrink-0 ${m.trend === "up" ? "text-emerald-600" : "text-red-500"}`}>
                      {m.trend === "up" ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                      {m.change}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Main Tabs */}
          <Tabs defaultValue="users" className="space-y-6">
            <TabsList className="bg-muted flex-wrap h-auto gap-1">
              <TabsTrigger value="users" className="font-nunito gap-1.5"><Users className="h-4 w-4" />Users</TabsTrigger>
              <TabsTrigger value="verifications" className="font-nunito gap-1.5"><Shield className="h-4 w-4" />Verifications {derived.pendingCount > 0 && <span className="ml-1 bg-amber-500 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5">{derived.pendingCount}</span>}</TabsTrigger>
              <TabsTrigger value="disputes" className="font-nunito gap-1.5"><AlertTriangle className="h-4 w-4" />Disputes</TabsTrigger>
              <TabsTrigger value="analytics" className="font-nunito gap-1.5"><BarChart3 className="h-4 w-4" />Analytics</TabsTrigger>
            </TabsList>

            {/* ── USERS TAB ── */}
            <TabsContent value="users" className="space-y-4">
              <Card>
                <CardContent className="p-6">
                  {/* Filter bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                    <div>
                      <h3 className="text-lg font-bold text-foreground font-montserrat">Users</h3>
                      <p className="text-xs text-muted-foreground font-nunito mt-0.5">
                        {filteredUsers.length} of {allUsers.length} users · sorted by newest first
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs text-muted-foreground font-nunito flex items-center gap-1"><Filter className="h-3 w-3" />Role:</span>
                        {(["all", "tenant", "landlord"] as const).map((r) => (
                          <FilterPill key={r} label={r === "all" ? "All" : r.charAt(0).toUpperCase() + r.slice(1)} active={userFilter.role === r} onClick={() => setUserFilter(f => ({ ...f, role: r }))} />
                        ))}
                      </div>
                      <div className="w-px h-5 bg-border hidden sm:block" />
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs text-muted-foreground font-nunito">Status:</span>
                        {(["all", "active", "pending", "suspended"] as const).map((s) => (
                          <FilterPill key={s} label={s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1)} active={userFilter.status === s} onClick={() => setUserFilter(f => ({ ...f, status: s }))} />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Table header */}
                  <div className="hidden md:grid grid-cols-[2fr_2fr_1fr_1fr_auto] gap-4 px-4 py-2 text-xs font-semibold text-muted-foreground font-nunito uppercase tracking-wide border-b border-border mb-2">
                    <span>User</span>
                    <span>Email</span>
                    <span>Role</span>
                    <span>Status</span>
                    <span>Actions</span>
                  </div>

                  <div className="space-y-2">
                    {visibleUsers.length === 0 && (
                      <div className="text-center py-16 text-muted-foreground font-nunito text-sm">No users match the current filters.</div>
                    )}
                    {visibleUsers.map((user, idx) => (
                      <motion.div
                        key={user.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.02 }}
                        className="grid grid-cols-1 md:grid-cols-[2fr_2fr_1fr_1fr_auto] gap-3 items-center px-4 py-3 rounded-xl border border-border hover:bg-muted/40 transition-colors"
                      >
                        {/* Name + avatar */}
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full tyrent-gradient flex items-center justify-center text-white font-bold text-sm font-montserrat shrink-0">
                            {user.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-foreground font-montserrat truncate">{user.name}</p>
                            <p className="text-[11px] text-muted-foreground font-nunito">
                              {new Date(user.joinedDate).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}
                            </p>
                          </div>
                        </div>

                        {/* Email */}
                        <p className="text-sm text-muted-foreground font-nunito truncate">{user.email}</p>

                        {/* Role */}
                        <div className="flex items-center gap-1.5">
                          {user.type === "landlord" ? <Building2 className="h-3.5 w-3.5 text-muted-foreground" /> : <Home className="h-3.5 w-3.5 text-muted-foreground" />}
                          <span className="text-sm text-foreground font-nunito capitalize">{user.type}</span>
                          {user.verified && <span title="Verified"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /></span>}
                        </div>

                        {/* Status */}
                        <Badge variant="outline" className={`text-xs w-fit font-nunito ${statusBadge(user.status)}`}>
                          {user.status}
                        </Badge>

                        {/* Actions */}
                        <div className="flex gap-1.5 flex-wrap">
                          <Button variant="outline" size="sm" className="h-8 px-2.5 font-nunito bg-transparent text-xs" onClick={() => setSelectedUser(user)}>
                            <Eye className="h-3.5 w-3.5 mr-1" />View
                          </Button>
                          {user.status === "pending" && (
                            <Button variant="outline" size="sm" className="h-8 px-2.5 text-emerald-600 border-emerald-500 font-nunito bg-transparent text-xs" onClick={() => approveUser(user.id)}>
                              <UserCheck className="h-3.5 w-3.5 mr-1" />Approve
                            </Button>
                          )}
                          <Button variant="outline" size="sm" className="h-8 px-2.5 text-red-600 border-red-500 font-nunito bg-transparent text-xs" onClick={() => suspendUser(user.id)}>
                            <Ban className="h-3.5 w-3.5 mr-1" />Suspend
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Load more */}
                  {hasMore && (
                    <div className="mt-4 flex items-center justify-center">
                      <Button variant="outline" className="gap-2 font-nunito bg-transparent" onClick={() => setUserPage(p => p + 1)}>
                        <ChevronDown className="h-4 w-4" />
                        Load more ({filteredUsers.length - visibleUsers.length} remaining)
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── VERIFICATIONS TAB ── */}
            <TabsContent value="verifications" className="space-y-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-lg font-bold text-foreground font-montserrat">Pending Verifications</h3>
                      <p className="text-xs text-muted-foreground font-nunito mt-0.5">Landlord identity verification requests</p>
                    </div>
                    <Badge className="bg-amber-500 text-white border-0 font-nunito">{pendingVerifications.length} pending</Badge>
                  </div>

                  <div className="space-y-3">
                    {pendingVerifications.length === 0 && (
                      <div className="text-center py-16 text-muted-foreground font-nunito text-sm">No pending verifications.</div>
                    )}
                    {pendingVerifications.map((v) => (
                      <div key={v.id} className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-xl border border-border hover:bg-muted/30 transition-colors gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1.5">
                            <p className="font-semibold text-foreground font-montserrat text-sm">{v.landlord}</p>
                            <Badge variant="outline" className={`text-xs font-nunito ${v.status === "under-review" ? "text-blue-600 border-blue-500" : "text-amber-600 border-amber-500"}`}>
                              {v.status === "under-review" ? <><Clock className="h-3 w-3 mr-1" />Under Review</> : <><Clock className="h-3 w-3 mr-1" />Pending</>}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground font-nunito">Submitted: {new Date(v.submittedDate).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}</p>
                        </div>
                        <div className="flex gap-2">
                          <Button variant="outline" size="sm" className="font-nunito bg-transparent text-xs h-8" onClick={() => { setSelectedVerification(v); setVerifyNotes(v.notes ?? ""); setRejectReason("") }}>
                            <Eye className="h-3.5 w-3.5 mr-1" />Review
                          </Button>
                          <Button size="sm" className="tyrent-gradient text-white font-nunito text-xs h-8" onClick={() => approveVerification(v.id)}>
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />Approve
                          </Button>
                          <Button variant="outline" size="sm" className="text-red-600 border-red-500 font-nunito bg-transparent text-xs h-8" onClick={() => rejectVerification(v.id)}>
                            <XCircle className="h-3.5 w-3.5 mr-1" />Reject
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── DISPUTES TAB ── */}
            <TabsContent value="disputes" className="space-y-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h3 className="text-lg font-bold text-foreground font-montserrat">Active Disputes</h3>
                      <p className="text-xs text-muted-foreground font-nunito mt-0.5">Tenant–landlord conflict resolution</p>
                    </div>
                    <Badge className="bg-red-500 text-white border-0 font-nunito">{disputes.length} active</Badge>
                  </div>

                  <div className="space-y-3">
                    {disputes.map((d) => (
                      <div key={d.id} className="flex flex-col md:flex-row md:items-start justify-between p-4 rounded-xl border border-border hover:bg-muted/30 transition-colors gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <p className="font-semibold text-foreground font-montserrat text-sm">{d.issue}</p>
                            <Badge variant="outline" className={`text-xs font-nunito ${d.priority === "high" ? "text-red-600 border-red-500" : "text-amber-600 border-amber-500"}`}>{d.priority} priority</Badge>
                            <Badge variant="outline" className={`text-xs font-nunito ${d.status === "investigating" ? "text-blue-600 border-blue-500" : "text-amber-600 border-amber-500"}`}>{d.status}</Badge>
                          </div>
                          <div className="text-xs text-muted-foreground font-nunito space-y-0.5">
                            <p>Tenant: {d.tenant} · Landlord: {d.landlord}</p>
                            <p>Property: {d.property} · Submitted: {d.submittedDate}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" className="tyrent-gradient text-white font-nunito text-xs h-8" onClick={() => { setSelectedDispute(d); setResolutionText("") }}>
                            <Shield className="h-3.5 w-3.5 mr-1" />Resolve
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ── ANALYTICS TAB ── */}
            <TabsContent value="analytics" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Revenue bar chart */}
                <Card className="lg:col-span-2">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h3 className="text-lg font-bold text-foreground font-montserrat">Revenue Growth</h3>
                        <p className="text-xs text-muted-foreground font-nunito mt-0.5">Monthly platform revenue (KES)</p>
                      </div>
                      <Badge variant="outline" className="text-emerald-600 border-emerald-500 font-nunito">
                        <TrendingUp className="h-3 w-3 mr-1" />+15.3% YTD
                      </Badge>
                    </div>
                    <MiniBarChart
                      data={[45, 52, 48, 65, 58, 72, 68, 85, 78, 92, 88, 95]}
                      label={["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]}
                      color="tyrent-gradient"
                    />
                  </CardContent>
                </Card>

                {/* Occupancy donut-style */}
                <Card>
                  <CardContent className="p-6 flex flex-col">
                    <h3 className="text-lg font-bold text-foreground font-montserrat mb-1">Occupancy</h3>
                    <p className="text-xs text-muted-foreground font-nunito mb-6">Units currently occupied</p>
                    <div className="flex-1 flex flex-col items-center justify-center">
                      <div className="relative w-32 h-32 mb-6">
                        <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                          <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" className="text-muted/40" strokeWidth="12" />
                          <circle
                            cx="50" cy="50" r="40" fill="none"
                            stroke="url(#occ-grad)"
                            strokeWidth="12"
                            strokeLinecap="round"
                            strokeDasharray={`${2 * Math.PI * 40}`}
                            strokeDashoffset={`${2 * Math.PI * 40 * (1 - (stats?.occupancyRate ?? 0) / 100)}`}
                            className="transition-all duration-1000"
                          />
                          <defs>
                            <linearGradient id="occ-grad" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#c9962a" />
                              <stop offset="100%" stopColor="#f5d485" />
                            </linearGradient>
                          </defs>
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-2xl font-bold text-foreground font-montserrat">{stats?.occupancyRate ?? 0}%</span>
                        </div>
                      </div>
                      <div className="w-full space-y-2">
                        <div className="flex justify-between text-sm font-nunito">
                          <span className="text-muted-foreground">Occupied</span>
                          <span className="font-semibold">{Math.round((stats?.occupancyRate ?? 0) / 100 * (stats?.totalUnits ?? 0))} units</span>
                        </div>
                        <div className="flex justify-between text-sm font-nunito">
                          <span className="text-muted-foreground">Total units</span>
                          <span className="font-semibold">{stats?.totalUnits ?? 0}</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* User breakdown */}
                <Card>
                  <CardContent className="p-6">
                    <h3 className="text-lg font-bold text-foreground font-montserrat mb-1">User Breakdown</h3>
                    <p className="text-xs text-muted-foreground font-nunito mb-6">Landlords vs tenants</p>
                    <div className="space-y-5">
                      <div>
                        <div className="flex justify-between mb-2 text-sm font-nunito">
                          <span className="text-muted-foreground flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" />Landlords</span>
                          <span className="font-bold text-foreground">{stats?.totalLandlords ?? 0}</span>
                        </div>
                        <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${((stats?.totalLandlords ?? 0) / Math.max(1, stats?.totalUsers ?? 1)) * 100}%` }}
                            transition={{ duration: 1, delay: 0.3 }}
                            className="h-full tyrent-gradient rounded-full"
                          />
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 font-nunito text-right">
                          {Math.round(((stats?.totalLandlords ?? 0) / Math.max(1, stats?.totalUsers ?? 1)) * 100)}% of total
                        </p>
                      </div>
                      <div>
                        <div className="flex justify-between mb-2 text-sm font-nunito">
                          <span className="text-muted-foreground flex items-center gap-1.5"><Home className="h-3.5 w-3.5" />Tenants</span>
                          <span className="font-bold text-foreground">{stats?.totalTenants ?? 0}</span>
                        </div>
                        <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${((stats?.totalTenants ?? 0) / Math.max(1, stats?.totalUsers ?? 1)) * 100}%` }}
                            transition={{ duration: 1, delay: 0.4 }}
                            className="h-full bg-blue-500 rounded-full"
                          />
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1 font-nunito text-right">
                          {Math.round(((stats?.totalTenants ?? 0) / Math.max(1, stats?.totalUsers ?? 1)) * 100)}% of total
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Booking funnel */}
                <Card className="lg:col-span-2">
                  <CardContent className="p-6">
                    <h3 className="text-lg font-bold text-foreground font-montserrat mb-1">Booking Pipeline</h3>
                    <p className="text-xs text-muted-foreground font-nunito mb-6">From total bookings to paid</p>
                    <div className="space-y-4">
                      {[
                        { label: "Total Bookings", value: bookingStats.totalBookings, color: "bg-violet-500", max: bookingStats.totalBookings },
                        { label: "Paid Bookings", value: bookingStats.paidBookings, color: "bg-emerald-500", max: bookingStats.totalBookings },
                        { label: "Pending Bookings", value: bookingStats.pendingBookings, color: "bg-amber-500", max: bookingStats.totalBookings },
                      ].map((row) => (
                        <div key={row.label}>
                          <div className="flex justify-between mb-1.5 text-sm font-nunito">
                            <span className="text-muted-foreground">{row.label}</span>
                            <span className="font-bold text-foreground">{row.value.toLocaleString()}</span>
                          </div>
                          <div className="h-2.5 bg-muted rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${row.max > 0 ? (row.value / row.max) * 100 : 0}%` }}
                              transition={{ duration: 0.9, delay: 0.2 }}
                              className={`h-full ${row.color} rounded-full`}
                            />
                          </div>
                        </div>
                      ))}
                      <div className="pt-3 border-t border-border flex items-center justify-between">
                        <span className="text-sm text-muted-foreground font-nunito">Total Revenue</span>
                        <span className="text-xl font-bold text-foreground font-montserrat">KES {(bookingStats.totalAmountPaid / 1000).toFixed(0)}K</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>

          {/* ── User modal ── */}
          {selectedUser && (
            <>
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={() => setSelectedUser(null)} />
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-5">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full tyrent-gradient flex items-center justify-center text-white font-bold font-montserrat text-lg">
                          {selectedUser.name.charAt(0)}
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-foreground font-montserrat">{selectedUser.name}</h3>
                          <p className="text-sm text-muted-foreground font-nunito">{selectedUser.email}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" className="font-nunito shrink-0" onClick={() => setSelectedUser(null)}>Close</Button>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-5">
                      <Badge variant="outline" className="capitalize font-nunito">{selectedUser.type}</Badge>
                      <Badge variant="outline" className={`font-nunito ${statusBadge(selectedUser.status)}`}>{selectedUser.status}</Badge>
                      {selectedUser.verified && <Badge variant="outline" className="text-emerald-600 border-emerald-500 font-nunito"><CheckCircle2 className="h-3 w-3 mr-1" />Verified</Badge>}
                    </div>

                    {(verificationMeta[selectedUser.id]?.nationalId || verificationMeta[selectedUser.id]?.phone) && (
                      <div className="grid grid-cols-2 gap-3 mb-5">
                        {verificationMeta[selectedUser.id]?.nationalId && (
                          <div className="rounded-lg border border-border p-3">
                            <p className="text-[11px] text-muted-foreground font-nunito mb-0.5">National ID</p>
                            <p className="text-sm font-semibold font-nunito">{verificationMeta[selectedUser.id]?.nationalId}</p>
                          </div>
                        )}
                        {verificationMeta[selectedUser.id]?.phone && (
                          <div className="rounded-lg border border-border p-3">
                            <p className="text-[11px] text-muted-foreground font-nunito mb-0.5">Phone</p>
                            <p className="text-sm font-semibold font-nunito">{verificationMeta[selectedUser.id]?.phone}</p>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 mb-4">
                      {(verificationMeta[selectedUser.id]?.documents ?? []).map((doc) => (
                        <Button key={doc.url} variant="outline" size="sm" className="font-nunito bg-transparent text-xs" asChild>
                          <a href={absolutizeUrl(doc.url)} target="_blank" rel="noreferrer">
                            <FileText className="h-3.5 w-3.5 mr-1" />{doc.label}
                          </a>
                        </Button>
                      ))}
                      {(verificationMeta[selectedUser.id]?.documents ?? []).length === 0 && (
                        <p className="text-xs text-muted-foreground font-nunito">No documents available.</p>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground font-nunito mb-6">
                      Joined: {new Date(selectedUser.joinedDate).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}
                    </p>

                    <div className="flex gap-2 justify-end">
                      {selectedUser.status === "pending" && (
                        <Button variant="outline" className="text-emerald-600 border-emerald-500 font-nunito bg-transparent" onClick={() => { approveUser(selectedUser.id); setSelectedUser(null) }}>
                          <UserCheck className="h-4 w-4 mr-1" />Approve
                        </Button>
                      )}
                      <Button variant="outline" className="text-red-600 border-red-500 font-nunito bg-transparent" onClick={() => { suspendUser(selectedUser.id); setSelectedUser(null) }}>
                        <Ban className="h-4 w-4 mr-1" />Suspend
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {/* ── Verification modal ── */}
          {selectedVerification && (
            <>
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={() => setSelectedVerification(null)} />
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <Card className="w-full max-w-xl max-h-[90vh] overflow-y-auto">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-5">
                      <div>
                        <h3 className="text-lg font-bold text-foreground font-montserrat">Review Verification</h3>
                        <p className="text-sm text-muted-foreground font-nunito">{selectedVerification.landlord}</p>
                      </div>
                      <Button variant="ghost" size="sm" className="font-nunito shrink-0" onClick={() => setSelectedVerification(null)}>Close</Button>
                    </div>

                    {(verificationMeta[selectedVerification.id]?.nationalId || verificationMeta[selectedVerification.id]?.phone) && (
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        {verificationMeta[selectedVerification.id]?.nationalId && (
                          <div className="rounded-lg border border-border p-3">
                            <p className="text-[11px] text-muted-foreground font-nunito mb-0.5">National ID</p>
                            <p className="text-sm font-semibold font-nunito">{verificationMeta[selectedVerification.id]?.nationalId}</p>
                          </div>
                        )}
                        {verificationMeta[selectedVerification.id]?.phone && (
                          <div className="rounded-lg border border-border p-3">
                            <p className="text-[11px] text-muted-foreground font-nunito mb-0.5">Phone</p>
                            <p className="text-sm font-semibold font-nunito">{verificationMeta[selectedVerification.id]?.phone}</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Document links */}
                    <div className="flex flex-wrap gap-2 mb-4">
                      {(verificationMeta[selectedVerification.id]?.documents ?? []).map((doc) => (
                        <Button key={doc.url} variant="outline" size="sm" className="font-nunito bg-transparent text-xs" asChild>
                          <a href={absolutizeUrl(doc.url)} target="_blank" rel="noreferrer">
                            <FileText className="h-3.5 w-3.5 mr-1" />{doc.label}
                          </a>
                        </Button>
                      ))}
                    </div>

                    {/* Image previews */}
                    {(verificationMeta[selectedVerification.id]?.documents ?? []).some((d) => isLikelyImageUrl(d.url)) && (
                      <div className="grid grid-cols-2 gap-3 mb-4">
                        {(verificationMeta[selectedVerification.id]?.documents ?? []).filter((d) => isLikelyImageUrl(d.url)).slice(0, 4).map((d) => (
                          <a key={d.url} href={absolutizeUrl(d.url)} target="_blank" rel="noreferrer" className="rounded-xl border border-border overflow-hidden hover:opacity-80 transition-opacity">
                            <img src={absolutizeUrl(d.url)} alt={d.label} className="w-full h-36 object-cover" />
                            <div className="px-3 py-1.5 text-[11px] text-muted-foreground font-nunito">{d.label}</div>
                          </a>
                        ))}
                      </div>
                    )}

                    <div className="space-y-3 mb-5">
                      <div>
                        <label className="block text-xs font-semibold text-foreground font-montserrat mb-1.5">Internal notes</label>
                        <textarea value={verifyNotes} onChange={(e) => setVerifyNotes(e.target.value)} rows={3} className="w-full px-4 py-2.5 border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring font-nunito text-sm resize-none" placeholder="Optional internal notes" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-foreground font-montserrat mb-1.5">Rejection reason</label>
                        <textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} className="w-full px-4 py-2.5 border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring font-nunito text-sm resize-none" placeholder="Required only when rejecting" />
                      </div>
                    </div>

                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" className="text-red-600 border-red-500 font-nunito bg-transparent" onClick={() => rejectVerification(selectedVerification.id)}>
                        <XCircle className="h-4 w-4 mr-1" />Reject
                      </Button>
                      <Button className="tyrent-gradient text-white font-nunito" onClick={() => approveVerification(selectedVerification.id)}>
                        <CheckCircle2 className="h-4 w-4 mr-1" />Approve
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}

          {/* ── Dispute modal ── */}
          {selectedDispute && (
            <>
              <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={() => setSelectedDispute(null)} />
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <Card className="w-full max-w-lg">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4 mb-5">
                      <div>
                        <h3 className="text-lg font-bold text-foreground font-montserrat">Resolve Dispute</h3>
                        <p className="text-sm text-muted-foreground font-nunito">{selectedDispute.issue}</p>
                      </div>
                      <Button variant="ghost" size="sm" className="font-nunito shrink-0" onClick={() => setSelectedDispute(null)}>Close</Button>
                    </div>

                    <div className="rounded-xl border border-border p-4 mb-5 space-y-1 text-sm font-nunito">
                      <p><span className="text-muted-foreground">Tenant:</span> {selectedDispute.tenant}</p>
                      <p><span className="text-muted-foreground">Landlord:</span> {selectedDispute.landlord}</p>
                      <p><span className="text-muted-foreground">Property:</span> {selectedDispute.property}</p>
                      <p><span className="text-muted-foreground">Status:</span> {selectedDispute.status}</p>
                    </div>

                    <div className="mb-5">
                      <label className="block text-xs font-semibold text-foreground font-montserrat mb-1.5">Resolution summary</label>
                      <textarea value={resolutionText} onChange={(e) => setResolutionText(e.target.value)} rows={4} className="w-full px-4 py-2.5 border border-input rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring font-nunito text-sm resize-none" placeholder="Describe how this dispute was resolved…" />
                    </div>

                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" className="bg-transparent font-nunito" onClick={() => setSelectedDispute(null)}>Cancel</Button>
                      <Button className="tyrent-gradient text-white font-nunito" onClick={() => resolveDispute(selectedDispute.id)}>
                        <Shield className="h-4 w-4 mr-2" />Mark Resolved
                      </Button>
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