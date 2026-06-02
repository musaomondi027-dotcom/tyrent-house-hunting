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
  Building2, Home, Calendar, Plus, Eye, Edit, MoreVertical,
  CheckCircle2, Clock, XCircle, MapPin, Phone, ArrowUpRight,
  BarChart3, TrendingUp, Users, RefreshCw,
} from "lucide-react"
import { PageRoutes } from "@/constants/page-routes"
import {
  getLandlordBookings, getLandlordProperties,
  type LandlordBooking, type LandlordProperty, updateBookingStatus,
} from "@/lib/landlord-storage"
import { requireAuth } from "@/lib/route-guards"
import { backendLandlordDashboard, backendLandlordAnalytics, type BackendLandlordDashboard, type BackendAnalyticsData } from "@/lib/api/dashboard"
import { backendGetMyProfile, backendGetUserById } from "@/lib/api/users"
import { ApiError } from "@/lib/api/client"
import { backendListApartments, type BackendApartment } from "@/lib/api/properties"
import { backendApproveBooking, backendCancelBooking, backendLandlordBookings, backendConfirmBooking } from "@/lib/api/bookings"

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({
  icon: Icon, label, value, sub, badge, color, delay,
}: {
  icon: React.ElementType; label: string; value: string | number
  sub?: string; badge?: React.ReactNode; color: string; delay?: number
}) {
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay ?? 0 }}>
      <Card className="tyrent-card-hover overflow-hidden">
        <CardContent className="p-6 relative">
          <div className={`absolute -right-3 -bottom-3 w-20 h-20 rounded-full ${color} opacity-10`} />
          <div className="flex items-start justify-between mb-4">
            <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center shadow-sm`}>
              <Icon className="h-5 w-5 text-white" />
            </div>
            {badge}
          </div>
          <p className="text-sm text-muted-foreground mb-1 font-nunito">{label}</p>
          <p className="text-2xl font-bold text-foreground font-montserrat">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-1 font-nunito">{sub}</p>}
        </CardContent>
      </Card>
    </motion.div>
  )
}

// ── Occupancy ring ────────────────────────────────────────────────────────────
function OccupancyRing({ rate }: { rate: number }) {
  return (
    <div className="relative w-24 h-24">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" className="text-muted/40" strokeWidth="10" />
        <circle
          cx="50" cy="50" r="38" fill="none"
          stroke="url(#occ-land)"
          strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${2 * Math.PI * 38}`}
          strokeDashoffset={`${2 * Math.PI * 38 * (1 - rate / 100)}`}
          className="transition-all duration-1000"
        />
        <defs>
          <linearGradient id="occ-land" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#c9962a" /><stop offset="100%" stopColor="#f5d485" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-base font-bold text-foreground font-montserrat">{rate.toFixed(0)}%</span>
      </div>
    </div>
  )
}

