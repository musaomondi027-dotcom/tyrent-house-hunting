"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PageRoutes } from "@/constants/page-routes"
import {
  MapPin, Star, Heart, BedDouble, Bath, Maximize, CheckCircle2,
  Search, SlidersHorizontal, Home, Video, ChevronDown, Wifi, Car,
  Dumbbell, Shield, X, ArrowRight, Loader2,
} from "lucide-react"
import { getFavorites, setFavorites as persistFavorites, toggleFavorite as toggleFav } from "@/lib/user-preferences"
import { ApiError } from "@/lib/api/client"
import { backendListApartments, backendSearchApartments, type BackendApartment, type BackendUnit } from "@/lib/api/properties"

const amenityOptions = [
  { icon: Wifi, label: "WiFi" },
  { icon: Car, label: "Parking" },
  { icon: Dumbbell, label: "Gym" },
  { icon: Shield, label: "Security" },
  { icon: Home, label: "Furnished" },
]
const bedroomOptions = ["Any", "Studio", "1", "2", "3", "4+"]
const distanceOptions = ["1 km", "2 km", "5 km", "10 km+"]
const PAGE_SIZE = 6

export default function PropertiesListing() {
  const router = useRouter()
  const [favorites, setFavorites] = useState<string[]>([])
  const [location, setLocation] = useState("")
  const [selectedArea, setSelectedArea] = useState("All Areas")
  const [selectedType, setSelectedType] = useState("All Types")
  const [selectedBedrooms, setSelectedBedrooms] = useState("Any")
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([])
  const [selectedDistance, setSelectedDistance] = useState("")
  const [priceRange, setPriceRange] = useState(500000)
  const [showFilters, setShowFilters] = useState(false)
  const [apartments, setApartments] = useState<BackendApartment[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE)
  const [loadingMore, setLoadingMore] = useState(false)

  const areas = ["All Areas","Kilimani","Westlands","Karen","Lavington","Ruiru","Runda","South B","Kileleshwa","Roysambu","Upperhill","Mirema","Thika","Juja"]
  const propertyTypes = ["All Types","Bedsitter","1 Bedroom","2 Bedrooms","3 Bedrooms","4+ Bedrooms"]

  const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")
  const abs = (url?: string | null) => !url ? "" : url.startsWith("http") ? url : `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`

  const parseBedrooms = (t?: string | null) => {
    const s = String(t || "").toLowerCase()
    if (!s) return null
    if (s.includes("bedsitter") || s.includes("studio")) return 0
    const m = s.match(/(\d+)/); return m ? Number(m[1]) : null
  }

  const toUnitTypeLabel = (t?: string | null) => {
    const raw = String(t || "").trim(); if (!raw) return "Unit"
    const lower = raw.toLowerCase()
    if (lower === "bedsitter" || lower === "studio") return "Bedsitter"
    if (/^\d+\s*bed(room)?s?$/i.test(lower)) return raw.replace(/bedroom/i, "Bedroom")
    if (/^\d+bed(room)?$/i.test(lower)) { const n = lower.match(/\d+/)?.[0] ?? ""; return `${n} Bedroom` }
    return raw
  }

  const uniqueById = (items: BackendApartment[]) => {
    const map = new Map<string, BackendApartment>()
    for (const item of items) { if (item?.id && !map.has(item.id)) map.set(item.id, item) }
    return Array.from(map.values())
  }

  const cheapestUnit = (units?: BackendUnit[]) => {
    if (!Array.isArray(units) || !units.length) return null
    let best: BackendUnit | null = null; let bestPrice = Infinity
    for (const u of units) {
      const p = Number((u as any).price_per_month ?? Infinity)
      if (Number.isFinite(p) && p < bestPrice) { bestPrice = p; best = u }
    }
    return best
  }

  const filteredApartments = uniqueById(apartments).filter(a => {
    const address = (a.address ?? "").toString()
    const matchesArea = selectedArea === "All Areas" || address.toLowerCase().includes(selectedArea.toLowerCase())
    const unit = cheapestUnit(a.units)
    const beds = parseBedrooms(unit?.type ?? null)
    const matchesType = selectedType === "All Types" || (selectedType === "Bedsitter" && beds === 0) || (selectedType === "1 Bedroom" && beds === 1) || (selectedType === "2 Bedrooms" && beds === 2) || (selectedType === "3 Bedrooms" && beds === 3) || (selectedType === "4+ Bedrooms" && typeof beds === "number" && beds >= 4)
    const price = Number(unit?.price_per_month ?? 0)
    const matchesPrice = !price || price <= priceRange
    const matchesBedrooms = selectedBedrooms === "Any" || (selectedBedrooms === "Studio" && beds === 0) || (selectedBedrooms === "4+" && typeof beds === "number" && beds >= 4) || (typeof beds === "number" && selectedBedrooms === String(beds))
    return matchesArea && matchesType && matchesPrice && matchesBedrooms
  })

  const displayedProperties = filteredApartments.slice(0, displayCount)
  const hasMore = displayCount < filteredApartments.length
  const activeFilterCount = [selectedBedrooms !== "Any", selectedAmenities.length > 0, selectedDistance !== "", priceRange !== 500000].filter(Boolean).length

  const clearAll = () => { setSelectedBedrooms("Any"); setSelectedAmenities([]); setSelectedDistance(""); setPriceRange(500000) }
  const toggleAmenity = (label: string) => setSelectedAmenities(prev => prev.includes(label) ? prev.filter(a => a !== label) : [...prev, label])

  const handleLoadMore = useCallback(() => {
    setLoadingMore(true)
    setTimeout(() => { setDisplayCount(p => p + PAGE_SIZE); setLoadingMore(false) }, 400)
  }, [])

  useEffect(() => { setFavorites(getFavorites()) }, [])
  useEffect(() => { persistFavorites(favorites) }, [favorites])
  useEffect(() => { setDisplayCount(PAGE_SIZE) }, [selectedArea, selectedBedrooms, selectedType, priceRange])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true); setLoadError(null)
      try {
        const beds = selectedBedrooms === "Any" ? undefined : selectedBedrooms === "4+" ? 4 : selectedBedrooms === "Studio" ? 0 : parseInt(selectedBedrooms)
        const shouldSearch = selectedArea !== "All Areas" || selectedBedrooms !== "Any" || selectedType !== "All Types"
        const data = shouldSearch
          ? await backendSearchApartments({ location: selectedArea !== "All Areas" ? selectedArea : undefined, max_price: priceRange, beds: typeof beds === "number" && Number.isFinite(beds) ? beds : undefined })
          : await backendListApartments()
        if (!cancelled) setApartments(Array.isArray(data) ? uniqueById(data) : [])
      } catch (err) {
        const msg = err instanceof ApiError && err.status === 403 ? "Sign in to view properties." : err instanceof Error ? err.message : "Failed to load."
        if (!cancelled) { setLoadError(msg); setApartments([]) }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [selectedArea, selectedBedrooms, selectedType, priceRange])

  return (
    <div className="bg-background min-h-screen">

      {/* ── Sticky filter bar ── */}
      <div className="sticky top-16 z-30 bg-background/95 backdrop-blur-md border-b border-border/60 shadow-sm">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 py-3">

            {/* Search input */}
            <div className="relative flex-1 p-2 max-w-sm">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={location}
                onChange={e => setLocation(e.target.value)}
                placeholder="Search location…"
                className="w-full pl-10 pr-4 py-2.5 rounded-full border border-border bg-background text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 transition-all font-nunito"
              />
            </div>

            <div className="hidden md:block h-6 w-px bg-border" />

            {/* Area */}
            <div className="hidden md:block relative">
              <select value={selectedArea} onChange={e => setSelectedArea(e.target.value)}
                className="appearance-none pl-4 pr-8 py-2.5 rounded-full border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 cursor-pointer transition-all font-nunito">
                {areas.map(a => <option key={a} value={a}>{a}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            </div>

            {/* Type */}
            <div className="hidden md:block relative">
              <select value={selectedType} onChange={e => setSelectedType(e.target.value)}
                className="appearance-none pl-4 pr-8 py-2.5 rounded-full border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/50 cursor-pointer transition-all font-nunito">
                {propertyTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            </div>

            {/* Filters toggle */}
            <button
              onClick={() => setShowFilters(v => !v)}
              className={`ml-auto flex items-center gap-2 px-4 py-2.5 rounded-full border text-sm font-medium transition-all font-nunito ${
                showFilters || activeFilterCount > 0
                  ? "border-foreground bg-foreground text-background"
                  : "border-border text-foreground hover:border-foreground/50"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className={`text-[11px] w-5 h-5 rounded-full flex items-center justify-center font-bold ${showFilters || activeFilterCount > 0 ? "bg-background text-foreground" : "bg-foreground text-background"}`}>
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Advanced filters panel */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden border-t border-border/60"
            >
              <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

                  <div>
                    <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-3 font-nunito">Bedrooms</p>
                    <div className="flex flex-wrap gap-2">
                      {bedroomOptions.map(bed => (
                        <button key={bed} onClick={() => setSelectedBedrooms(bed)}
                          className={`px-3.5 py-1.5 rounded-full text-sm border transition-all font-nunito ${selectedBedrooms === bed ? "border-foreground bg-foreground text-background font-medium" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}>
                          {bed}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-3 font-nunito">Max price</p>
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm font-nunito">
                        <span className="text-muted-foreground">10K</span>
                        <span className="font-bold text-foreground">KES {(priceRange / 1000).toFixed(0)}K</span>
                        <span className="text-muted-foreground">500K</span>
                      </div>
                      <input type="range" min="10000" max="500000" step="5000" value={priceRange}
                        onChange={e => setPriceRange(Number(e.target.value))}
                        className="w-full h-1 bg-border rounded-full appearance-none cursor-pointer accent-foreground" />
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-3 font-nunito">Amenities</p>
                    <div className="flex flex-wrap gap-2">
                      {amenityOptions.map(({ icon: Icon, label }) => (
                        <button key={label} onClick={() => toggleAmenity(label)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition-all font-nunito ${selectedAmenities.includes(label) ? "border-foreground bg-foreground text-background font-medium" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}>
                          <Icon className="h-3 w-3" />{label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold tracking-[0.2em] uppercase text-muted-foreground mb-3 font-nunito">Distance from CBD</p>
                    <div className="flex flex-wrap gap-2">
                      {distanceOptions.map(d => (
                        <button key={d} onClick={() => setSelectedDistance(selectedDistance === d ? "" : d)}
                          className={`px-3.5 py-1.5 rounded-full text-sm border transition-all font-nunito ${selectedDistance === d ? "border-foreground bg-foreground text-background font-medium" : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"}`}>
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-6 pt-5 border-t border-border/60">
                  <button onClick={clearAll} className="text-sm font-medium text-muted-foreground underline underline-offset-2 hover:text-foreground transition font-nunito">
                    Clear all
                  </button>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="rounded-full bg-transparent font-nunito" onClick={() => setShowFilters(false)}>
                      Cancel
                    </Button>
                    <Button size="sm" className="rounded-full bg-foreground text-background hover:bg-foreground/90 px-6 font-nunito" onClick={() => setShowFilters(false)}>
                      Show {filteredApartments.length} results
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
          <div className="mb-6 rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/20 p-4">
            <p className="text-sm text-red-700 dark:text-red-400 font-nunito">{loadError}</p>
          </div>
        )}

        {/* Result count + active filters */}
        {!loading && (
          <div className="flex items-center justify-between mb-6">
            <p className="text-sm text-muted-foreground font-nunito">
              <span className="font-bold text-foreground">{filteredApartments.length}</span> {filteredApartments.length === 1 ? "property" : "properties"} found
            </p>
            {activeFilterCount > 0 && (
              <button onClick={clearAll} className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground font-nunito transition-colors">
                <X className="h-3 w-3" />Clear filters
              </button>
            )}
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-3xl overflow-hidden border border-border animate-pulse">
                <div className="h-52 bg-muted" />
                <div className="p-5 space-y-3">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                  <div className="h-8 bg-muted rounded w-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Property grid */}
        {!loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {displayedProperties.map((property, index) => {
              const unit = cheapestUnit(property.units)
              const beds = parseBedrooms(unit?.type ?? null)
              const price = Number(unit?.price_per_month ?? 0)
              const size = Number(unit?.size_sqft ?? 0)
              const image = abs(property.exterior_image_url || property.exterior_image) || "/placeholder.svg"
              const verified = (property.verification_status ?? "").toString().toUpperCase() === "VERIFIED"
              const rating = typeof property.average_rating === "number" ? property.average_rating : 0
              const reviews = typeof property.review_count === "number" ? property.review_count : 0
              const availableUnitTypes = Array.from(new Set((property.units ?? []).map(u => toUnitTypeLabel((u as any)?.type)).filter(Boolean)))
              const amenityPreview = (property.amenities ?? []).map(a => a.name).filter(Boolean).slice(0, 3)
              const isFav = favorites.includes(property.id)

              return (
                <motion.div
                  key={`${property.id}-${index}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.4 }}
                  className="group"
                >
                  <div className="rounded-3xl overflow-hidden border border-border/50 bg-card hover:border-border hover:shadow-2xl transition-all duration-400 flex flex-col h-full">

                    {/* Image */}
                    <div className="relative overflow-hidden h-52">
                      <Link href={`${PageRoutes.PROPERTIES}/${property.id}`}>
                        <img src={image} alt={property.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 cursor-pointer" />
                      </Link>
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent pointer-events-none" />

                      {/* Overlays */}
                      <div className="absolute top-3 left-3 right-3 flex items-start justify-between">
                        {verified && (
                          <Badge className="bg-emerald-500/90 backdrop-blur-sm text-white border-0 text-[11px]">
                            <CheckCircle2 className="h-3 w-3 mr-1" />Verified
                          </Badge>
                        )}
                        <button
                          className="ml-auto w-8 h-8 rounded-full bg-black/30 backdrop-blur-sm flex items-center justify-center hover:bg-black/50 transition-colors"
                          onClick={e => { e.preventDefault(); setFavorites(prev => prev.includes(property.id) ? prev.filter(f => f !== property.id) : [...prev, property.id]); toggleFav(property.id) }}
                        >
                          <Heart className={`h-4 w-4 ${isFav ? "fill-red-400 text-red-400" : "text-white"}`} />
                        </button>
                      </div>

                      {/* Price */}
                      <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                        <p className="text-white font-bold font-montserrat text-lg">
                          {price ? `KES ${(price / 1000).toFixed(0)}K` : "KES --"}
                          <span className="text-white/60 text-xs font-normal ml-1">/mo</span>
                        </p>
                        {rating > 0 && (
                          <div className="flex items-center gap-1 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                            <span className="text-white text-[11px] font-semibold font-nunito">{rating.toFixed(1)}</span>
                            <span className="text-white/60 text-[10px] font-nunito">({reviews})</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Body */}
                    <Link href={`${PageRoutes.PROPERTIES}/${property.id}`} className="flex-1">
                      <div className="p-5">
                        <h3 className="font-bold text-base text-foreground font-montserrat line-clamp-1 mb-1 group-hover:text-primary transition-colors">
                          {property.name}
                        </h3>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground font-nunito mb-3">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="line-clamp-1">{property.address || "No address provided"}</span>
                        </div>

                        {/* Stats */}
                        <div className="flex items-center gap-4 text-xs text-muted-foreground font-nunito mb-3">
                          <span className="flex items-center gap-1"><BedDouble className="h-3.5 w-3.5" />{typeof beds === "number" ? beds === 0 ? "Studio" : `${beds} BR` : "--"}</span>
                          <span className="flex items-center gap-1"><Bath className="h-3.5 w-3.5" />--</span>
                          {size > 0 && <span className="flex items-center gap-1"><Maximize className="h-3.5 w-3.5" />{size} sqft</span>}
                        </div>

                        {/* Unit types */}
                        {availableUnitTypes.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {availableUnitTypes.slice(0, 3).map(t => (
                              <span key={t} className="text-[10px] font-nunito px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{t}</span>
                            ))}
                            {availableUnitTypes.length > 3 && <span className="text-[10px] font-nunito px-2 py-0.5 rounded-full bg-muted text-muted-foreground">+{availableUnitTypes.length - 3}</span>}
                          </div>
                        )}

                        {/* Amenities */}
                        {amenityPreview.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {amenityPreview.map(name => (
                              <span key={name} className="text-[10px] font-nunito px-2 py-0.5 rounded-full bg-primary/10 text-primary">{name}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </Link>

                    {/* CTA */}
                    <div className="px-5 pb-5 flex gap-2">
                      <Button
                        className="flex-1 rounded-xl tyrent-gradient text-white text-sm font-nunito h-9"
                        size="sm"
                        onClick={() => router.push(PageRoutes.BOOKING(property.id))}
                      >
                        Book Now
                      </Button>
                      <Button asChild variant="outline" size="sm" className="rounded-xl bg-transparent font-nunito text-sm h-9 px-3">
                        <Link href={`/virtual-tour/${property.id}`}><Video className="h-4 w-4" /></Link>
                      </Button>
                      <Button asChild variant="outline" size="sm" className="rounded-xl bg-transparent font-nunito text-sm h-9 px-3">
                        <Link href={`${PageRoutes.PROPERTIES}/${property.id}`}><ArrowRight className="h-4 w-4" /></Link>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}

        {/* Loading dots */}
        {loadingMore && (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {/* Load more button */}
        {!loading && hasMore && !loadingMore && (
          <div className="flex justify-center mt-10">
            <Button
              variant="outline"
              onClick={handleLoadMore}
              className="rounded-full px-10 py-6 border-border hover:border-foreground font-nunito gap-2 transition-all group"
            >
              <span>Load more properties</span>
              <ChevronDown className="h-4 w-4 group-hover:translate-y-0.5 transition-transform" />
              <span className="text-xs text-muted-foreground">({filteredApartments.length - displayCount} remaining)</span>
            </Button>
          </div>
        )}

        {/* End of results */}
        {!loading && !hasMore && displayedProperties.length > 0 && (
          <p className="text-center text-sm text-muted-foreground py-10 font-nunito">
            You've seen all {filteredApartments.length} properties
          </p>
        )}

        {/* Empty state */}
        {!loading && filteredApartments.length === 0 && (
          <div className="text-center py-20">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <Home className="h-10 w-10 text-muted-foreground opacity-50" />
            </div>
            <p className="text-lg font-semibold text-foreground font-montserrat mb-1">No properties found</p>
            <p className="text-sm text-muted-foreground font-nunito mb-6">Try adjusting your filters</p>
            <Button variant="outline" onClick={clearAll} className="rounded-full bg-transparent font-nunito">
              Clear all filters
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}