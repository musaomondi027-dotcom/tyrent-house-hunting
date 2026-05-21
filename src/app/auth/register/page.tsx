"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { KenyanPhoneInput } from "@/components/kenyan-phone-input"
import { PageRoutes } from "@/constants/page-routes"
import { AuthAlertBanner } from "@/components/auth/AuthAlertBanner"
import { Eye, EyeOff, FileText, IdCard, Lock, Mail, Upload, User, ArrowLeft, ArrowRight, Check, Home, Building2 } from "lucide-react"
import { backendRegister } from "@/lib/api/auth"

type UserRole = "TENANT" | "LANDLORD"
type Step = 1 | 2 | 3

function getErrorMessage(data: unknown) {
  if (!data || typeof data !== "object") return "Registration failed."
  const obj = data as Record<string, unknown>
  if (typeof obj.error === "string") return obj.error
  if (typeof obj.detail === "string") return obj.detail
  const firstField = Object.values(obj).find((v) => {
    if (typeof v === "string" && v.trim()) return true
    if (Array.isArray(v) && typeof v[0] === "string") return true
    return false
  })
  if (typeof firstField === "string") return firstField
  if (Array.isArray(firstField) && typeof firstField[0] === "string") return firstField[0]
  return "Registration failed."
}

// ── Step indicator ────────────────────────────────────────────────────────────
function StepIndicator({ current, total }: { current: Step; total: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => (
        <div key={n} className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 ${
            n < current
              ? "bg-primary text-primary-foreground"
              : n === current
                ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                : "bg-muted text-muted-foreground"
          }`}>
            {n < current ? <Check size={14} /> : n}
          </div>
          {n < total && (
            <div className={`w-10 h-0.5 transition-all duration-500 ${n < current ? "bg-primary" : "bg-muted"}`} />
          )}
        </div>
      ))}
    </div>
  )
}

// ── File upload row ───────────────────────────────────────────────────────────
function FileUploadField({
  label,
  icon: Icon,
  file,
  onChange,
  disabled,
}: {
  label: string
  icon: React.ElementType
  file: File | null
  onChange: (f: File | null) => void
  disabled?: boolean
}) {
  return (
    <div>
      <p className="text-sm font-medium mb-1.5">{label} *</p>
      <label className={`flex items-center gap-3 px-4 py-3 border-2 border-dashed rounded-xl cursor-pointer transition-colors ${
        file ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/40"
      }`}>
        <Icon size={18} className={file ? "text-primary" : "text-muted-foreground"} />
        <span className={`text-sm truncate flex-1 ${file ? "text-primary font-medium" : "text-muted-foreground"}`}>
          {file ? file.name : "Click to upload"}
        </span>
        {file && <Check size={16} className="text-primary shrink-0" />}
        <input
          type="file"
          accept=".jpg,.jpeg,.png,.pdf"
          className="hidden"
          disabled={disabled}
          onChange={(e) => onChange(e.target.files?.[0] || null)}
        />
      </label>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function RegisterPage() {
  const router = useRouter()

  // Step
  const [step, setStep] = useState<Step>(1)

  // Step 1 fields
  const [username, setUsername] = useState("")
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Step 2 fields
  const [role, setRole] = useState<UserRole | null>(null)

  // Step 3 fields (landlord)
  const [nationalId, setNationalId] = useState("")
  const [nationalIdImage, setNationalIdImage] = useState<File | null>(null)
  const [proofOfOwnership, setProofOfOwnership] = useState<File | null>(null)
  const [kraPin, setKraPin] = useState<File | null>(null)

  // UI state
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const totalSteps = role === "LANDLORD" ? 3 : 2

  // ── Step 1 → 2 ──
  const advanceToStep2 = () => {
    setError(null)
    if (!username.trim()) return setError("Username is required.")
    if (!email.trim()) return setError("Email is required.")
    if (!password) return setError("Password is required.")
    if (password !== confirmPassword) return setError("Passwords do not match.")
    setStep(2)
  }

  // ── Step 2 → 3 (landlord) or submit (tenant) ──
  const advanceFromStep2 = () => {
    setError(null)
    if (!role) return setError("Please select a role.")
    if (role === "TENANT") return handleSubmit("TENANT")
    setStep(3)
  }

  // ── Final submit ──
  const handleSubmit = async (resolvedRole: UserRole = role ?? "TENANT") => {
    setError(null)
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append("username", username)
      formData.append("full_name", fullName)
      formData.append("email", email)
      formData.append("phone_number", phone)
      formData.append("role", resolvedRole)
      formData.append("password", password)
      formData.append("password2", confirmPassword)

      if (resolvedRole === "LANDLORD") {
        if (!nationalId.trim() || !nationalIdImage || !proofOfOwnership || !kraPin) {
          setError("Please complete all landlord verification fields.")
          setLoading(false)
          return
        }
        formData.append("national_id", nationalId)
        formData.append("national_id_image", nationalIdImage)
        formData.append("proof_of_ownership", proofOfOwnership)
        formData.append("kra_pin", kraPin)
      }

      await backendRegister(formData)
      setSuccess("Account created! Redirecting to verify your email…")
      setTimeout(() => {
        router.push(`/auth/verify-otp?email=${encodeURIComponent(email.trim())}&from=register`)
      }, 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.")
    } finally {
      setLoading(false)
    }
  }

  const slideVariants = {
    enter: { opacity: 0, x: 32 },
    center: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -32 },
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-lg">

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-8"
          >
            <h1 className="text-3xl font-bold mb-2">Create account</h1>
            <p className="text-muted-foreground text-sm">
              {step === 1 && "Start with your basic details"}
              {step === 2 && "What best describes you?"}
              {step === 3 && "Verify your landlord identity"}
            </p>
          </motion.div>

          <StepIndicator current={step} total={totalSteps} />

          <Card className="shadow-xl border-0 overflow-hidden">
            <CardContent className="p-6">
              <AnimatePresence mode="wait">

                {/* ── STEP 1: Account basics ── */}
                {step === 1 && (
                  <motion.div
                    key="step1"
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.22 }}
                    className="space-y-4"
                  >
                    <div className="relative">
                      <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="Username *"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full px-4 py-3 border rounded-lg pl-10 bg-background"
                      />
                    </div>

                    <div className="relative">
                      <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="Full name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full px-4 py-3 border rounded-lg pl-10 bg-background"
                      />
                    </div>

                    <div className="relative">
                      <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="email"
                        placeholder="Email *"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-4 py-3 border rounded-lg pl-10 bg-background"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-foreground mb-1.5">Phone number</label>
                      <KenyanPhoneInput value={phone} onChange={setPhone} disabled={loading} />
                    </div>

                    <div className="relative">
                      <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type={showPassword ? "text" : "password"}
                        placeholder="Password *"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-4 py-3 border rounded-lg pl-10 pr-10 bg-background"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>

                    <div className="relative">
                      <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="Confirm password *"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full px-4 py-3 border rounded-lg pl-10 pr-10 bg-background"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>

                    {error && <AuthAlertBanner tone="error" message={error} />}

                    <Button onClick={advanceToStep2} className="w-full gap-2">
                      Continue <ArrowRight size={16} />
                    </Button>

                    <p className="text-sm text-center text-muted-foreground">
                      Already have an account?{" "}
                      <Link href="/auth/login" className="text-foreground underline">Sign in</Link>
                    </p>
                  </motion.div>
                )}

                {/* ── STEP 2: Role picker ── */}
                {step === 2 && (
                  <motion.div
                    key="step2"
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.22 }}
                    className="space-y-4"
                  >
                    <div className="grid grid-cols-2 gap-4">
                      {([
                        { value: "TENANT", label: "Tenant", sub: "I'm looking for a place to rent", Icon: Home },
                        { value: "LANDLORD", label: "Landlord", sub: "I have properties to list", Icon: Building2 },
                      ] as const).map(({ value, label, sub, Icon }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setRole(value)}
                          className={`flex flex-col items-center text-center gap-3 p-5 rounded-2xl border-2 transition-all duration-200 ${
                            role === value
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-border hover:border-primary/40 hover:bg-muted/40"
                          }`}
                        >
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                            role === value ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                          }`}>
                            <Icon size={22} />
                          </div>
                          <div>
                            <p className="font-semibold text-sm">{label}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>
                          </div>
                          {role === value && (
                            <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                              <Check size={12} className="text-primary-foreground" />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>

                    {role === "LANDLORD" && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4"
                      >
                        <p className="text-sm text-amber-800 dark:text-amber-300 font-medium">📋 Next step</p>
                        <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                          You'll need to upload your National ID, proof of ownership, and KRA PIN document to verify your account.
                        </p>
                      </motion.div>
                    )}

                    {error && <AuthAlertBanner tone="error" message={error} />}

                    <div className="flex gap-3 pt-1">
                      <Button
                        variant="outline"
                        onClick={() => { setError(null); setStep(1) }}
                        className="gap-2 flex-1"
                      >
                        <ArrowLeft size={16} /> Back
                      </Button>
                      <Button
                        onClick={advanceFromStep2}
                        disabled={!role || loading}
                        className="gap-2 flex-1"
                      >
                        {role === "LANDLORD" ? <>Continue <ArrowRight size={16} /></> : loading ? "Creating…" : "Create account"}
                      </Button>
                    </div>
                  </motion.div>
                )}

                {/* ── STEP 3: Landlord verification ── */}
                {step === 3 && (
                  <motion.div
                    key="step3"
                    variants={slideVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.22 }}
                    className="space-y-5"
                  >
                    <div className="relative">
                      <IdCard size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="text"
                        placeholder="National ID number *"
                        value={nationalId}
                        onChange={(e) => setNationalId(e.target.value)}
                        className="w-full px-4 py-3 border rounded-lg pl-10 bg-background"
                      />
                    </div>

                    <FileUploadField
                      label="National ID image"
                      icon={Upload}
                      file={nationalIdImage}
                      onChange={setNationalIdImage}
                      disabled={loading}
                    />
                    <FileUploadField
                      label="Proof of ownership"
                      icon={FileText}
                      file={proofOfOwnership}
                      onChange={setProofOfOwnership}
                      disabled={loading}
                    />
                    <FileUploadField
                      label="KRA PIN document"
                      icon={FileText}
                      file={kraPin}
                      onChange={setKraPin}
                      disabled={loading}
                    />

                    {error && <AuthAlertBanner tone="error" message={error} />}
                    {success && <AuthAlertBanner tone="success" message={success} />}

                    <div className="flex gap-3 pt-1">
                      <Button
                        variant="outline"
                        onClick={() => { setError(null); setStep(2) }}
                        disabled={loading}
                        className="gap-2 flex-1"
                      >
                        <ArrowLeft size={16} /> Back
                      </Button>
                      <Button
                        onClick={() => handleSubmit("LANDLORD")}
                        disabled={loading}
                        className="gap-2 flex-1"
                      >
                        {loading ? "Creating…" : "Create account"}
                      </Button>
                    </div>
                  </motion.div>
                )}

              </AnimatePresence>
            </CardContent>
          </Card>

          <div className="mt-6 text-center">
            <Link href={PageRoutes.PROPERTIES} className="text-sm text-muted-foreground underline">
              Continue browsing properties
            </Link>
          </div>

        </div>
      </div>
    </div>
  )
}