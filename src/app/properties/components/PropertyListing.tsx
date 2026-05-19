"use client"

import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { PageRoutes } from "@/constants/page-routes"
import {
  MapPin,
  Star,
  Heart,
  BedDouble,
  Bath,
  Maximize,
  CheckCircle2,
  Search,
  SlidersHorizontal,
  Home,
  X,
  Video,
  ChevronDown,
  Wifi,
  Car,
  Dumbbell,
  Shield,
} from "lucide-react"
import { getFavorites, setFavorites as persistFavorites, toggleFavorite as toggleFav } from "@/lib/user-preferences"
import { ApiError } from "@/lib/api/client"
import { backendListApartments, backendSearchApartments, type BackendApartment, type BackendUnit } from "@/lib/api/properties"

// ─── Amenity filter options ──────────────────────────────────────────────────
const amenityOptions = [
  { icon: Wifi, label: "WiFi" },
  { icon: Car, label: "Parking" },
  { icon: Dumbbell, label: "Gym" },
  { icon: Shield, label: "Security" },
  { icon: Home, label: "Furnished" },
]

const bedroomOptions = ["Any", "Studio", "1", "2", "3", "4+"]
const distanceOptions = ["1 km", "2 km", "5 km", "10 km+"]

export default function PropertiesListing() {
  const router = useRouter()

  // Favorites
  const [favorites, setFavorites] = useState<string[]>([])

  // Filter state
  const [location, setLocation] = useState("")
  const [selectedArea, setSelectedArea] = useState("All Areas")
  const [selectedType, setSelectedType] = useState("All Types")
  const [selectedBedrooms, setSelectedBedrooms] = useState("Any")
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([])
  const [selectedDistance, setSelectedDistance] = useState("")
  const [priceRange, setPriceRange] = useState(500000)
  const [showFilters, setShowFilters] = useState(false)

  // Data
  const [apartments, setApartments] = useState<BackendApartment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [displayCount, setDisplayCount] = useState(6)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const observerTarget = useRef(null)

  const areas = [
    "All Areas", "Kilimani", "Westlands", "Karen", "Lavington",
    "Ruiru", "Runda", "South B", "Kileleshwa", "Roysambu",
    "Upperhill", "Mirema", "Thika", "Juja",
  ]
  const propertyTypes = ["All Types", "Bedsitter", "1 Bedroom", "2 Bedrooms", "3 Bedrooms", "4+ Bedrooms"]

  // ── Helpers ────────────────────────────────────────────────────────────────
  const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")
  const absolutizeUrl = (url?: string | null) => {
    if (!url) return ""
    return url.startsWith("http://") || url.startsWith("https://") ? url : `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`
  }

  const parseBedrooms = (unitType?: string | null) => {
    const t = String(unitType || "").toLowerCase()
    if (!t) return null
    if (t.includes("bedsitter") || t.includes("studio")) return 0
    const m = t.match(/(\d+)/)
    return m ? Number(m[1]) : null
  }

  const toUnitTypeLabel = (unitType?: string | null) => {
    const raw = String(unitType || "").trim()
    if (!raw) return "Unit"
    const lower = raw.toLowerCase()
    if (lower === "bedsitter" || lower === "studio") return "Bedsitter"
    if (/^\d+\s*bed(room)?s?$/i.test(lower)) return raw.replace(/bedroom/i, "Bedroom")
    if (/^\d+bed(room)?$/i.test(lower)) {
      const n = lower.match(/\d+/)?.[0] ?? ""
      return `${n} Bedroom`
    }
    return raw
  }

  const uniqueById = (items: BackendApartment[]) => {
    const map = new Map<string, BackendApartment>()
    for (const item of items) {
      if (!item?.id) continue
      if (!map.has(item.id)) map.set(item.id, item)
    }
    return Array.from(map.values())
  }

  const cheapestUnit = (units?: BackendUnit[]) => {
    if (!Array.isArray(units) || units.length === 0) return null
    let best: BackendUnit | null = null
    let bestPrice = Number.POSITIVE_INFINITY
    for (const u of units) {
      const p = Number((u as any).price_per_month ?? Number.POSITIVE_INFINITY)
      if (Number.isFinite(p) && p < bestPrice) { bestPrice = p; best = u }
    }
    return best
  }

  // ── Filter logic ───────────────────────────────────────────────────────────
  const filteredApartments = uniqueById(apartments).filter(a => {
    const address = (a.address ?? "").toString()
    const matchesArea = selectedArea === "All Areas" || address.toLowerCase().includes(selectedArea.toLowerCase())

    const unit = cheapestUnit(a.units)
    const beds = parseBedrooms(unit?.type ?? null)
    const matchesType =
      selectedType === "All Types" ||
      (selectedType === "Bedsitter" && beds === 0) ||
      (selectedType === "1 Bedroom" && beds === 1) ||
      (selectedType === "2 Bedrooms" && beds === 2) ||
      (selectedType === "3 Bedrooms" && beds === 3) ||
      (selectedType === "4+ Bedrooms" && typeof beds === "number" && beds >= 4)

    const price = Number(unit?.price_per_month ?? 0)
    const matchesPrice = !price || price <= priceRange
    const matchesBedrooms =
      selectedBedrooms === "Any" ||
      (selectedBedrooms === "Studio" && beds === 0) ||
      (selectedBedrooms === "4+" && typeof beds === "number" && beds >= 4) ||
      (typeof beds === "number" && selectedBedrooms === String(beds))

    return matchesArea && matchesType && matchesPrice && matchesBedrooms
  })

  const displayedProperties = filteredApartments.slice(0, displayCount)
  const hasMore = displayCount < filteredApartments.length

  const activeFilterCount = [
    selectedBedrooms !== "Any",
    selectedAmenities.length > 0,
    selectedDistance !== "",
    priceRange !== 500000,
  ].filter(Boolean).length

  const clearAll = () => {
    setSelectedBedrooms("Any")
    setSelectedAmenities([])
    setSelectedDistance("")
    setPriceRange(500000)
  }

  const toggleAmenity = (label: string) => {
    setSelectedAmenities(prev =>
      prev.includes(label) ? prev.filter(a => a !== label) : [...prev, label]
    )
  }

  // ── Side effects ───────────────────────────────────────────────────────────
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting && hasMore && !isLoadingMore) {
        setIsLoadingMore(true)
        setTimeout(() => { setDisplayCount(prev => prev + 6); setIsLoadingMore(false) }, 600)
      }
    }, { threshold: 0.5 })
    if (observerTarget.current) observer.observe(observerTarget.current)
    return () => { if (observerTarget.current) observer.unobserve(observerTarget.current) }
  }, [hasMore, isLoadingMore])

  useEffect(() => { setFavorites(getFavorites()) }, [])
  useEffect(() => { persistFavorites(favorites) }, [favorites])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true); setLoadError(null)
      try {
        const beds =
          selectedBedrooms === "Any" ? undefined :
          selectedBedrooms === "4+" ? 4 :
          selectedBedrooms === "Studio" ? 0 :
          parseInt(selectedBedrooms)

        const shouldSearch = selectedArea !== "All Areas" || selectedBedrooms !== "Any" || selectedType !== "All Types"
        const data = shouldSearch
          ? await backendSearchApartments({
              location: selectedArea !== "All Areas" ? selectedArea : undefined,
              max_price: priceRange,
              beds: typeof beds === "number" && Number.isFinite(beds) ? beds : undefined,
            })
          : await backendListApartments()

        if (!cancelled) { setApartments(Array.isArray(data) ? uniqueById(data) : []); setDisplayCount(6) }
      } catch (err) {
        const msg =
          err instanceof ApiError && err.status === 403
            ? "You need to sign in to view properties."
            : err instanceof Error ? err.message : "Failed to load properties."
        if (!cancelled) { setLoadError(msg); setApartments([]) }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [selectedArea, selectedBedrooms, selectedType, priceRange])

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="bg-background">

      {/* ── Sticky search / filter bar ── */}
      <div className="bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 sticky top-16 z-30">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 py-3">

            {/* Text search */}
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                value={location}
                onChange={e => setLocation(e.target.value)}
                placeholder="Search location…"
                className="w-full pl-9 pr-4 py-2.5 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
              />
            </div>

            <div className="hidden md:block h-8 w-px bg-gray-200 dark:bg-gray-700" />

            {/* Area select */}
            <div className="hidden md:block relative">
              <select
                value={selectedArea}
                onChange={e => setSelectedArea(e.target.value)}
                className="appearance-none pl-4 pr-8 py-2.5 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary cursor-pointer transition"
              >
                {areas.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 pointer-events-none" />
            </div>

            {/* Type select */}
            <div className="hidden md:block relative">
              <select
                value={selectedType}
                onChange={e => setSelectedType(e.target.value)}
                className="appearance-none pl-4 pr-8 py-2.5 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary cursor-pointer transition"
              >
                {propertyTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 pointer-events-none" />
            </div>

            {/* Filters button */}
            <motion.button
              onClick={() => setShowFilters(v => !v)}
              whileTap={{ scale: 0.97 }}
              className={`flex items-center gap-2 pl-4 pr-4 py-2.5 rounded-full border text-sm font-medium transition ml-auto shrink-0 ${
                showFilters || activeFilterCount > 0
                  ? "border-gray-900 dark:border-white bg-gray-900 dark:bg-white text-white dark:text-gray-900"
                  : "border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 hover:border-gray-400"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className={`text-xs w-5 h-5 rounded-full flex items-center justify-center font-semibold ${
                  showFilters || activeFilterCount > 0
                    ? "bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                    : "bg-gray-900 text-white"
                }`}>
                  {activeFilterCount}
                </span>
              )}
            </motion.button>
          </div>
        </div>

        {/* ── Collapsible advanced filters ── */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="overflow-hidden border-t border-gray-100 dark:border-gray-800"
            >
              <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

                  {/* Bedrooms */}
                  <div>
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Bedrooms</p>
                    <div className="flex flex-wrap gap-2">
                      {bedroomOptions.map(bed => (
                        <button
                          key={bed}
                          onClick={() => setSelectedBedrooms(bed)}
                          className={`px-3.5 py-1.5 rounded-full text-sm border transition ${
                            selectedBedrooms === bed
                              ? "border-gray-900 dark:border-white bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium"
                              : "border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400"
                          }`}
                        >
                          {bed}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Price range */}
                  <div>
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Max price</p>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500 dark:text-gray-400">KES 10K</span>
                        <span className="font-semibold text-gray-900 dark:text-gray-100">KES {(priceRange / 1000).toFixed(0)}K</span>
                        <span className="text-gray-500 dark:text-gray-400">500K</span>
                      </div>
                      <input
                        type="range" min="10000" max="500000" step="5000"
                        value={priceRange}
                        onChange={e => setPriceRange(Number(e.target.value))}
                        className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full appearance-none cursor-pointer accent-gray-900 dark:accent-white"
                      />
                    </div>
                  </div>

                  {/* Amenities */}
                  <div>
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Amenities</p>
                    <div className="flex flex-wrap gap-2">
                      {amenityOptions.map(({ icon: Icon, label }) => (
                        <button
                          key={label}
                          onClick={() => toggleAmenity(label)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition ${
                            selectedAmenities.includes(label)
                              ? "border-gray-900 dark:border-white bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium"
                              : "border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Distance */}
                  <div>
                    <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">Distance from CBD</p>
                    <div className="flex flex-wrap gap-2">
                      {distanceOptions.map(d => (
                        <button
                          key={d}
                          onClick={() => setSelectedDistance(selectedDistance === d ? "" : d)}
                          className={`px-3.5 py-1.5 rounded-full text-sm border transition ${
                            selectedDistance === d
                              ? "border-gray-900 dark:border-white bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium"
                              : "border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400"
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Filter actions */}
                <div className="flex items-center justify-between mt-6 pt-5 border-t border-gray-100 dark:border-gray-800">
                  <button
                    onClick={clearAll}
                    className="text-sm font-medium text-gray-700 dark:text-gray-300 underline underline-offset-2 hover:text-gray-900 dark:hover:text-white transition"
                  >
                    Clear all
                  </button>
                  <div className="flex gap-3">
                    <Button
                      variant="outline" size="sm"
                      className="rounded-full border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300"
                      onClick={() => setShowFilters(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      className="rounded-full bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:bg-gray-800 dark:hover:bg-gray-100 px-6"
                      onClick={() => setShowFilters(false)}
                    >
                      Show {filteredApartments.length} properties
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Main content ── */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {loadError && (
          <div className="mb-6 rounded-xl border border-border bg-card p-4">
            <p className="text-sm text-muted-foreground">{loadError}</p>
          </div>
        )}

        {/* Results count */}
        {!loading && (
          <p className="text-sm text-muted-foreground mb-5">
            {filteredApartments.length} {filteredApartments.length === 1 ? "property" : "properties"} found
          </p>
        )}

        {/* Property grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {displayedProperties.map((property, index) => {
            const unit = cheapestUnit(property.units)
            const beds = parseBedrooms(unit?.type ?? null)
            const price = Number(unit?.price_per_month ?? 0)
            const size = Number(unit?.size_sqft ?? 0)
            const image = absolutizeUrl(property.exterior_image_url || property.exterior_image) || "/placeholder.svg"
            const verified = (property.verification_status ?? "").toString().toUpperCase() === "VERIFIED"
            const rating = typeof property.average_rating === "number" ? property.average_rating : 0
            const reviews = typeof property.review_count === "number" ? property.review_count : 0
            const availableUnitTypes = Array.from(
              new Set((property.units ?? []).map(u => toUnitTypeLabel((u as any)?.type)).filter(Boolean))
            )
            const amenityPreview = (property.amenities ?? []).map(a => a.name).filter(Boolean).slice(0, 3)

            return (
              <motion.div
                key={`${property.id}-${index}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index * 0.05, 0.5) }}
              >
                <Card className="overflow-hidden border-0 shadow-lg hover:shadow-2xl transition-all duration-300 group h-full flex flex-col">
                  <div className="relative">
                    <Link href={`${PageRoutes.PROPERTIES}/${property.id}`}>
                      <img
                        src={image}
                        alt={property.name}
                        className="w-full h-48 object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                      />
                    </Link>
                    <motion.button
                      onClick={e => { e.preventDefault(); e.stopPropagation(); setFavorites(prev => prev.includes(property.id) ? prev.filter(f => f !== property.id) : [...prev, property.id]); toggleFav(property.id) }}
                      className="absolute top-3 right-3 p-2.5 rounded-full bg-white/90 backdrop-blur-sm hover:bg-white hover:scale-110 transition-all z-10"
                      whileTap={{ scale: 0.9 }}
                    >
                      <Heart className={`h-5 w-5 ${favorites.includes(property.id) ? "fill-red-500 text-red-500" : "text-gray-700"}`} />
                    </motion.button>
                    {verified && (
                      <Badge className="absolute top-3 left-3 bg-green-500/90 backdrop-blur-sm text-white border-0 z-10">
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Verified
                      </Badge>
                    )}
                  </div>

                  <Link href={`${PageRoutes.PROPERTIES}/${property.id}`}>
                    <CardContent className="p-4 cursor-pointer flex-1">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h3 className="font-bold text-base text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                            {property.name}
                          </h3>
                          <div className="flex items-center text-xs text-muted-foreground mt-1">
                            <MapPin className="h-3.5 w-3.5 mr-1" />
                            {property.address || "No address provided"}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
                        <div className="flex items-center">
                          <BedDouble className="h-3.5 w-3.5 mr-1" />
                          {typeof beds === "number" ? (beds === 0 ? "Studio" : `${beds} BR`) : "--"}
                        </div>
                        <div className="flex items-center">
                          <Bath className="h-3.5 w-3.5 mr-1" />--
                        </div>
                        <div className="flex items-center">
                          <Maximize className="h-3.5 w-3.5 mr-1" />
                          {size ? `${size} sqft` : "--"}
                        </div>
                      </div>

                      {availableUnitTypes.length > 0 && (
                        <div className="mb-3">
                          <p className="text-[11px] text-muted-foreground mb-1">Available unit types</p>
                          <div className="flex flex-wrap gap-1">
                            {availableUnitTypes.slice(0, 3).map(t => (
                              <Badge key={`${property.id}-${t}`} variant="outline" className="text-[10px]">{t}</Badge>
                            ))}
                            {availableUnitTypes.length > 3 && (
                              <Badge variant="outline" className="text-[10px]">+{availableUnitTypes.length - 3}</Badge>
                            )}
                          </div>
                        </div>
                      )}

                      {amenityPreview.length > 0 && (
                        <div className="mb-3">
                          <div className="flex flex-wrap gap-1">
                            {amenityPreview.map(name => (
                              <Badge key={`${property.id}-amenity-${name}`} className="text-[10px]" variant="secondary">{name}</Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-3 border-t border-border">
                        <div className="flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                          <span className="font-semibold text-sm text-foreground">{rating ? rating.toFixed(1) : "--"}</span>
                          <span className="text-xs text-muted-foreground">({reviews})</span>
                        </div>
                        <div className="text-right">
                          <p className="text-lg font-bold text-foreground">{price ? `KES ${(price / 1000).toFixed(0)}K` : "KES --"}</p>
                          <p className="text-xs text-muted-foreground">per month</p>
                        </div>
                      </div>
                    </CardContent>
                  </Link>

                  <div className="px-4 pb-4 flex gap-2">
                    <Button onClick={() => router.push(PageRoutes.BOOKING(property.id))} className="flex-1 tyrent-gradient text-white text-sm" size="sm">
                      Book
                    </Button>
                    <Button asChild variant="outline" className="flex-1 text-sm bg-transparent" size="sm">
                      <Link href={`/virtual-tour/${property.id}`}>
                        <Video className="h-4 w-4 mr-1" />Tour
                      </Link>
                    </Button>
                  </div>
                </Card>
              </motion.div>
            )
          })}
        </div>

        {/* Loading dots */}
        {(isLoadingMore || loading) && (
          <div className="flex justify-center items-center py-12">
            <motion.div className="flex space-x-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  className="w-3 h-3 bg-primary rounded-full"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                />
              ))}
            </motion.div>
          </div>
        )}

        {hasMore && <div ref={observerTarget} className="h-20" />}

        {!hasMore && displayedProperties.length > 0 && (
          <motion.div className="text-center py-12" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <p className="text-muted-foreground text-base">You've viewed all {filteredApartments.length} properties</p>
          </motion.div>
        )}

        {!loading && filteredApartments.length === 0 && (
          <div className="text-center py-16">
            <Home className="h-16 w-16 text-muted-foreground mx-auto opacity-50 mb-4" />
            <p className="text-muted-foreground text-lg mb-2">No properties found matching your filters</p>
            <p className="text-sm text-muted-foreground">Try adjusting your search criteria</p>
          </div>
        )}
      </div>
    </div>
  )
}