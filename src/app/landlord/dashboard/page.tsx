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
  Building2,
  Home,
  DollarSign,
  Calendar,
  Plus,
  Eye,
  Edit,
  MoreVertical,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowUpRight,
  MapPin,
  Phone,
} from "lucide-react"
import { PageRoutes } from "@/constants/page-routes"
import {
  getLandlordBookings,
  getLandlordProperties,
  type LandlordBooking,
  type LandlordProperty,
  updateBookingStatus,
} from "@/lib/landlord-storage"
import { requireAuth } from "@/lib/route-guards"
import { backendLandlordDashboard, type BackendLandlordDashboard } from "@/lib/api/dashboard"
import { backendGetMyProfile } from "@/lib/api/users"
import { backendGetUserById } from "@/lib/api/users"
import { ApiError } from "@/lib/api/client"
import { backendListApartments, type BackendApartment } from "@/lib/api/properties"
import { backendApproveBooking, backendCancelBooking, backendLandlordBookings, backendConfirmBooking } from "@/lib/api/bookings"

export default function LandlordDashboard() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [selectedPeriod, setSelectedPeriod] = useState("month")
  const [properties, setProperties] = useState<LandlordProperty[]>([])
  const [bookings, setBookings] = useState<LandlordBooking[]>([])
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ title: string; message: string } | null>(null)
  const [backendStats, setBackendStats] = useState<BackendLandlordDashboard["stats"] | null>(null)
  const [backendProfileName, setBackendProfileName] = useState<string>("")
  const [backendApartments, setBackendApartments] = useState<BackendApartment[]>([])
  const [verificationState, setVerificationState] = useState<"pending" | "rejected" | "verified" | "suspended" | null>(null)
  const [localProfileName, setLocalProfileName] = useState("")
  const [usingBackendData, setUsingBackendData] = useState(false)
  const [bookingActionLoading, setBookingActionLoading] = useState<string | null>(null)

  useEffect(() => {
    const auth = requireAuth({ role: "landlord" })
    if (!auth.ok) {
      router.replace(auth.redirectTo)
      return
    }

    const loadBackendDashboard = async () => {
      try {
        const me = await backendGetMyProfile()
        const verification = (me.verification_status ?? "").toString().toUpperCase()
        const status = (me.status ?? "").toString().toUpperCase()

        if (status === "SUSPENDED") {
          setVerificationState("suspended")
          setBanner({
            title: "Account suspended",
            message: "Your landlord account is suspended. Please contact support for assistance.",
          })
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
        // Backend-first mode: load real apartments list (landlord-filtered on backend).
        try {
          const [apts, rawBookings] = await Promise.all([
            backendListApartments(),
            backendLandlordBookings().catch(() => []),
          ])
          setBackendApartments(Array.isArray(apts) ? apts : [])
          const bookingsArray = Array.isArray(rawBookings) ? rawBookings : []
          const tenantIds = Array.from(new Set(bookingsArray.map((b: any) => String(b.tenant || "")).filter(Boolean)))
          const tenantMap = new Map<string, { name: string; phone: string }>()
          await Promise.all(
            tenantIds.map(async (tenantId) => {
              try {
                const user = await backendGetUserById(tenantId)
                tenantMap.set(tenantId, {
                  name: user.full_name || user.username || user.email || "Tenant",
                  phone: user.phone_number || user.phone || "N/A",
                })
              } catch {
                tenantMap.set(tenantId, { name: `Tenant ${tenantId.slice(0, 8)}`, phone: "N/A" })
              }
            }),
          )
          const unitMap = new Map<string, { unit: string; propertyId: string; propertyName: string }>()
          for (const apt of Array.isArray(apts) ? apts : []) {
            for (const u of apt.units ?? []) {
              unitMap.set(String(u.id), {
                unit: String((u as any).unit_number_or_id ?? u.id),
                propertyId: String(apt.id),
                propertyName: apt.name,
              })
            }
          }
          const mappedBookings: LandlordBooking[] = bookingsArray.map((b: any) => {
            const m = unitMap.get(String(b.unit))
            const bookingStatus = String(b.booking_status || "").toUpperCase()
            const tenantInfo = tenantMap.get(String(b.tenant || "")) ?? { name: "Tenant", phone: "N/A" }
            return {
              id: String(b.id),
              tenant: tenantInfo.name,
              propertyId: m?.propertyId || "",
              propertyName: m?.propertyName || "Property",
              unit: m?.unit || String(b.unit).slice(0, 8),
              moveInDate: String(b.move_in_date || ""),
              amount: Number(b.booking_amount ?? 0),
              status: bookingStatus === "PENDING" ? "pending" : bookingStatus === "CANCELLED" ? "declined" : "approved",
              submittedDate: String((b.created_at || b.reservation_date || "").slice(0, 10)),
              phone: tenantInfo.phone,
              reference: String(b.booking_confirmation_code || "").toUpperCase(),
            }
          }) as LandlordBooking[]
          setBookings(mappedBookings)
        } catch {
          setBackendApartments([])
          setBookings([])
        }

        // Keep local demo records hidden in backend-first mode.
        setProperties([])
        setSelectedPropertyId(null)
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          setBanner({
            title: "Access restricted",
            message: "Landlord dashboard API requires a verified landlord account.",
          })
          setVerificationState("pending")
          return
        }
        // Fallback mode: only here we load local demo data.
        setUsingBackendData(false)
        setBackendApartments([])
        const nextProperties = getLandlordProperties()
        const nextBookings = getLandlordBookings()
        setProperties(nextProperties)
        setBookings(nextBookings)
        setSelectedPropertyId(nextProperties[0]?.id ?? null)
      }
    }

    void loadBackendDashboard()

    // Read local fallback profile name only on client after mount
    try {
      const raw = localStorage.getItem("tyrent_landlord_profile_v1")
      if (raw) {
        const parsed = JSON.parse(raw) as { fullName?: string }
        setLocalProfileName(parsed.fullName ?? "")
      }
    } catch {
      // ignore parse/storage errors
    }
  }, [])

  useEffect(() => {
    const created = searchParams.get("created")
    const registered = searchParams.get("registered")

    if (created === "1") {
      setBanner({ title: "Listing published", message: "Your property listing has been saved and is now visible here." })
    } else if (registered === "1") {
      setBanner({ title: "Application submitted", message: "Thanks! Your landlord application was saved successfully." })
    } else {
      setBanner(null)
    }
  }, [searchParams])

  const computedProperties = useMemo(() => {
    return properties.map((p) => {
      const totalUnits = p.units.length
      const occupiedUnits = p.units.filter((u) => u.status === "occupied").length
      const vacantUnits = totalUnits - occupiedUnits
      const monthlyRevenue = p.units.reduce((sum, u) => sum + (u.status === "occupied" ? u.rent : 0), 0)
      const firstImage = (p.imageUrls && p.imageUrls[0]) || p.imageNames[0] || ""
      const image = firstImage
        ? firstImage.startsWith("http") || firstImage.startsWith("/")
          ? firstImage
          : `/${firstImage}`
        : "/placeholder.svg"
      const location = `${p.area}, ${p.county}`
      return { ...p, totalUnits, occupiedUnits, vacantUnits, monthlyRevenue, image, location }
    })
  }, [properties])

  const backendComputedProperties = useMemo(() => {
    const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")
    const abs = (url?: string | null) =>
      !url ? "" : url.startsWith("http://") || url.startsWith("https://") ? url : `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`

    return backendApartments.map((a) => {
      const units = Array.isArray(a.units) ? a.units : []
      const totalUnits = units.length
      const occupiedUnits = units.filter((u) => String((u as any).status ?? "").toUpperCase() === "OCCUPIED").length
      const vacantUnits = units.filter((u) => String((u as any).status ?? "").toUpperCase() === "VACANT").length
      const monthlyRevenue = units.reduce((sum, u) => {
        const price = Number((u as any).price_per_month ?? 0)
        return sum + (String((u as any).status ?? "").toUpperCase() === "OCCUPIED" ? price : 0)
      }, 0)
      const image = abs(a.exterior_image_url || a.exterior_image) || "/placeholder.svg"
      const location = (a.address ?? "").toString() || "No address provided"
      return {
        id: a.id,
        name: a.name,
        image,
        location,
        totalUnits,
        occupiedUnits,
        vacantUnits,
        monthlyRevenue,
      }
    })
  }, [backendApartments])

  const stats = useMemo(() => {
    if (backendStats) {
      const occupiedUnits = Number(backendStats.occupied_units ?? 0)
      const totalUnits = Number(backendStats.total_units ?? 0)
      return {
        totalProperties: Number(backendStats.total_apartments ?? 0),
        totalUnits,
        occupiedUnits,
        vacantUnits: Number(backendStats.vacant_units ?? Math.max(totalUnits - occupiedUnits, 0)),
        monthlyRevenue: 0,
        revenueChange: 0,
        pendingBookings: Number(backendStats.pending_bookings ?? 0),
        activeLeases: occupiedUnits,
      }
    }

    const totalProperties = properties.length
    const allUnits = properties.flatMap((p) => p.units)
    const totalUnits = allUnits.length
    const occupiedUnits = allUnits.filter((u) => u.status === "occupied").length
    const vacantUnits = totalUnits - occupiedUnits
    const monthlyRevenue = allUnits.reduce((sum, u) => sum + (u.status === "occupied" ? u.rent : 0), 0)
    const pendingBookings = bookings.filter((b) => b.status === "pending").length

    return {
      totalProperties,
      totalUnits,
      occupiedUnits,
      vacantUnits,
      monthlyRevenue,
      revenueChange: 12.5,
      pendingBookings,
      activeLeases: occupiedUnits,
    }
  }, [properties, bookings])

  const selectedProperty = useMemo(() => {
    if (usingBackendData) return null
    return properties.find((p) => p.id === selectedPropertyId) ?? null
  }, [properties, selectedPropertyId, usingBackendData])

  const recentActivity = [
    { type: "booking", message: "New booking request from Jane Wanjiru", time: "2 hours ago" },
    { type: "payment", message: "Payment received for Unit A205 - KES 65,000", time: "5 hours ago" },
    { type: "vacancy", message: "Unit B103 marked as vacant", time: "1 day ago" },
    { type: "lease", message: "Lease renewed for Unit C301", time: "2 days ago" },
  ]

  const approveBackendBooking = async (bookingId: string) => {
    setBookingActionLoading(bookingId)
    try {
      await backendApproveBooking(bookingId)
      setBookings((prev) => prev.map((b: any) => (b.id === bookingId ? { ...b, status: "approved" } : b)))
      setBanner({ title: "Booking approved", message: "The booking has been approved successfully." })
    } catch (e) {
      setBanner({
        title: "Approve unavailable",
        message:
          e instanceof Error
            ? e.message
            : "Backend approve endpoint is not available yet. Add /api/bookings/<id>/approve/ to enable this action.",
      })
    } finally {
      setBookingActionLoading(null)
    }
  }

  const declineBackendBooking = async (bookingId: string) => {
    setBookingActionLoading(bookingId)
    try {
      await backendCancelBooking(bookingId)
      setBookings((prev) => prev.map((b: any) => (b.id === bookingId ? { ...b, status: "declined" } : b)))
      setBanner({ title: "Booking declined", message: "The booking has been cancelled/refunded successfully." })
    } catch (e) {
      setBanner({
        title: "Decline failed",
        message: e instanceof Error ? e.message : "Failed to decline booking.",
      })
    } finally {
      setBookingActionLoading(null)
    }
  }

  const confirmBackendBooking = async (bookingId: string) => {
    setBookingActionLoading(bookingId)
    try {
      await backendConfirmBooking(bookingId)
      setBookings((prev) => prev.map((b: any) => (b.id === bookingId ? { ...b, status: "approved" } : b)))
      setBanner({ title: "Booking confirmed", message: "The booking has been confirmed successfully." })
    } catch (e) {
      setBanner({
        title: "Confirm failed",
        message: e instanceof Error ? e.message : "Failed to confirm booking.",
      })
    } finally {
      setBookingActionLoading(null)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {verificationState && verificationState !== "verified" && (
            <Card className="mb-8 border-0 shadow-xl">
              <CardContent className="p-8">
                <div className="flex items-start gap-4">
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center ${
                      verificationState === "rejected" || verificationState === "suspended"
                        ? "bg-red-100 dark:bg-red-950/30"
                        : "bg-orange-100 dark:bg-orange-950/30"
                    }`}
                  >
                    {verificationState === "rejected" || verificationState === "suspended" ? (
                      <XCircle className="h-6 w-6 text-red-600" />
                    ) : (
                      <Clock className="h-6 w-6 text-orange-600" />
                    )}
                  </div>

                  <div className="flex-1">
                    <h2 className="text-2xl font-bold font-montserrat mb-2">
                      {verificationState === "suspended"
                        ? "Account Suspended"
                        : verificationState === "rejected"
                          ? "Verification Rejected"
                          : "Verification Pending"}
                    </h2>
                    <p className="text-muted-foreground font-nunito mb-4">
                      {verificationState === "suspended"
                        ? "Your landlord account is suspended. Please contact support for assistance."
                        : verificationState === "rejected"
                          ? "Your landlord verification was rejected. Please update your documents from your profile and contact support."
                          : "Your landlord account is under review. Full backend dashboard access will be enabled after admin approval."}
                    </p>

                    <div className="flex flex-wrap gap-3">
                      <Button asChild className="tyrent-gradient text-white font-nunito">
                        <Link href="/profile">Open Profile</Link>
                      </Button>
                      <Button asChild variant="outline" className="font-nunito bg-transparent">
                        <a href="mailto:support@tyrent.com">Contact Support</a>
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* If not verified, stop here – hide the rest of the dashboard UI */}
          {verificationState && verificationState !== "verified" ? null : (
            <>
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-foreground mb-2 font-montserrat">Landlord Dashboard</h1>
              <p className="text-muted-foreground font-nunito">
                {(backendProfileName || localProfileName) ? `Welcome back, ${backendProfileName || localProfileName}. ` : ""}
                Manage your properties and track performance
              </p>
            </div>
            <Button asChild className="mt-4 md:mt-0 tyrent-gradient text-white font-nunito">
              <Link href={PageRoutes.LANDLORD_CREATE_PROPERTY}>
                <Plus className="h-4 w-4 mr-2" />
                Add New Property
              </Link>
            </Button>
          </div>

          {banner && (
            <div className="mb-8 rounded-xl border border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/20 p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="font-semibold text-green-900 dark:text-green-100 font-montserrat">{banner.title}</p>
                    <p className="text-sm text-green-800 dark:text-green-200 font-nunito">{banner.message}</p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="font-nunito"
                  onClick={() => {
                    setBanner(null)
                    router.replace(PageRoutes.LANDLORD_DASHBOARD)
                  }}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
              <Card className="tyrent-card-hover">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg tyrent-gradient flex items-center justify-center">
                      <Building2 className="h-6 w-6 text-white" />
                    </div>
                    <Badge variant="outline" className="text-green-600 border-green-600">
                      Active
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1 font-nunito">Total Properties</p>
                  <p className="text-3xl font-bold text-foreground font-montserrat">{stats.totalProperties}</p>
                  <p className="text-xs text-muted-foreground mt-2 font-nunito">
                    {stats.totalUnits > 0 ? `${stats.totalUnits} total units` : "No properties added yet"}
                  </p>
                </CardContent>
              </Card>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
              <Card className="tyrent-card-hover">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-green-500 flex items-center justify-center">
                      <Home className="h-6 w-6 text-white" />
                    </div>
                    <span className="text-sm font-semibold text-green-600 font-nunito">
                      {((stats.occupiedUnits / stats.totalUnits) * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1 font-nunito">Occupancy Rate</p>
                  <p className="text-3xl font-bold text-foreground font-montserrat">{stats.occupiedUnits}</p>
                  <p className="text-xs text-muted-foreground mt-2 font-nunito">{stats.vacantUnits} units vacant</p>
                </CardContent>
              </Card>
            </motion.div>

            {/*<motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
              <Card className="tyrent-card-hover">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-blue-500 flex items-center justify-center">
                      <DollarSign className="h-6 w-6 text-white" />
                    </div>
                    <div className="flex items-center gap-1 text-green-600">
                      <ArrowUpRight className="h-4 w-4" />
                      <span className="text-sm font-semibold font-nunito">{stats.revenueChange}%</span>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1 font-nunito">Monthly Revenue</p>
                  <p className="text-3xl font-bold text-foreground font-montserrat">
                    {(stats.monthlyRevenue / 1000).toFixed(0)}K
                  </p>
                  <p className="text-xs text-muted-foreground mt-2 font-nunito">KES this month</p>
                </CardContent>
              </Card>
            </motion.div>*/}

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
              <Card className="tyrent-card-hover">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-lg bg-orange-500 flex items-center justify-center">
                      <Calendar className="h-6 w-6 text-white" />
                    </div>
                    {stats.pendingBookings > 0 && (
                      <Badge className="bg-orange-500 text-white border-0">{stats.pendingBookings}</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mb-1 font-nunito">Bookings</p>
                  <p className="text-3xl font-bold text-foreground font-montserrat">{stats.pendingBookings}</p>
                  <p className="text-xs text-muted-foreground mt-2 font-nunito">
                    {stats.pendingBookings > 0 ? "Total bookings" : "No bookings yet"}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          {/* Main Content Tabs */}
          <Tabs defaultValue="properties" className="space-y-6">
            <TabsList className="bg-muted">
              <TabsTrigger value="properties" className="font-nunito">
                Properties
              </TabsTrigger>
              <TabsTrigger value="bookings" className="font-nunito">
                Bookings
              </TabsTrigger>
              <TabsTrigger value="analytics" className="font-nunito">
                Analytics
              </TabsTrigger>
            </TabsList>

            {/* Properties Tab */}
            <TabsContent value="properties" className="space-y-6">
              {(usingBackendData ? backendComputedProperties : computedProperties).length === 0 && (
                <Card>
                  <CardContent className="p-6">
                    <p className="text-sm text-muted-foreground font-nunito">
                      {usingBackendData
                        ? "No properties found from backend yet."
                        : "No properties available yet."}
                    </p>
                  </CardContent>
                </Card>
              )}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {(usingBackendData ? backendComputedProperties : computedProperties).map((property, index) => (
                  <motion.div
                    key={property.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Card className="tyrent-card-hover">
                      <CardContent className="p-0">
                        <div className="relative">
                          <img
                            src={property.image || "/placeholder.svg"}
                            alt={property.name}
                            className="w-full h-48 object-cover rounded-t-lg"
                          />
                          <Badge className="absolute top-3 right-3 tyrent-gradient text-white border-0">
                            {property.totalUnits} Units
                          </Badge>
                        </div>

                        <div className="p-6">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <h3 className="text-xl font-bold text-foreground mb-1 font-montserrat">
                                {property.name}
                              </h3>
                              <div className="flex items-center gap-1 text-sm text-muted-foreground font-nunito">
                                <MapPin className="h-4 w-4" />
                                {property.location}
                              </div>
                            </div>
                            <Button variant="ghost" size="icon" className="shrink-0">
                              <MoreVertical className="h-5 w-5" />
                            </Button>
                          </div>

                          <div className="grid grid-cols-3 gap-4 mb-4">
                            <div className="text-center p-3 bg-muted rounded-lg">
                              <p className="text-2xl font-bold text-foreground font-montserrat">
                                {property.totalUnits}
                              </p>
                              <p className="text-xs text-muted-foreground font-nunito">Total</p>
                            </div>
                            <div className="text-center p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                              <p className="text-2xl font-bold text-green-600 font-montserrat">
                                {property.occupiedUnits}
                              </p>
                              <p className="text-xs text-green-600 font-nunito">Occupied</p>
                            </div>
                            <div className="text-center p-3 bg-orange-50 dark:bg-orange-950/20 rounded-lg">
                              <p className="text-2xl font-bold text-orange-600 font-montserrat">
                                {property.vacantUnits}
                              </p>
                              <p className="text-xs text-orange-600 font-nunito">Vacant</p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-4 border-t border-border">
                            <div>
                              <p className="text-sm text-muted-foreground font-nunito">Monthly Revenue</p>
                              <p className="text-xl font-bold text-foreground font-montserrat">
                                KES {(property.monthlyRevenue / 1000).toFixed(0)}K
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="font-nunito bg-transparent"
                                asChild
                              >
                                <Link href={`/landlord/properties/${property.id}`}>
                                  <Eye className="h-4 w-4 mr-1" />
                                  View
                                </Link>
                              </Button>
                              <Button asChild variant="outline" size="sm" className="font-nunito bg-transparent">
                                <Link href={`${PageRoutes.LANDLORD_CREATE_PROPERTY}?edit=${property.id}`}>
                                  <Edit className="h-4 w-4 mr-1" />
                                  Edit
                                </Link>
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>

              {selectedProperty && (
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-xl font-bold text-foreground font-montserrat">{selectedProperty.name}</h3>
                        <p className="text-sm text-muted-foreground font-nunito">
                          {selectedProperty.area}, {selectedProperty.county} • {selectedProperty.units.length} units
                        </p>
                      </div>
                      <Button asChild variant="outline" className="bg-transparent font-nunito">
                        <Link href={`${PageRoutes.LANDLORD_CREATE_PROPERTY}?edit=${selectedProperty.id}`}>Edit Listing</Link>
                      </Button>
                    </div>

                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="rounded-lg border border-border p-4">
                        <p className="text-xs text-muted-foreground font-nunito">Occupied</p>
                        <p className="text-2xl font-bold text-foreground font-montserrat">
                          {selectedProperty.units.filter((u) => u.status === "occupied").length}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border p-4">
                        <p className="text-xs text-muted-foreground font-nunito">Vacant</p>
                        <p className="text-2xl font-bold text-foreground font-montserrat">
                          {selectedProperty.units.filter((u) => u.status === "vacant").length}
                        </p>
                      </div>
                      <div className="rounded-lg border border-border p-4">
                        <p className="text-xs text-muted-foreground font-nunito">Est. Monthly Revenue</p>
                        <p className="text-2xl font-bold text-foreground font-montserrat">
                          KES{" "}
                          {selectedProperty.units
                            .reduce((sum, u) => sum + (u.status === "occupied" ? u.rent : 0), 0)
                            .toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Bookings Tab */}
            <TabsContent value="bookings" className="space-y-6">
              <Card>
                <CardContent className="p-6">
                  <h3 className="text-xl font-bold text-foreground mb-4 font-montserrat">Recent Booking Requests</h3>

                  <div className="space-y-4">
                    {bookings.length === 0 && (
                      <div className="p-4 border border-border rounded-lg text-sm text-muted-foreground font-nunito">
                        {usingBackendData ? "No booking requests from backend yet." : "No booking requests yet."}
                      </div>
                    )}
                    {usingBackendData && bookings.length > 0 && (
                      <div className="p-3 border border-border rounded-lg text-xs text-muted-foreground font-nunito">
                        Approve uses backend endpoint if available; Decline uses cancel endpoint.
                      </div>
                    )}
                    {bookings.map((booking) => (
                      <div
                        key={booking.id}
                        className="flex flex-col md:flex-row md:items-center justify-between p-4 border border-border rounded-lg hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex-1 mb-4 md:mb-0">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-semibold text-foreground font-montserrat">{booking.tenant}</h4>
                            {booking.status === "pending" && (
                              <Badge variant="outline" className="text-orange-600 border-orange-600">
                                Pending
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground font-nunito mb-1">
                            {booking.propertyName} - Unit {booking.unit}
                          </p>
                          <div className="flex flex-wrap gap-4 text-xs text-muted-foreground font-nunito">
                            <span>Move-in: {booking.moveInDate}</span>
                            <span>Submitted: {booking.submittedDate}</span>
                            {(booking as any).phone && <span>Phone: {(booking as any).phone}</span>}
                          </div>
                        </div>

                        {booking.status === "pending" && (
                          <div className="flex flex-col md:flex-row gap-2">
                            <Button
                              size="sm"
                              className="tyrent-gradient text-white font-nunito"
                              disabled={bookingActionLoading === booking.id}
                              onClick={() => confirmBackendBooking(booking.id)}
                            >
                              <CheckCircle2 className="h-4 w-4 mr-1" />
                              {bookingActionLoading === booking.id ? "Please wait..." : "Confirm"}
                            </Button>
                            {(booking as any).phone && (
                              <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="font-nunito bg-transparent"
                              >
                                <a
                                  href={`https://wa.me/${(booking as any).phone.replace(/\D/g, "")}`}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Phone className="h-4 w-4 mr-1" />
                                  WhatsApp
                                </a>
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-600 border-red-600 font-nunito bg-transparent"
                              disabled={bookingActionLoading === booking.id}
                              onClick={() => declineBackendBooking(booking.id)}
                            >
                              <XCircle className="h-4 w-4 mr-1" />
                              Reject
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Analytics Tab */}
            <TabsContent value="analytics" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-xl font-bold text-foreground font-montserrat">Revenue Trend</h3>
                      <select
                        value={selectedPeriod}
                        onChange={(e) => setSelectedPeriod(e.target.value)}
                        className="px-3 py-2 border border-input rounded-lg bg-background text-sm font-nunito"
                      >
                        <option value="week">This Week</option>
                        <option value="month">This Month</option>
                        <option value="year">This Year</option>
                      </select>
                    </div>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground font-nunito">Total Revenue</span>
                        <span className="text-2xl font-bold text-foreground font-montserrat">
                          KES {(stats.monthlyRevenue / 1000).toFixed(0)}K
                        </span>
                      </div>

                      <div className="h-48 flex items-end justify-between gap-2">
                        {[65, 72, 68, 85, 78, 92, 88].map((height, index) => (
                          <div key={index} className="flex-1 flex flex-col items-center gap-2">
                            <div
                              className="w-full tyrent-gradient rounded-t-lg transition-all hover:opacity-80"
                              style={{ height: `${height}%` }}
                            />
                            <span className="text-xs text-muted-foreground font-nunito">
                              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index]}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6">
                    <h3 className="text-xl font-bold text-foreground mb-6 font-montserrat">Recent Activity</h3>

                    <div className="space-y-4">
                      {recentActivity.map((activity, index) => (
                        <div key={index} className="flex items-start gap-3">
                          <div
                            className={`w-2 h-2 rounded-full mt-2 ${
                              activity.type === "booking"
                                ? "bg-blue-500"
                                : activity.type === "payment"
                                  ? "bg-green-500"
                                  : activity.type === "vacancy"
                                    ? "bg-orange-500"
                                    : "bg-purple-500"
                            }`}
                          />
                          <div className="flex-1">
                            <p className="text-sm text-foreground font-nunito">{activity.message}</p>
                            <p className="text-xs text-muted-foreground font-nunito">{activity.time}</p>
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
