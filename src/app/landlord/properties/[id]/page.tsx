"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useParams } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { PageRoutes } from "@/constants/page-routes"
import {
  ArrowLeft, Edit, MapPin, Home, CheckCircle2, Plus, X, Upload, Loader2,
  Droplets, Zap, Trash2, Building2, Users, DollarSign, Image as ImageIcon
} from "lucide-react"
import { ApiError } from "@/lib/api/client"
import {
  backendGetApartment,
  backendListUnits,
  backendCreateUnit,
  backendUpdateUnit,
  backendDeleteUnit,
  backendUploadUnitImages,
  type BackendApartment,
  type BackendUnit,
} from "@/lib/api/properties"

function normalizeImage(src: string) {
  if (!src) return "/placeholder.svg"
  if (src.startsWith("http") || src.startsWith("/")) return src
  return `/${src}`
}

type UnitFormData = {
  unit_number_or_id: string
  type: string
  category: string
  price_per_month: string
  size_sqft: string
  status: string
  description: string
  inclusive_water: boolean
  inclusive_electricity: boolean
  inclusive_garbage: boolean
}

const UNIT_TYPES = ["Single", "Bedsitter", "1 Bedroom", "2 Bedroom", "3 Bedroom", "Shop", "Office"]
const UNIT_CATEGORIES = ["RESIDENTIAL", "COMMERCIAL"]
const UNIT_STATUSES = ["VACANT", "OCCUPIED"]

