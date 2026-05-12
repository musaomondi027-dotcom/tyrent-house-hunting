export type LandlordPropertyUnit = {
    id: string
    unitNumber: string
    category: string
    type: string
    bedrooms: number
    bathrooms: number
    size: number
    rent: number
    deposit: number
    status: "vacant" | "occupied"
    imageNames: string[]
    imageUrls?: string[]
  }
  
  export type LandlordProperty = {
    id: string
    name: string
    propertyType: string
    description: string
    rules?: string
    county: string
    area: string
    street: string
    distanceToRoad?: string
    distanceToSchool?: string
    distanceToMarket?: string
    amenities: string[]
    customAmenities?: string
    imageNames: string[]
    imageUrls?: string[]
    leaseAgreementName?: string
    units: LandlordPropertyUnit[]
    createdAt: string
    updatedAt: string
  }
  
  export type BookingStatus = "pending" | "approved" | "declined"
  
  export type LandlordBooking = {
    id: string
    tenant: string
    propertyId: string
    propertyName: string
    unit: string
    moveInDate: string
    amount: number
    status: BookingStatus
    submittedDate: string
  }
  
  export type LandlordProfile = {
    fullName: string
    email: string
    phone: string
    idNumber: string
    address: string
    bankName: string
    accountNumber: string
    accountName: string
    branchCode?: string
    idDocumentName: string
    proofOfOwnershipName: string
    kraPinName?: string
    createdAt: string
  }
  
  const KEYS = {
    PROPERTIES: "tyrent_landlord_properties_v1",
    BOOKINGS: "tyrent_landlord_bookings_v1",
    PROFILE: "tyrent_landlord_profile_v1",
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
  
  export function getLandlordProperties(): LandlordProperty[] {
    if (!isBrowser()) return []
    const parsed = safeParseJson<LandlordProperty[]>(window.localStorage.getItem(KEYS.PROPERTIES))
    return Array.isArray(parsed) ? parsed : []
  }
  
  export function saveLandlordProperties(properties: LandlordProperty[]) {
    if (!isBrowser()) return
    window.localStorage.setItem(KEYS.PROPERTIES, JSON.stringify(properties))
  }
  
  export function upsertLandlordProperty(property: LandlordProperty) {
    const existing = getLandlordProperties()
    const idx = existing.findIndex((p) => p.id === property.id)
    const next =
      idx >= 0 ? [...existing.slice(0, idx), property, ...existing.slice(idx + 1)] : [property, ...existing]
    saveLandlordProperties(next)
    return next
  }
  
  export function getLandlordPropertyById(propertyId: string): LandlordProperty | null {
    const existing = getLandlordProperties()
    return existing.find((p) => p.id === propertyId) ?? null
  }
  
  export function getLandlordBookings(): LandlordBooking[] {
    if (!isBrowser()) return []
    const parsed = safeParseJson<LandlordBooking[]>(window.localStorage.getItem(KEYS.BOOKINGS))
    return Array.isArray(parsed) ? parsed : []
  }
  
  export function saveLandlordBookings(bookings: LandlordBooking[]) {
    if (!isBrowser()) return
    window.localStorage.setItem(KEYS.BOOKINGS, JSON.stringify(bookings))
  }
  
  export function updateBookingStatus(bookingId: string, status: BookingStatus) {
    const existing = getLandlordBookings()
    const next = existing.map((b) => (b.id === bookingId ? { ...b, status } : b))
    saveLandlordBookings(next)
    return next
  }
  
  export function getLandlordProfile(): LandlordProfile | null {
    if (!isBrowser()) return null
    const parsed = safeParseJson<LandlordProfile>(window.localStorage.getItem(KEYS.PROFILE))
    return parsed ?? null
  }
  
  export function saveLandlordProfile(profile: LandlordProfile) {
    if (!isBrowser()) return
    window.localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile))
  }