export default function LandlordDashboard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [selectedPeriod, setSelectedPeriod] = useState("month")
  const [properties, setProperties] = useState<LandlordProperty[]>([])
  const [bookings, setBookings] = useState<LandlordBooking[]>([])
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ title: string; message: string; tone?: "success" | "error" | "info" } | null>(null)
  const [backendStats, setBackendStats] = useState<BackendLandlordDashboard["stats"] | null>(null)
  const [backendProfileName, setBackendProfileName] = useState<string>("")
  const [backendApartments, setBackendApartments] = useState<BackendApartment[]>([])
  const [verificationState, setVerificationState] = useState<"pending" | "rejected" | "verified" | "suspended" | null>(null)
  const [localProfileName, setLocalProfileName] = useState("")
  const [usingBackendData, setUsingBackendData] = useState(false)
  const [bookingActionLoading, setBookingActionLoading] = useState<string | null>(null)
  const [analyticsData, setAnalyticsData] = useState<BackendAnalyticsData | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)

  useEffect(() => {
    const auth = requireAuth({ role: "landlord" })
    if (!auth.ok) { router.replace(auth.redirectTo); return }

    const loadBackendDashboard = async () => {
      try {
        const me = await backendGetMyProfile()
        const verification = (me.verification_status ?? "").toString().toUpperCase()
        const status = (me.status ?? "").toString().toUpperCase()
        if (status === "SUSPENDED") {
          setVerificationState("suspended")
          setBanner({ title: "Account suspended", message: "Your landlord account is suspended. Please contact support.", tone: "error" })
          return
        }
        if (verification === "VERIFIED") setVerificationState("verified")
        else if (verification === "REJECTED") setVerificationState("rejected")
        else setVerificationState("pending")
        if (verification && verification !== "VERIFIED") return

        const data = await backendLandlordDashboard()
        setUsingBackendData(true)
        setBackendStats(data.stats ?? null)
        setBackendProfileName(data.profile?.full_name ?? "")
        try {
          const [apts, rawBookings] = await Promise.all([
            backendListApartments(),
            backendLandlordBookings().catch(() => []),
          ])
          setBackendApartments(Array.isArray(apts) ? apts : [])
          const bookingsArray = Array.isArray(rawBookings) ? rawBookings : []
          const tenantIds = Array.from(new Set(bookingsArray.map((b: any) => String(b.tenant || "")).filter(Boolean)))
          const tenantMap = new Map<string, { name: string; phone: string }>()
          await Promise.all(tenantIds.map(async (id) => {
            try {
              const user = await backendGetUserById(id)
              tenantMap.set(id, { name: user.full_name || user.username || user.email || "Tenant", phone: user.phone_number || "N/A" })
            } catch { tenantMap.set(id, { name: `Tenant ${id.slice(0, 8)}`, phone: "N/A" }) }
          }))
          const unitMap = new Map<string, { unit: string; propertyId: string; propertyName: string }>()
          for (const apt of Array.isArray(apts) ? apts : []) {
            for (const u of apt.units ?? []) {
              unitMap.set(String(u.id), { unit: String((u as any).unit_number_or_id ?? u.id), propertyId: String(apt.id), propertyName: apt.name })
            }
          }
          const mappedBookings: LandlordBooking[] = bookingsArray.map((b: any) => {
            const m = unitMap.get(String(b.unit))
            const bookingStatus = String(b.booking_status || "").toUpperCase()
            const tenantInfo = tenantMap.get(String(b.tenant || "")) ?? { name: "Tenant", phone: "N/A" }
            return {
              id: String(b.id), tenant: tenantInfo.name, propertyId: m?.propertyId || "",
              propertyName: m?.propertyName || "Property", unit: m?.unit || String(b.unit).slice(0, 8),
              moveInDate: String(b.move_in_date || ""), amount: Number(b.booking_amount ?? 0),
              status: bookingStatus === "PENDING" ? "pending" : bookingStatus === "CANCELLED" ? "declined" : "approved",
              submittedDate: String((b.created_at || b.reservation_date || "").slice(0, 10)),
              phone: tenantInfo.phone, reference: String(b.booking_confirmation_code || "").toUpperCase(),
            }
          }) as LandlordBooking[]
          setBookings(mappedBookings)
        } catch { setBackendApartments([]); setBookings([]) }
        setProperties([]); setSelectedPropertyId(null)
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setBanner({ title: "Access restricted", message: "Landlord dashboard requires a verified landlord account.", tone: "error" })
          setVerificationState("pending"); return
        }
        setUsingBackendData(false); setBackendApartments([])
        const nextProperties = getLandlordProperties()
        const nextBookings = getLandlordBookings()
        setProperties(nextProperties); setBookings(nextBookings)
        setSelectedPropertyId(nextProperties[0]?.id ?? null)
      }
    }
    void loadBackendDashboard()
    try {
      const raw = localStorage.getItem("tyrent_landlord_profile_v1")
      if (raw) { const parsed = JSON.parse(raw) as { fullName?: string }; setLocalProfileName(parsed.fullName ?? "") }
    } catch {}
  }, [])

  useEffect(() => {
    const created = searchParams.get("created")
    const registered = searchParams.get("registered")
    if (created === "1") setBanner({ title: "Listing published", message: "Your property is now live.", tone: "success" })
    else if (registered === "1") setBanner({ title: "Application submitted", message: "Your landlord application was saved.", tone: "success" })
    else setBanner(null)
  }, [searchParams])

  // Fetch analytics data from API
  useEffect(() => {
    if (verificationState !== "verified") return
    const loadAnalytics = async () => {
      setAnalyticsLoading(true)
      try {
        const data = await backendLandlordAnalytics(selectedPeriod as "week" | "month" | "year")
        setAnalyticsData(data)
      } catch {
        // Analytics endpoint may not exist, use fallback data
        setAnalyticsData(null)
      } finally {
        setAnalyticsLoading(false)
      }
    }
    void loadAnalytics()
  }, [selectedPeriod, verificationState])

  const computedProperties = useMemo(() => properties.map((p) => {
    const totalUnits = p.units.length
    const occupiedUnits = p.units.filter((u) => u.status === "occupied").length
    const vacantUnits = totalUnits - occupiedUnits
    const monthlyRevenue = p.units.reduce((sum, u) => sum + (u.status === "occupied" ? u.rent : 0), 0)
    const firstImage = (p.imageUrls && p.imageUrls[0]) || p.imageNames[0] || ""
    const image = firstImage ? (firstImage.startsWith("http") || firstImage.startsWith("/") ? firstImage : `/${firstImage}`) : "/placeholder.svg"
    return { ...p, totalUnits, occupiedUnits, vacantUnits, monthlyRevenue, image, location: `${p.area}, ${p.county}` }
  }), [properties])

  const backendComputedProperties = useMemo(() => {
    const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")
    const abs = (url?: string | null) => !url ? "" : url.startsWith("http") ? url : `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`
    return backendApartments.map((a) => {
      const units = Array.isArray(a.units) ? a.units : []
      const totalUnits = units.length
      const occupiedUnits = units.filter((u) => String((u as any).status ?? "").toUpperCase() === "OCCUPIED").length
      const vacantUnits = units.filter((u) => String((u as any).status ?? "").toUpperCase() === "VACANT").length
      const monthlyRevenue = units.reduce((sum, u) => {
        const price = Number((u as any).price_per_month ?? 0)
        return sum + (String((u as any).status ?? "").toUpperCase() === "OCCUPIED" ? price : 0)
      }, 0)
      return { id: a.id, name: a.name, image: abs(a.exterior_image_url || a.exterior_image) || "/placeholder.svg", location: (a.address ?? "") || "No address", totalUnits, occupiedUnits, vacantUnits, monthlyRevenue }
    })
  }, [backendApartments])

  const stats = useMemo(() => {
    if (backendStats) {
      const occupiedUnits = Number(backendStats.occupied_units ?? 0)
      const totalUnits = Number(backendStats.total_units ?? 0)
      return { totalProperties: Number(backendStats.total_apartments ?? 0), totalUnits, occupiedUnits, vacantUnits: Number(backendStats.vacant_units ?? Math.max(totalUnits - occupiedUnits, 0)), monthlyRevenue: 0, revenueChange: 0, pendingBookings: Number(backendStats.pending_bookings ?? 0), activeLeases: occupiedUnits }
    }
    const allUnits = properties.flatMap((p) => p.units)
    const totalUnits = allUnits.length
    const occupiedUnits = allUnits.filter((u) => u.status === "occupied").length
    return { totalProperties: properties.length, totalUnits, occupiedUnits, vacantUnits: totalUnits - occupiedUnits, monthlyRevenue: allUnits.reduce((sum, u) => sum + (u.status === "occupied" ? u.rent : 0), 0), revenueChange: 12.5, pendingBookings: bookings.filter((b) => b.status === "pending").length, activeLeases: occupiedUnits }
  }, [properties, bookings, backendStats])

  const occupancyRate = stats.totalUnits > 0 ? (stats.occupiedUnits / stats.totalUnits) * 100 : 0

  const allProperties = usingBackendData ? backendComputedProperties : computedProperties
  const pendingBookings = bookings.filter((b) => b.status === "pending")
  const otherBookings = bookings.filter((b) => b.status !== "pending")

  const confirmBackendBooking = async (id: string) => {
    setBookingActionLoading(id)
    try {
      await backendConfirmBooking(id)
      setBookings((prev) => prev.map((b) => b.id === id ? { ...b, status: "approved" } : b))
      setBanner({ title: "Confirmed", message: "Booking confirmed successfully.", tone: "success" })
    } catch (e) { setBanner({ title: "Failed", message: e instanceof Error ? e.message : "Failed.", tone: "error" }) }
    finally { setBookingActionLoading(null) }
  }

  const declineBackendBooking = async (id: string) => {
    setBookingActionLoading(id)
    try {
      await backendCancelBooking(id)
      setBookings((prev) => prev.map((b) => b.id === id ? { ...b, status: "declined" } : b))
      setBanner({ title: "Declined", message: "Booking declined.", tone: "info" })
    } catch (e) { setBanner({ title: "Failed", message: e instanceof Error ? e.message : "Failed.", tone: "error" }) }
    finally { setBookingActionLoading(null) }
  }

  const recentActivity = [
    { type: "booking", message: "New booking request from Jane Wanjiru", time: "2 hours ago", color: "bg-blue-500" },
    { type: "payment", message: "Payment received for Unit A205 – KES 65,000", time: "5 hours ago", color: "bg-emerald-500" },
    { type: "vacancy", message: "Unit B103 marked as vacant", time: "1 day ago", color: "bg-amber-500" },
    { type: "lease", message: "Lease renewed for Unit C301", time: "2 days ago", color: "bg-violet-500" },
  ]

  const bannerColors = { success: "border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20 dark:border-emerald-900", error: "border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900", info: "border-border bg-card" }
  const bannerTextColors = { success: "text-emerald-900 dark:text-emerald-100", error: "text-red-900 dark:text-red-100", info: "text-foreground" }

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">

          {/* Verification gate */}
          {verificationState && verificationState !== "verified" && (
            <Card className="mb-8 border-0 shadow-xl">
              <CardContent className="p-8">
                <div className="flex items-start gap-4">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center ${verificationState === "rejected" || verificationState === "suspended" ? "bg-red-100 dark:bg-red-950/30" : "bg-amber-100 dark:bg-amber-950/30"}`}>
                    {verificationState === "rejected" || verificationState === "suspended"
                      ? <XCircle className="h-6 w-6 text-red-600" />
                      : <Clock className="h-6 w-6 text-amber-600" />}
                  </div>
                  <div className="flex-1">
                    <h2 className="text-2xl font-bold font-montserrat mb-2">
                      {verificationState === "suspended" ? "Account Suspended" : verificationState === "rejected" ? "Verification Rejected" : "Verification Pending"}
                    </h2>
                    <p className="text-muted-foreground font-nunito mb-6">
                      {verificationState === "suspended" ? "Your account is suspended. Contact support for help." : verificationState === "rejected" ? "Your verification was rejected. Update your documents and contact support." : "Your account is under review. Full access will be enabled after admin approval."}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <Button asChild className="tyrent-gradient text-white font-nunito"><Link href="/profile">Open Profile</Link></Button>
                      <Button asChild variant="outline" className="font-nunito bg-transparent"><a href="mailto:support@tyrent.com">Contact Support</a></Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {verificationState && verificationState !== "verified" ? null : (
            <>
              {/* Header */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
                <div>
                  <h1 className="text-3xl font-bold text-foreground mb-1 font-montserrat">Landlord Dashboard</h1>
                  <p className="text-muted-foreground text-sm font-nunito">
                    {(backendProfileName || localProfileName) ? `Welcome back, ${backendProfileName || localProfileName}. ` : ""}
                    Manage your properties and bookings
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button asChild className="tyrent-gradient text-white font-nunito">
                    <Link href={PageRoutes.LANDLORD_CREATE_PROPERTY}><Plus className="h-4 w-4 mr-2" />Add Property</Link>
                  </Button>
                </div>
              </div>

              {/* Banner */}
              {banner && (
                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className={`mb-6 rounded-xl border p-4 ${bannerColors[banner.tone ?? "info"]}`}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className={`font-semibold font-montserrat ${bannerTextColors[banner.tone ?? "info"]}`}>{banner.title}</p>
                      <p className="text-sm text-muted-foreground font-nunito">{banner.message}</p>
                    </div>
                    <Button variant="ghost" size="sm" className="font-nunito shrink-0" onClick={() => { setBanner(null); router.replace(PageRoutes.LANDLORD_DASHBOARD) }}>Dismiss</Button>
                  </div>
                </motion.div>
              )}

              {/* Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <StatCard icon={Building2} label="Total Properties" value={stats.totalProperties} sub={stats.totalUnits > 0 ? `${stats.totalUnits} total units` : "No properties yet"} color="tyrent-gradient" delay={0.05} />
                <StatCard icon={Home} label="Occupied Units" value={stats.occupiedUnits} sub={`${stats.vacantUnits} vacant`} color="bg-emerald-500" delay={0.1}
                  badge={<span className="text-xs font-semibold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-1 rounded-full font-nunito">{occupancyRate.toFixed(0)}%</span>}
                />
                <StatCard icon={Calendar} label="Pending Bookings" value={stats.pendingBookings} sub={stats.pendingBookings > 0 ? "Awaiting response" : "All clear"} color="bg-amber-500" delay={0.15}
                  badge={stats.pendingBookings > 0 ? <Badge className="bg-amber-500 text-white border-0 text-xs">{stats.pendingBookings}</Badge> : undefined}
                />
                <StatCard icon={Users} label="Active Leases" value={stats.activeLeases} sub="occupied units with tenants" color="bg-blue-500" delay={0.2} />
              </div>

              {/* Tabs */}
              <Tabs defaultValue="properties" className="space-y-6">
                <TabsList className="bg-muted flex-wrap h-auto gap-1">
                  <TabsTrigger value="properties" className="font-nunito gap-1.5"><Building2 className="h-4 w-4" />Properties</TabsTrigger>
                  <TabsTrigger value="bookings" className="font-nunito gap-1.5">
                    <Calendar className="h-4 w-4" />Bookings
                    {pendingBookings.length > 0 && <span className="ml-1 bg-amber-500 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5">{pendingBookings.length}</span>}
                  </TabsTrigger>
                  <TabsTrigger value="analytics" className="font-nunito gap-1.5"><BarChart3 className="h-4 w-4" />Analytics</TabsTrigger>
                </TabsList>

                {/* Properties */}
                <TabsContent value="properties" className="space-y-4">
                  {allProperties.length === 0 ? (
                    <Card>
                      <CardContent className="p-12 text-center">
                        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                          <Building2 className="h-8 w-8 text-muted-foreground" />
                        </div>
                        <p className="font-semibold text-foreground font-montserrat mb-1">No properties yet</p>
                        <p className="text-sm text-muted-foreground font-nunito mb-4">Add your first property to get started</p>
                        <Button asChild className="tyrent-gradient text-white font-nunito">
                          <Link href={PageRoutes.LANDLORD_CREATE_PROPERTY}><Plus className="h-4 w-4 mr-2" />Add Property</Link>
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {allProperties.map((property, index) => (
                        <motion.div key={property.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.07 }}>
                          <Card className="tyrent-card-hover overflow-hidden">
                            <CardContent className="p-0">
                              <div className="relative">
                                <img src={property.image || "/placeholder.svg"} alt={property.name} className="w-full h-48 object-cover" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                                  <div>
                                    <h3 className="text-lg font-bold text-white font-montserrat">{property.name}</h3>
                                    <div className="flex items-center gap-1 text-white/80 text-xs font-nunito">
                                      <MapPin className="h-3 w-3" />{property.location}
                                    </div>
                                  </div>
                                  <Badge className="tyrent-gradient text-white border-0 text-xs">{property.totalUnits} units</Badge>
                                </div>
                              </div>
                              <div className="p-5">
                                <div className="grid grid-cols-3 gap-3 mb-4">
                                  {[
                                    { label: "Total", value: property.totalUnits, cls: "bg-muted text-foreground" },
                                    { label: "Occupied", value: property.occupiedUnits, cls: "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600" },
                                    { label: "Vacant", value: property.vacantUnits, cls: "bg-amber-50 dark:bg-amber-950/20 text-amber-600" },
                                  ].map((s) => (
                                    <div key={s.label} className={`text-center p-3 rounded-xl ${s.cls}`}>
                                      <p className="text-xl font-bold font-montserrat">{s.value}</p>
                                      <p className="text-xs font-nunito opacity-80">{s.label}</p>
                                    </div>
                                  ))}
                                </div>
                                <div className="flex items-center justify-between pt-3 border-t border-border">
                                  <div>
                                    <p className="text-xs text-muted-foreground font-nunito">Est. Revenue</p>
                                    <p className="text-lg font-bold text-foreground font-montserrat">KES {(property.monthlyRevenue / 1000).toFixed(0)}K/mo</p>
                                  </div>
                                  <div className="flex gap-2">
                                    <Button variant="outline" size="sm" className="font-nunito bg-transparent h-8 px-3 text-xs" asChild>
                                      <Link href={`/landlord/properties/${property.id}`}><Eye className="h-3.5 w-3.5 mr-1" />View</Link>
                                    </Button>
                                    <Button variant="outline" size="sm" className="font-nunito bg-transparent h-8 px-3 text-xs" asChild>
                                      <Link href={`${PageRoutes.LANDLORD_CREATE_PROPERTY}?edit=${property.id}`}><Edit className="h-3.5 w-3.5 mr-1" />Edit</Link>
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* Bookings */}
                <TabsContent value="bookings" className="space-y-4">
                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between mb-5">
                        <div>
                          <h3 className="text-lg font-bold text-foreground font-montserrat">Booking Requests</h3>
                          <p className="text-xs text-muted-foreground font-nunito mt-0.5">{bookings.length} total · {pendingBookings.length} pending action</p>
                        </div>
                        {pendingBookings.length > 0 && <Badge className="bg-amber-500 text-white border-0 font-nunito">{pendingBookings.length} pending</Badge>}
                      </div>

                      {bookings.length === 0 ? (
                        <div className="text-center py-12">
                          <Calendar className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                          <p className="font-semibold text-foreground font-montserrat">No bookings yet</p>
                          <p className="text-sm text-muted-foreground font-nunito">Booking requests from tenants will appear here</p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {/* Pending first */}
                          {[...pendingBookings, ...otherBookings].map((booking) => (
                            <div key={booking.id} className={`p-4 rounded-xl border transition-colors ${booking.status === "pending" ? "border-amber-200 bg-amber-50/50 dark:bg-amber-950/10 dark:border-amber-800" : "border-border hover:bg-muted/30"}`}>
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <p className="font-semibold text-foreground font-montserrat text-sm">{booking.tenant}</p>
                                    <Badge variant="outline" className={`text-xs font-nunito ${booking.status === "pending" ? "text-amber-600 border-amber-500" : booking.status === "approved" ? "text-emerald-600 border-emerald-500" : "text-red-500 border-red-400"}`}>
                                      {booking.status}
                                    </Badge>
                                  </div>
                                  <p className="text-xs text-muted-foreground font-nunito mb-1">{booking.propertyName} · Unit {booking.unit}</p>
                                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground font-nunito">
                                    <span>Move-in: {booking.moveInDate}</span>
                                    <span>Submitted: {booking.submittedDate}</span>
                                    {(booking as any).phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{(booking as any).phone}</span>}
                                  </div>
                                </div>
                                {booking.status === "pending" && (
                                  <div className="flex gap-2 flex-wrap">
                                    <Button size="sm" className="tyrent-gradient text-white font-nunito h-8 px-3 text-xs" disabled={bookingActionLoading === booking.id} onClick={() => confirmBackendBooking(booking.id)}>
                                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                                      {bookingActionLoading === booking.id ? "Wait…" : "Confirm"}
                                    </Button>
                                    {(booking as any).phone && (
                                      <Button asChild variant="outline" size="sm" className="font-nunito bg-transparent h-8 px-3 text-xs">
                                        <a href={`https://wa.me/${(booking as any).phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"><Phone className="h-3.5 w-3.5 mr-1" />WhatsApp</a>
                                      </Button>
                                    )}
                                    <Button variant="outline" size="sm" className="text-red-600 border-red-500 font-nunito bg-transparent h-8 px-3 text-xs" disabled={bookingActionLoading === booking.id} onClick={() => declineBackendBooking(booking.id)}>
                                      <XCircle className="h-3.5 w-3.5 mr-1" />Reject
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>

                {/* Analytics */}
                <TabsContent value="analytics" className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Revenue chart */}
                    <Card className="lg:col-span-2">
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between mb-5">
                          <div>
                            <h3 className="text-lg font-bold text-foreground font-montserrat">Revenue Trend</h3>
                            <p className="text-xs text-muted-foreground font-nunito">
                              {selectedPeriod === "week" ? "Daily" : selectedPeriod === "month" ? "Weekly" : "Monthly"} booking value (KES)
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {analyticsLoading && <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />}
                            <select value={selectedPeriod} onChange={(e) => setSelectedPeriod(e.target.value)} className="px-3 py-1.5 border border-input rounded-lg bg-background text-xs font-nunito">
                              <option value="week">Week</option><option value="month">Month</option><option value="year">Year</option>
                            </select>
                          </div>
                        </div>
                        <div className="flex items-end justify-between gap-1.5 h-40">
                          {(analyticsData?.revenue_trend && analyticsData.revenue_trend.length > 0
                            ? analyticsData.revenue_trend.map((item) => {
                                const maxValue = Math.max(...(analyticsData.revenue_trend ?? []).map((r) => r.value)) || 1
                                const height = Math.max((item.value / maxValue) * 100, 5)
                                return { period: item.period, height }
                              })
                            : [65, 72, 68, 85, 78, 92, 88].map((h, i) => ({
                                period: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
                                height: h,
                              }))
                          ).map((item, i) => (
                            <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                              <div className="w-full tyrent-gradient rounded-t-md hover:opacity-75 transition-opacity" style={{ height: `${item.height}%`, minHeight: 4 }} />
                              <span className="text-[10px] text-muted-foreground font-nunito truncate max-w-full">{item.period}</span>
                            </div>
                          ))}
                        </div>
                        {analyticsData?.monthly_revenue !== undefined && (
                          <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                            <div>
                              <p className="text-xs text-muted-foreground font-nunito">Total Revenue ({selectedPeriod})</p>
                              <p className="text-xl font-bold text-foreground font-montserrat">
                                KES {(analyticsData.monthly_revenue / 1000).toFixed(0)}K
                              </p>
                            </div>
                            {analyticsData?.revenue_change !== undefined && (
                              <Badge className={`${analyticsData.revenue_change >= 0 ? "bg-emerald-500" : "bg-red-500"} text-white border-0`}>
                                <TrendingUp className="h-3 w-3 mr-1" />
                                {analyticsData.revenue_change >= 0 ? "+" : ""}{analyticsData.revenue_change.toFixed(1)}%
                              </Badge>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* Occupancy ring */}
                    <Card>
                      <CardContent className="p-6 flex flex-col">
                        <h3 className="text-lg font-bold text-foreground font-montserrat mb-1">Occupancy</h3>
                        <p className="text-xs text-muted-foreground font-nunito mb-6">Current unit fill rate</p>
                        <div className="flex-1 flex flex-col items-center justify-center gap-5">
                          <OccupancyRing rate={occupancyRate} />
                          <div className="w-full space-y-2 text-sm font-nunito">
                            <div className="flex justify-between"><span className="text-muted-foreground">Occupied</span><span className="font-bold">{stats.occupiedUnits}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Vacant</span><span className="font-bold">{stats.vacantUnits}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="font-bold">{stats.totalUnits}</span></div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Booking Stats */}
                    {analyticsData?.booking_stats && (
                      <Card className="lg:col-span-2">
                        <CardContent className="p-6">
                          <h3 className="text-lg font-bold text-foreground font-montserrat mb-4">Booking Statistics</h3>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="rounded-xl border border-border p-4 text-center">
                              <p className="text-2xl font-bold text-foreground font-montserrat">{analyticsData.booking_stats.total_bookings ?? 0}</p>
                              <p className="text-xs text-muted-foreground font-nunito mt-1">Total</p>
                            </div>
                            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/20 p-4 text-center">
                              <p className="text-2xl font-bold text-emerald-600 font-montserrat">{analyticsData.booking_stats.confirmed_bookings ?? 0}</p>
                              <p className="text-xs text-emerald-600 font-nunito mt-1">Confirmed</p>
                            </div>
                            <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/20 p-4 text-center">
                              <p className="text-2xl font-bold text-amber-600 font-montserrat">{analyticsData.booking_stats.pending_bookings ?? 0}</p>
                              <p className="text-xs text-amber-600 font-nunito mt-1">Pending</p>
                            </div>
                            <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/20 p-4 text-center">
                              <p className="text-2xl font-bold text-red-600 font-montserrat">{analyticsData.booking_stats.cancelled_bookings ?? 0}</p>
                              <p className="text-xs text-red-600 font-nunito mt-1">Cancelled</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {/* Activity feed */}
                    <Card className={analyticsData?.booking_stats ? "lg:col-span-1" : "lg:col-span-3"}>
                      <CardContent className="p-6">
                        <h3 className="text-lg font-bold text-foreground font-montserrat mb-5">Recent Activity</h3>
                        <div className={`${analyticsData?.booking_stats ? "space-y-3" : "grid grid-cols-1 md:grid-cols-2 gap-3"}`}>
                          {(analyticsData?.recent_activity && analyticsData.recent_activity.length > 0
                            ? analyticsData.recent_activity.map((a, i) => ({
                                type: a.type,
                                message: a.message,
                                time: a.time,
                                color: a.type === "booking" ? "bg-blue-500" : a.type === "payment" ? "bg-emerald-500" : a.type === "vacancy" ? "bg-amber-500" : "bg-violet-500",
                              }))
                            : recentActivity
                          ).map((a, i) => (
                            <div key={i} className="flex items-start gap-3 p-3 rounded-xl border border-border hover:bg-muted/30 transition-colors">
                              <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${a.color}`} />
                              <div>
                                <p className="text-sm text-foreground font-nunito">{a.message}</p>
                                <p className="text-xs text-muted-foreground font-nunito mt-0.5">{a.time}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
