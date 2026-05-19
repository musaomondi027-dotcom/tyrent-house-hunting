"use client"

import { useState, useEffect, useRef } from "react"
import Image from "next/image"
import Link from "next/link"
import { createPortal } from "react-dom"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/components/theme-provider"
import { useRouter, usePathname } from "next/navigation"
import { AUTH_CHANGED_EVENT, getSession, signOut } from "@/lib/auth"
import { dashboardRouteForRole } from "@/lib/route-guards"
import { Menu, X, Home, Search, Sun, Moon, LayoutDashboard, Heart, ChevronDown, LogIn, UserPlus } from "lucide-react"

export default function Header() {
  const router = useRouter()
  const pathname = usePathname()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [sessionRole, setSessionRole] = useState<string | null>(null)
  const [sessionName, setSessionName] = useState<string | null>(null)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    const sync = () => {
      const session = getSession()
      setSessionRole(session?.user.role ?? null)
      setSessionName(session?.user.fullName ?? null)
    }
    sync()
    window.addEventListener("storage", sync)
    window.addEventListener(AUTH_CHANGED_EVENT, sync)
    return () => {
      window.removeEventListener("storage", sync)
      window.removeEventListener(AUTH_CHANGED_EVENT, sync)
    }
  }, [])

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20)
    window.addEventListener("scroll", handleScroll)
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => { setIsMenuOpen(false) }, [pathname])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light")
  const dashboardHref = sessionRole ? dashboardRouteForRole(sessionRole as any) : "/auth/login"
  const showMyBookings = sessionRole !== "landlord" && sessionRole !== "admin"
  const firstLetter = sessionName ? sessionName.trim()[0].toUpperCase() : null

  // ── Visibility logic ──────────────────────────────────────────────────────
  // When NOT scrolled we're over the hero image → use white text.
  // When scrolled the background is solid (bg-background) → use theme-aware text.
  const onHero = !scrolled

  // Text colours
  const textBase   = onHero ? "text-white"          : "text-foreground"
  const mutedBase  = onHero ? "text-white/80"        : "text-muted-foreground"
  const hoverBg    = onHero ? "hover:bg-white/15"    : "hover:bg-accent"

  // Active nav pill
  const activePill = onHero
    ? "text-white bg-white/20"
    : "text-foreground bg-accent"

  // Border for sign-in button
  const signInBorder = onHero
    ? "border-white/40 text-white hover:bg-white/15"
    : "border-border text-foreground hover:bg-accent"

  // Sign-up button: always high contrast
  const signUpBtn = onHero
    ? "bg-white text-black hover:bg-white/90"
    : "bg-foreground text-background hover:opacity-90"

  // User avatar pill border
  const avatarPill = onHero
    ? "border-white/40 text-white hover:bg-white/15"
    : "border-border text-foreground hover:bg-accent"

  const isActive = (href: string) => href === "/" ? pathname === "/" : pathname.startsWith(href)

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/properties", label: "Properties" },
    ...(showMyBookings ? [{ href: "/tenant/dashboard", label: "My Bookings" }] : []),
  ]

  const mobileNavLinks = [
    { href: "/", label: "Home", Icon: Home },
    { href: "/properties", label: "Browse Properties", Icon: Search },
    ...(showMyBookings ? [{ href: "/tenant/dashboard", label: "My Bookings", Icon: Heart }] : []),
    ...(sessionRole ? [{ href: dashboardHref, label: "Dashboard", Icon: LayoutDashboard }] : []),
  ]

  const mobileMenuOverlay =
    mounted && isMenuOpen
      ? createPortal(
          <>
            <div
              className="fixed inset-0 z-[200] md:hidden pointer-events-auto bg-black/50 backdrop-blur-sm"
              onClick={() => setIsMenuOpen(false)}
            />
            <div className="fixed top-16 left-0 right-0 bottom-0 z-[210] md:hidden overflow-y-auto pointer-events-auto bg-background border-t border-border shadow-2xl">
              <div className="container mx-auto px-4 py-6">
                <div className="space-y-1 mb-8">
                  {mobileNavLinks.map(({ href, label, Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setIsMenuOpen(false)}
                      className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors group ${
                        isActive(href) ? "bg-primary/10 text-primary" : "hover:bg-accent"
                      }`}
                    >
                      <Icon className={`h-5 w-5 ${isActive(href) ? "text-primary" : "text-muted-foreground"}`} />
                      <span className={`text-base font-medium ${isActive(href) ? "text-primary" : "text-foreground"}`}>
                        {label}
                      </span>
                      {isActive(href) && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary" />}
                    </Link>
                  ))}
                </div>

                <div className="space-y-3 px-4">
                  {sessionRole ? (
                    <>
                      <Button size="lg" variant="outline" className="w-full justify-center bg-transparent" asChild>
                        <Link href="/profile">Profile</Link>
                      </Button>
                      <Button
                        size="lg"
                        className="w-full justify-center tyrent-gradient text-white"
                        onClick={() => {
                          signOut()
                          setSessionRole(null)
                          setSessionName(null)
                          setIsMenuOpen(false)
                          router.push("/auth/login")
                        }}
                      >
                        Sign out
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button size="lg" variant="outline" className="w-full justify-center bg-transparent" asChild onClick={() => setIsMenuOpen(false)}>
                        <Link href="/auth/login"><LogIn className="h-4 w-4 mr-2" />Sign In</Link>
                      </Button>
                      <Button size="lg" className="w-full justify-center tyrent-gradient text-white" asChild onClick={() => setIsMenuOpen(false)}>
                        <Link href="/auth/register"><UserPlus className="h-4 w-4 mr-2" />Sign Up</Link>
                      </Button>
                    </>
                  )}
                </div>

                {mounted && (
                  <div className="flex items-center justify-between px-4 py-4 mt-6 border-t border-border">
                    <span className="text-sm font-medium text-foreground">{theme === "light" ? "Light Mode" : "Dark Mode"}</span>
                    <Button variant="outline" size="icon" onClick={toggleTheme} className="rounded-full bg-transparent">
                      {theme === "light" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </>,
          document.body,
        )
      : null

  return (
    <header className={`fixed top-0 left-0 right-0 z-[70] transition-all duration-300 ${
      scrolled
        ? "bg-background/95 backdrop-blur-md border-b border-border/50 shadow-sm"
        : "bg-transparent"
    }`}>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-6">

          {/* ── Logo ── */}
          <Link href="/" className="shrink-0 z-50 flex items-center gap-2">
            {/* Icon-only mark — gold T with roof, no black background */}
            <svg width="36" height="36" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
              {/* Horizontal bar of T */}
              <rect x="20" y="20" width="160" height="28" rx="6" fill="url(#gold)" />
              {/* Vertical stem */}
              <rect x="86" y="48" width="28" height="80" rx="4" fill="url(#gold)" />
              {/* Roof lines */}
              <polyline points="30,110 100,70 170,110" stroke="url(#gold)" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
              {/* Window */}
              <rect x="82" y="120" width="16" height="16" rx="2" fill="url(#gold)" />
              <rect x="102" y="120" width="16" height="16" rx="2" fill="url(#gold)" />
              <rect x="82" y="140" width="16" height="16" rx="2" fill="url(#gold)" />
              <rect x="102" y="140" width="16" height="16" rx="2" fill="url(#gold)" />
              {/* Door */}
              <rect x="88" y="158" width="24" height="26" rx="3" fill="url(#gold)" />
              <defs>
                <linearGradient id="gold" x1="0" y1="0" x2="200" y2="200" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#f5d485"/>
                  <stop offset="50%" stopColor="#c9962a"/>
                  <stop offset="100%" stopColor="#f5d485"/>
                </linearGradient>
              </defs>
            </svg>
            {/* Wordmark */}
            <span
              className="text-xl font-bold tracking-[0.18em] uppercase"
              style={{ color: onHero ? "#f5d485" : "var(--color-foreground, currentColor)" }}
            >
              TYRENT
            </span>
          </Link>

          {/* ── Desktop nav ── */}
          <nav className="hidden md:flex items-center gap-1 flex-1 justify-center">
            {navLinks.map(({ href, label }) => (
              <Link key={href} href={href}>
                <button className={`relative px-4 py-2 text-sm font-medium rounded-full transition-all duration-200 ${
                  isActive(href) ? activePill : `${textBase} ${hoverBg}`
                }`}>
                  {label}
                  {isActive(href) && (
                    <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${onHero ? "bg-white" : "bg-primary"}`} />
                  )}
                </button>
              </Link>
            ))}
          </nav>

          {/* ── Right side ── */}
          <div className="hidden md:flex items-center gap-2 shrink-0">

            {/* Theme toggle */}
            {mounted && (
              <button
                onClick={toggleTheme}
                className={`p-2 rounded-full transition-colors ${hoverBg}`}
                title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              >
                {theme === "light"
                  ? <Moon className={`h-[18px] w-[18px] ${mutedBase}`} />
                  : <Sun  className={`h-[18px] w-[18px] ${mutedBase}`} />
                }
              </button>
            )}

            {mounted && (
              <>
                {sessionRole ? (
                  /* Signed-in: avatar + dropdown */
                  <div className="relative" ref={userMenuRef}>
                    <button
                      onClick={() => setUserMenuOpen(v => !v)}
                      className={`flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-full border transition-all ${avatarPill}`}
                    >
                      <span className="w-7 h-7 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center select-none">
                        {firstLetter}
                      </span>
                      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${userMenuOpen ? "rotate-180" : ""} ${mutedBase}`} />
                    </button>

                    {userMenuOpen && (
                      <div className="absolute right-0 top-full mt-2 w-48 bg-background border border-border rounded-2xl shadow-xl overflow-hidden z-50 py-1">
                        <div className="px-4 py-3 border-b border-border">
                          <p className="text-sm font-semibold text-foreground">{sessionName}</p>
                          <p className="text-xs text-muted-foreground capitalize">{sessionRole?.toLowerCase()}</p>
                        </div>
                        <Link
                          href={dashboardHref}
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-accent transition-colors"
                        >
                          <LayoutDashboard className="h-4 w-4 text-muted-foreground" />
                          Dashboard
                        </Link>
                        <Link
                          href="/profile"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-4 py-2.5 text-sm text-foreground hover:bg-accent transition-colors"
                        >
                          <span className="h-4 w-4 text-muted-foreground text-center text-xs">👤</span>
                          Profile
                        </Link>
                        <div className="border-t border-border mt-1 pt-1">
                          <button
                            onClick={() => {
                              setUserMenuOpen(false)
                              signOut()
                              setSessionRole(null)
                              setSessionName(null)
                              router.push("/auth/login")
                            }}
                            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                          >
                            Sign out
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Signed-out */
                  <div className="flex items-center gap-2">
                    <Link href="/auth/login">
                      <button className={`px-4 py-2 text-sm font-medium rounded-full border transition-all ${signInBorder}`}>
                        Sign in
                      </button>
                    </Link>
                    <Link href="/auth/register">
                      <button className={`px-4 py-2 text-sm font-medium rounded-full transition-all ${signUpBtn}`}>
                        Sign up
                      </button>
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Mobile toggle */}
          <button
            type="button"
            onClick={() => setIsMenuOpen(v => !v)}
            className={`md:hidden p-2 rounded-full transition-colors z-[90] ${hoverBg}`}
          >
            {isMenuOpen
              ? <X    className={`h-6 w-6 ${textBase}`} />
              : <Menu className={`h-6 w-6 ${textBase}`} />
            }
          </button>
        </div>
      </div>

      {mobileMenuOverlay}
    </header>
  )
}