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
import { ArrowLeft, Edit, MapPin, Home, CheckCircle2, Plus, X, Upload, Loader2 } from "lucide-react"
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
    // Clean up preview URLs when component unmounts or images change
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
                        ? "bg-primary text-primary-foreground border-primary"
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
                        ? "bg-primary text-primary-foreground border-primary"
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
                  { key: "inclusive_water", label: "Water" },
                  { key: "inclusive_electricity", label: "Electricity" },
                  { key: "inclusive_garbage", label: "Garbage" },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData[item.key as keyof UnitFormData] as boolean}
                      onChange={(e) =>
                        setFormData({ ...formData, [item.key]: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-border"
                    />
                    <span className="text-sm font-nunito">{item.label}</span>
                  </label>
                ))}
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
                  "Add Unit"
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

      // Upload images if any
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

      // Upload images if any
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

  if (!propertyId) {
    return (
      <div className="min-h-screen bg-background">
        <div className="pt-24 pb-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <Card>
              <CardContent className="p-6">
                <p className="text-sm text-muted-foreground font-nunito">Missing property id.</p>
                <Button asChild className="mt-4 tyrent-gradient text-white font-nunito">
                  <Link href={PageRoutes.LANDLORD_DASHBOARD}>Back to dashboard</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <div className="pt-24 pb-16">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <Card>
              <CardContent className="p-6">
                <p className="text-sm text-muted-foreground font-nunito">Loading property...</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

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
  const monthlyRevenue = units.reduce((sum, u) => {
    const price = Number((u as any).price_per_month ?? 0)
    return sum + (String(u.status ?? "").toUpperCase() === "OCCUPIED" ? price : 0)
  }, 0)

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

          <div className="flex items-center justify-between gap-4 mb-6">
            <Button asChild variant="outline" className="bg-transparent font-nunito">
              <Link href={PageRoutes.LANDLORD_DASHBOARD}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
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

          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <div className="relative">
                <img
                  src={images[0] ?? "/placeholder.svg"}
                  alt={apartment.name}
                  className="w-full h-64 md:h-80 object-cover"
                />
                <div className="absolute bottom-4 left-4 right-4">
                  <div className="rounded-xl bg-background/80 backdrop-blur border border-border p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h1 className="text-2xl md:text-3xl font-bold text-foreground font-montserrat">
                          {apartment.name}
                        </h1>
                        <p className="text-sm text-muted-foreground font-nunito flex items-center gap-1 mt-1">
                          <MapPin className="h-4 w-4" />
                          {apartment.address || "No address provided"}
                        </p>
                      </div>
                      <Badge className="tyrent-gradient text-white border-0">
                        {(apartment.verification_status ?? "NOT_REQUESTED").toString().toLowerCase()}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {images.length > 1 && (
            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
              {images.slice(1, 9).map((src) => (
                <img key={src} src={src} alt="Property image" className="w-full h-32 object-cover rounded-lg" />
              ))}
            </div>
          )}

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-xl font-bold text-foreground font-montserrat mb-2">Description</h2>
                  <p className="text-sm text-muted-foreground font-nunito whitespace-pre-wrap">
                    {apartment.overview_description || "No description provided."}
                  </p>
                </CardContent>
              </Card>

              {(apartment.amenities?.length ?? 0) > 0 && (
                <Card>
                  <CardContent className="p-6">
                    <h2 className="text-xl font-bold text-foreground font-montserrat mb-4">Amenities</h2>
                    <div className="flex flex-wrap gap-2">
                      {(apartment.amenities ?? []).map((a) => (
                        <Badge key={a.id} variant="outline" className="font-nunito">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          {a.name}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <h2 className="text-xl font-bold text-foreground font-montserrat">Units / Rooms</h2>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-nunito">
                        <Home className="h-3 w-3 mr-1" />
                        {units.length} total
                      </Badge>
                      <Button
                        size="sm"
                        onClick={() => setAddUnitOpen(true)}
                        className="tyrent-gradient text-white font-nunito h-8 px-3"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Add Unit
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {units.map((u) => {
                      const status = String(u.status ?? "VACANT").toUpperCase()
                      return (
                        <motion.div
                          key={String(u.id)}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex flex-col md:flex-row md:items-center justify-between gap-3 border border-border rounded-xl p-4 hover:bg-muted/30 transition-colors"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-foreground font-montserrat">
                                Unit {u.unit_number_or_id}
                              </p>
                              <Badge
                                className={
                                  status === "OCCUPIED"
                                    ? "bg-green-500 text-white border-0"
                                    : "bg-orange-500 text-white border-0"
                                }
                              >
                                {status.toLowerCase()}
                              </Badge>
                            </div>
                            <p className="text-sm text-muted-foreground font-nunito mt-1">
                              {u.type || "--"} • {u.size_sqft ? `${u.size_sqft} sqft` : "--"} •{" "}
                              {u.price_per_month ? `KES ${Number(u.price_per_month).toLocaleString()}/month` : "KES --"}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className="font-nunito">
                              {u.category || "RESIDENTIAL"}
                            </Badge>
                            {/* Quick status toggle */}
                            <Button
                              size="sm"
                              variant="outline"
                              className="font-nunito bg-transparent h-8 px-2 text-xs"
                              onClick={() =>
                                handleQuickStatusChange(u, status === "OCCUPIED" ? "VACANT" : "OCCUPIED")
                              }
                            >
                              Mark {status === "OCCUPIED" ? "Vacant" : "Occupied"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="font-nunito bg-transparent h-8 px-2 text-xs"
                              onClick={() => openEditModal(u)}
                            >
                              <Edit className="h-3 w-3 mr-1" />
                              Edit
                            </Button>
                          </div>
                        </motion.div>
                      )
                    })}
                    {units.length === 0 && (
                      <div className="p-8 border border-dashed border-border rounded-xl text-center">
                        <Home className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground font-nunito mb-3">No units added yet.</p>
                        <Button
                          onClick={() => setAddUnitOpen(true)}
                          className="tyrent-gradient text-white font-nunito"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          Add First Unit
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-xl font-bold text-foreground font-montserrat mb-4">Performance</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-lg border border-border p-4">
                      <p className="text-xs text-muted-foreground font-nunito">Occupied</p>
                      <p className="text-2xl font-bold text-green-600 font-montserrat">{occupied}</p>
                    </div>
                    <div className="rounded-lg border border-border p-4">
                      <p className="text-xs text-muted-foreground font-nunito">Vacant</p>
                      <p className="text-2xl font-bold text-orange-600 font-montserrat">{vacant}</p>
                    </div>
                    <div className="rounded-lg border border-border p-4 col-span-2">
                      <p className="text-xs text-muted-foreground font-nunito">Est. Monthly Revenue</p>
                      <p className="text-2xl font-bold text-foreground font-montserrat">
                        KES {monthlyRevenue.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {apartment.rules_and_policies?.trim() && (
                <Card>
                  <CardContent className="p-6">
                    <h2 className="text-xl font-bold text-foreground font-montserrat mb-2">Rules &amp; Policies</h2>
                    <p className="text-sm text-muted-foreground font-nunito whitespace-pre-wrap">
                      {apartment.rules_and_policies}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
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