function UnitFormModal({
  isOpen,
  onClose,
  onSubmit,
  loading,
  initialData,
  mode,
}: {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: UnitFormData, images: File[]) => void
  loading: boolean
  initialData?: Partial<UnitFormData>
  mode: "add" | "edit"
}) {
  const [formData, setFormData] = useState<UnitFormData>({
    unit_number_or_id: "",
    type: "Single",
    category: "RESIDENTIAL",
    price_per_month: "",
    size_sqft: "",
    status: "VACANT",
    description: "",
    inclusive_water: false,
    inclusive_electricity: false,
    inclusive_garbage: false,
  })
  const [images, setImages] = useState<File[]>([])
  const [previewUrls, setPreviewUrls] = useState<string[]>([])

  useEffect(() => {
    if (initialData) {
      setFormData((prev) => ({ ...prev, ...initialData }))
    }
  }, [initialData])

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [previewUrls])

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    setImages((prev) => [...prev, ...files])
    const newPreviewUrls = files.map((file) => URL.createObjectURL(file))
    setPreviewUrls((prev) => [...prev, ...newPreviewUrls])
  }

  const removeImage = (index: number) => {
    URL.revokeObjectURL(previewUrls[index])
    setImages((prev) => prev.filter((_, i) => i !== index))
    setPreviewUrls((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSubmit(formData, images)
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-background border border-border rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        >
          <div className="sticky top-0 bg-background border-b border-border p-4 flex items-center justify-between">
            <h2 className="text-xl font-bold text-foreground font-montserrat">
              {mode === "add" ? "Add New Unit" : "Edit Unit"}
            </h2>
            <Button variant="ghost" size="icon" onClick={onClose} disabled={loading}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="p-4 space-y-4">
            {/* Upload Photos Section */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2 font-nunito">
                Upload Photos
              </label>
              <div className="border-2 border-dashed border-border rounded-xl p-4 text-center hover:border-primary/50 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageChange}
                  className="hidden"
                  id="unit-images"
                />
                <label htmlFor="unit-images" className="cursor-pointer">
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground font-nunito">Click to upload images</p>
                </label>
              </div>
              {previewUrls.length > 0 && (
                <div className="flex gap-2 mt-3 flex-wrap">
                  {previewUrls.map((url, index) => (
                    <div key={index} className="relative w-16 h-16 rounded-lg overflow-hidden">
                      <img src={url} alt={`Preview ${index + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        className="absolute top-0 right-0 bg-red-500 text-white p-0.5 rounded-bl"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Unit Number */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1 font-nunito">
                Unit No.
              </label>
              <Input
                value={formData.unit_number_or_id}
                onChange={(e) => setFormData({ ...formData, unit_number_or_id: e.target.value })}
                placeholder="e.g., A101"
                required
              />
            </div>

            {/* Type */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1 font-nunito">
                Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                {UNIT_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setFormData({ ...formData, type })}
                    className={`px-3 py-2 text-sm rounded-lg border transition-colors font-nunito ${
                      formData.type === type
                        ? "tyrent-gradient text-white border-transparent"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1 font-nunito">
                Category
              </label>
              <div className="flex gap-2">
                {UNIT_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFormData({ ...formData, category: cat })}
                    className={`flex-1 px-3 py-2 text-sm rounded-lg border transition-colors font-nunito ${
                      formData.category === cat
                        ? "tyrent-gradient text-white border-transparent"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    {cat.charAt(0) + cat.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Rent & Size */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1 font-nunito">
                  Rent (KES)
                </label>
                <Input
                  type="number"
                  value={formData.price_per_month}
                  onChange={(e) => setFormData({ ...formData, price_per_month: e.target.value })}
                  placeholder="e.g., 15000"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1 font-nunito">
                  Size (sqft)
                </label>
                <Input
                  type="number"
                  value={formData.size_sqft}
                  onChange={(e) => setFormData({ ...formData, size_sqft: e.target.value })}
                  placeholder="e.g., 450"
                />
              </div>
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1 font-nunito">
                Status
              </label>
              <div className="flex gap-2">
                {UNIT_STATUSES.map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setFormData({ ...formData, status })}
                    className={`flex-1 px-3 py-2 text-sm rounded-lg border transition-colors font-nunito ${
                      formData.status === status
                        ? status === "VACANT"
                          ? "bg-orange-500 text-white border-orange-500"
                          : "bg-green-500 text-white border-green-500"
                        : "border-border hover:bg-muted"
                    }`}
                  >
                    {status.charAt(0) + status.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Inclusive Utilities */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2 font-nunito">
                Inclusive (in rent)
              </label>
              <div className="flex flex-wrap gap-3">
                {[
                  { key: "inclusive_water", label: "Water", icon: Droplets },
                  { key: "inclusive_electricity", label: "Electricity", icon: Zap },
                  { key: "inclusive_garbage", label: "Garbage", icon: Trash2 },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData[item.key as keyof UnitFormData] as boolean}
                        onChange={(e) =>
                          setFormData({ ...formData, [item.key]: e.target.checked })
                        }
                        className="w-4 h-4 rounded border-border accent-primary"
                      />
                      <Icon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-nunito">{item.label}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1 font-nunito">
                Description (Optional)
              </label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Additional details about this unit..."
                rows={3}
              />
            </div>

            {/* Submit */}
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={loading}
                className="flex-1 bg-transparent font-nunito"
              >
                Cancel
              </Button>
              <Button type="submit" disabled={loading} className="flex-1 tyrent-gradient text-white font-nunito">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : mode === "add" ? (
                  "Save Unit"
                ) : (
                  "Save Changes"
                )}
              </Button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

// Unit Card Component matching wireframe
function UnitCard({
  unit,
  onEdit,
  onQuickStatusChange,
}: {
  unit: BackendUnit
  onEdit: () => void
  onQuickStatusChange: (newStatus: string) => void
}) {
  const status = String(unit.status ?? "VACANT").toUpperCase()
  const isOccupied = status === "OCCUPIED"
  const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")
  
  // Get first unit image if available
  const getUnitImage = () => {
    const interior = unit.interior_images as string[] | undefined
    if (interior && interior.length > 0) {
      const img = interior[0]
      return img.startsWith("http") ? img : `${API_BASE}${img.startsWith("/") ? "" : "/"}${img}`
    }
    return null
  }
  
  const unitImage = getUnitImage()

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border rounded-xl overflow-hidden hover:shadow-lg transition-all"
    >
      {/* Unit Photo */}
      <div className="relative h-32 bg-muted">
        {unitImage ? (
          <img src={unitImage} alt={`Unit ${unit.unit_number_or_id}`} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <ImageIcon className="h-10 w-10 text-muted-foreground/40" />
          </div>
        )}
        {/* Status Badge */}
        <div className="absolute top-2 right-2">
          <Badge
            className={`${
              isOccupied
                ? "bg-green-500 text-white border-0"
                : "bg-orange-500 text-white border-0"
            } text-xs font-nunito`}
          >
            {isOccupied ? "Occupied" : "Vacant"}
          </Badge>
        </div>
      </div>

      {/* Unit Info */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h4 className="font-bold text-foreground font-montserrat">Unit {unit.unit_number_or_id}</h4>
            <p className="text-xs text-muted-foreground font-nunito">{unit.type || "Single Room"}</p>
          </div>
          <p className="text-sm font-bold text-primary font-montserrat">
            KES {Number(unit.price_per_month || 0).toLocaleString()}
          </p>
        </div>

        {/* Amenities/Inclusives */}
        <div className="flex items-center gap-2 mb-3 text-xs text-muted-foreground font-nunito">
          <span className="flex items-center gap-1">
            <Droplets className="h-3 w-3" />
            Water
          </span>
          <span className="flex items-center gap-1">
            <Zap className="h-3 w-3" />
            Electricity
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            className="flex-1 font-nunito bg-transparent h-8 text-xs"
            onClick={() => onQuickStatusChange(isOccupied ? "VACANT" : "OCCUPIED")}
          >
            Mark {isOccupied ? "Vacant" : "Occupied"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="font-nunito bg-transparent h-8 px-3"
            onClick={onEdit}
          >
            <Edit className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </motion.div>
  )
}

export default function LandlordPropertyViewPage() {
  const params = useParams<{ id: string }>()
  const propertyId = params?.id

  const [apartment, setApartment] = useState<BackendApartment | null>(null)
  const [units, setUnits] = useState<BackendUnit[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [banner, setBanner] = useState<{ title: string; message: string; tone?: "success" | "error" | "info" } | null>(null)

  // Modal states
  const [addUnitOpen, setAddUnitOpen] = useState(false)
  const [editUnitOpen, setEditUnitOpen] = useState(false)
  const [selectedUnit, setSelectedUnit] = useState<BackendUnit | null>(null)
  const [unitActionLoading, setUnitActionLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!propertyId) return
      setLoading(true)
      setLoadError(null)
      try {
        const [apt, u] = await Promise.all([backendGetApartment(propertyId), backendListUnits({ apartment: propertyId })])
        if (cancelled) return
        setApartment(apt)
        setUnits(Array.isArray(u) ? u : [])
      } catch (err) {
        const msg =
          err instanceof ApiError && err.status === 404
            ? "Property not found."
            : err instanceof Error
              ? err.message
              : "Failed to load property."
        if (!cancelled) {
          setLoadError(msg)
          setApartment(null)
          setUnits([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [propertyId])

  const images = useMemo(() => {
    if (!apartment) return []
    const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "")
    const abs = (url?: string | null) =>
      !url ? "" : url.startsWith("http://") || url.startsWith("https://") ? url : `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`
    const merged = [abs(apartment.exterior_image_url || apartment.exterior_image)].map(normalizeImage).filter(Boolean)
    return Array.from(new Set(merged))
  }, [apartment])

  const handleAddUnit = async (data: UnitFormData, imageFiles: File[]) => {
    if (!propertyId) return
    setUnitActionLoading(true)
    try {
      const newUnit = await backendCreateUnit({
        apartment: propertyId,
        unit_number_or_id: data.unit_number_or_id,
        type: data.type,
        category: data.category,
        price_per_month: data.price_per_month,
        size_sqft: data.size_sqft || undefined,
        status: data.status,
        description: data.description || undefined,
      })

      if (imageFiles.length > 0) {
        try {
          await backendUploadUnitImages(String(newUnit.id), imageFiles, "interior")
        } catch {
          // Image upload failed but unit was created
        }
      }

      setUnits((prev) => [...prev, newUnit])
      setAddUnitOpen(false)
      setBanner({ title: "Unit added", message: `Unit ${data.unit_number_or_id} has been added successfully.`, tone: "success" })
    } catch (err) {
      setBanner({
        title: "Failed to add unit",
        message: err instanceof Error ? err.message : "Something went wrong.",
        tone: "error",
      })
    } finally {
      setUnitActionLoading(false)
    }
  }

  const handleEditUnit = async (data: UnitFormData, imageFiles: File[]) => {
    if (!selectedUnit) return
    setUnitActionLoading(true)
    try {
      const updatedUnit = await backendUpdateUnit(String(selectedUnit.id), {
        unit_number_or_id: data.unit_number_or_id,
        type: data.type,
        category: data.category,
        price_per_month: data.price_per_month,
        size_sqft: data.size_sqft || undefined,
        status: data.status,
        description: data.description || undefined,
      })

      if (imageFiles.length > 0) {
        try {
          await backendUploadUnitImages(String(selectedUnit.id), imageFiles, "interior")
        } catch {
          // Image upload failed but unit was updated
        }
      }

      setUnits((prev) => prev.map((u) => (u.id === selectedUnit.id ? { ...u, ...updatedUnit } : u)))
      setEditUnitOpen(false)
      setSelectedUnit(null)
      setBanner({ title: "Unit updated", message: `Unit ${data.unit_number_or_id} has been updated.`, tone: "success" })
    } catch (err) {
      setBanner({
        title: "Failed to update unit",
        message: err instanceof Error ? err.message : "Something went wrong.",
        tone: "error",
      })
    } finally {
      setUnitActionLoading(false)
    }
  }

  const handleQuickStatusChange = async (unit: BackendUnit, newStatus: string) => {
    try {
      await backendUpdateUnit(String(unit.id), { status: newStatus })
      setUnits((prev) =>
        prev.map((u) => (u.id === unit.id ? { ...u, status: newStatus } : u))
      )
      setBanner({
        title: "Status updated",
        message: `Unit ${unit.unit_number_or_id} is now ${newStatus.toLowerCase()}.`,
        tone: "success",
      })
    } catch (err) {
      setBanner({
        title: "Failed to update status",
        message: err instanceof Error ? err.message : "Something went wrong.",
        tone: "error",
      })
    }
  }

  const openEditModal = (unit: BackendUnit) => {
    setSelectedUnit(unit)
    setEditUnitOpen(true)
  }

  // Loading state
  if (!propertyId || loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="pt-24 pb-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                  <p className="text-sm text-muted-foreground font-nunito">Loading property...</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  // Error state
  if (!apartment) {
    return (
      <div className="min-h-screen bg-background">
        <div className="pt-24 pb-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <Card>
              <CardContent className="p-6">
                <p className="text-lg font-semibold text-foreground font-montserrat">Property not found</p>
                <p className="text-sm text-muted-foreground font-nunito mt-1">
                  {loadError || "This listing may have been removed or you may need to create it again."}
                </p>
                <div className="mt-4 flex gap-2">
                  <Button asChild variant="outline" className="bg-transparent font-nunito">
                    <Link href={PageRoutes.LANDLORD_DASHBOARD}>
                      <ArrowLeft className="h-4 w-4 mr-2" />
                      Back to dashboard
                    </Link>
                  </Button>
                  <Button asChild className="tyrent-gradient text-white font-nunito">
                    <Link href={PageRoutes.LANDLORD_CREATE_PROPERTY}>Add New Property</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  const occupied = units.filter((u) => String(u.status ?? "").toUpperCase() === "OCCUPIED").length
  const vacant = units.filter((u) => String(u.status ?? "").toUpperCase() === "VACANT").length
  const totalUnits = units.length

  const bannerColors = {
    success: "border-emerald-200 bg-emerald-50 dark:bg-emerald-950/20 dark:border-emerald-900",
    error: "border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900",
    info: "border-border bg-card",
  }
  const bannerTextColors = {
    success: "text-emerald-900 dark:text-emerald-100",
    error: "text-red-900 dark:text-red-100",
    info: "text-foreground",
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {/* Banner */}
          {banner && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`mb-6 rounded-xl border p-4 ${bannerColors[banner.tone ?? "info"]}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className={`font-semibold font-montserrat ${bannerTextColors[banner.tone ?? "info"]}`}>
                    {banner.title}
                  </p>
                  <p className="text-sm text-muted-foreground font-nunito">{banner.message}</p>
                </div>
                <Button variant="ghost" size="sm" className="font-nunito shrink-0" onClick={() => setBanner(null)}>
                  Dismiss
                </Button>
              </div>
            </motion.div>
          )}

          {/* Header with Back + Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <Button asChild variant="outline" className="bg-transparent font-nunito w-fit">
              <Link href={PageRoutes.LANDLORD_DASHBOARD}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Link>
            </Button>
            <div className="flex gap-2">
              <Button onClick={() => setAddUnitOpen(true)} className="tyrent-gradient text-white font-nunito">
                <Plus className="h-4 w-4 mr-2" />
                Add Unit
              </Button>
              <Button asChild variant="outline" className="bg-transparent font-nunito">
                <Link href={`${PageRoutes.LANDLORD_CREATE_PROPERTY}?edit=${apartment.id}`}>
                  <Edit className="h-4 w-4 mr-2" />
                  Edit Listing
                </Link>
              </Button>
            </div>
          </div>

          {/* Property Cover Card - matches wireframe "Photo Cover" */}
          <Card className="overflow-hidden mb-6">
            <CardContent className="p-0">
              <div className="relative">
                <img
                  src={images[0] ?? "/placeholder.svg"}
                  alt={apartment.name}
                  className="w-full h-64 md:h-80 object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <Badge className="tyrent-gradient text-white border-0 mb-2">
                        {(apartment.verification_status ?? "PENDING").toString().replace("_", " ")}
                      </Badge>
                      <h1 className="text-2xl md:text-3xl font-bold text-white font-montserrat">
                        {apartment.name}
                      </h1>
                      <p className="text-white/80 font-nunito flex items-center gap-1 mt-1">
                        <MapPin className="h-4 w-4" />
                        {apartment.address || "No address provided"}
                      </p>
                      {apartment.landlord_info?.full_name && (
                        <p className="text-white/60 text-sm font-nunito mt-1">
                          Host: {apartment.landlord_info.full_name}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats Row - TOTAL, Occupied, Vacancies */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl tyrent-gradient flex items-center justify-center">
                  <Building2 className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground font-montserrat">{totalUnits}</p>
                  <p className="text-xs text-muted-foreground font-nunito">TOTAL Units</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center">
                  <Users className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-green-600 font-montserrat">{occupied}</p>
                  <p className="text-xs text-muted-foreground font-nunito">Occupied</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-500 flex items-center justify-center">
                  <Home className="h-5 w-5 text-white" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-orange-600 font-montserrat">{vacant}</p>
                  <p className="text-xs text-muted-foreground font-nunito">Vacancies</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Units Grid - matching wireframe layout */}
          <Card className="mb-6">
            <CardContent className="p-6">
              <div className="flex items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="text-xl font-bold text-foreground font-montserrat">Units / Rooms</h2>
                  <p className="text-sm text-muted-foreground font-nunito">
                    Manage your property units
                  </p>
                </div>
                <Button onClick={() => setAddUnitOpen(true)} className="tyrent-gradient text-white font-nunito">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Unit
                </Button>
              </div>

              {units.length === 0 ? (
                <div className="border-2 border-dashed border-border rounded-xl p-12 text-center">
                  <Home className="h-12 w-12 text-muted-foreground/40 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-foreground font-montserrat mb-1">No units yet</h3>
                  <p className="text-sm text-muted-foreground font-nunito mb-4">
                    Add your first unit to start renting
                  </p>
                  <Button onClick={() => setAddUnitOpen(true)} className="tyrent-gradient text-white font-nunito">
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Unit
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {units.map((unit) => (
                    <UnitCard
                      key={String(unit.id)}
                      unit={unit}
                      onEdit={() => openEditModal(unit)}
                      onQuickStatusChange={(newStatus) => handleQuickStatusChange(unit, newStatus)}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Property Details - Description, Amenities, Rules */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Description */}
            <Card>
              <CardContent className="p-6">
                <h2 className="text-lg font-bold text-foreground font-montserrat mb-3">Description</h2>
                <p className="text-sm text-muted-foreground font-nunito whitespace-pre-wrap leading-relaxed">
                  {apartment.overview_description || "No description provided."}
                </p>
              </CardContent>
            </Card>

            {/* Amenities */}
            {(apartment.amenities?.length ?? 0) > 0 && (
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-lg font-bold text-foreground font-montserrat mb-3">Amenities</h2>
                  <div className="flex flex-wrap gap-2">
                    {(apartment.amenities ?? []).map((a) => (
                      <Badge key={a.id} variant="outline" className="font-nunito">
                        <CheckCircle2 className="h-3 w-3 mr-1 text-green-500" />
                        {a.name}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Rules & Policies */}
            {apartment.rules_and_policies?.trim() && (
              <Card className="lg:col-span-2">
                <CardContent className="p-6">
                  <h2 className="text-lg font-bold text-foreground font-montserrat mb-3">Rules &amp; Policies</h2>
                  <p className="text-sm text-muted-foreground font-nunito whitespace-pre-wrap leading-relaxed">
                    {apartment.rules_and_policies}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Add Unit Modal */}
      <UnitFormModal
        isOpen={addUnitOpen}
        onClose={() => setAddUnitOpen(false)}
        onSubmit={handleAddUnit}
        loading={unitActionLoading}
        mode="add"
      />

      {/* Edit Unit Modal */}
      <UnitFormModal
        isOpen={editUnitOpen}
        onClose={() => {
          setEditUnitOpen(false)
          setSelectedUnit(null)
        }}
        onSubmit={handleEditUnit}
        loading={unitActionLoading}
        mode="edit"
        initialData={
          selectedUnit
            ? {
                unit_number_or_id: selectedUnit.unit_number_or_id,
                type: selectedUnit.type || "Single",
                category: selectedUnit.category || "RESIDENTIAL",
                price_per_month: String(selectedUnit.price_per_month || ""),
                size_sqft: String(selectedUnit.size_sqft || ""),
                status: selectedUnit.status || "VACANT",
                description: selectedUnit.description || "",
              }
            : undefined
        }
      />
    </div>
  )
}
