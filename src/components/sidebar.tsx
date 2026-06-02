'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Building2, MapPin, LogOut, Menu, X,
  ChevronDown, User, Heart, Users, BarChart3, Lock, Shield,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AUTH_CHANGED_EVENT, getSession, signOut } from '@/lib/auth'
import { backendGetMyProfile } from '@/lib/api/users'

type NavChild = { label: string; href: string; locked?: boolean; lockedReason?: string }
type NavItem = { label: string; icon: React.ElementType; href: string; children: NavChild[] }

// ── Gold SVG logo (same as header) ────────────────────────────────────────────
function TyrentLogo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <svg width={compact ? 28 : 32} height={compact ? 28 : 32} viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="20" y="20" width="160" height="28" rx="6" fill="url(#sb-gold)" />
        <rect x="86" y="48" width="28" height="80" rx="4" fill="url(#sb-gold)" />
        <polyline points="30,110 100,70 170,110" stroke="url(#sb-gold)" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <rect x="82" y="120" width="16" height="16" rx="2" fill="url(#sb-gold)" />
        <rect x="102" y="120" width="16" height="16" rx="2" fill="url(#sb-gold)" />
        <rect x="82" y="140" width="16" height="16" rx="2" fill="url(#sb-gold)" />
        <rect x="102" y="140" width="16" height="16" rx="2" fill="url(#sb-gold)" />
        <rect x="88" y="158" width="24" height="26" rx="3" fill="url(#sb-gold)" />
        <defs>
          <linearGradient id="sb-gold" x1="0" y1="0" x2="200" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f5d485" />
            <stop offset="50%" stopColor="#c9962a" />
            <stop offset="100%" stopColor="#f5d485" />
          </linearGradient>
        </defs>
      </svg>
      {!compact && (
        <span className="text-lg font-bold tracking-[0.18em] uppercase" style={{ color: "#c9962a" }}>
          TYRENT
        </span>
      )}
    </div>
  )
}

// ── Navigation builder ────────────────────────────────────────────────────────
function getNavigationItems(role: string, isVerified: boolean): NavItem[] {
  switch (role) {
    case 'landlord':
      return [
        { label: 'Dashboard', icon: LayoutDashboard, href: '/landlord/dashboard', children: [] },
        {
          label: 'Hosting',
          icon: Building2,
          href: '/landlord/properties',
          children: [
            { label: 'My Listings', href: '/landlord/dashboard' },
            {
              label: 'Create Listing',
              href: isVerified ? '/landlord/properties/new' : '#',
              locked: !isVerified,
              lockedReason: 'Requires admin approval',
            },
            { label: 'Manage Listings', href: '/landlord/properties' },
          ],
        },
        {
          label: 'Reservations',
          icon: MapPin,
          href: '/landlord/dashboard?tab=bookings',
          children: [
            { label: 'Current Hosting', href: '/landlord/dashboard?tab=bookings' },
            { label: 'Upcoming', href: '/landlord/dashboard?tab=bookings' },
            { label: 'Previous', href: '/landlord/dashboard?tab=bookings' },
          ],
        },
        {
          label: 'Account',
          icon: User,
          href: '/profile',
          children: [
            { label: 'Profile', href: '/profile' },
            { label: 'Settings', href: '/profile' },
          ],
        },
        { label: 'Referrals', icon: Users, href: '/landlord/referrals', children: [] },
        { label: 'Support', icon: Heart, href: '/support', children: [] },
      ]

    case 'super_admin':
    case 'admin':
      return [
        { label: 'Dashboard', icon: LayoutDashboard, href: '/admin/dashboard', children: [] },
        {
          label: 'Users', icon: Users, href: '/admin/users',
          children: [
            { label: 'All Users', href: '/admin/users' },
            { label: 'Landlords', href: '/admin/users/landlords' },
            { label: 'Tenants', href: '/admin/users/tenants' },
          ],
        },
        { label: 'Properties', icon: Building2, href: '/admin/properties', children: [] },
        { label: 'Analytics', icon: BarChart3, href: '/admin/analytics', children: [] },
        { label: 'Profile', icon: User, href: '/profile', children: [] },
      ]

    default: // tenant
      return [
        { label: 'Dashboard', icon: LayoutDashboard, href: '/tenant/dashboard', children: [] },
        {
          label: 'Rooms',
          icon: Building2,
          href: '/properties',
          children: [
            { label: 'All Rooms', href: '/properties' },
            { label: 'Single Rooms', href: '/properties?type=single' },
            { label: 'Bedsitter', href: '/properties?type=bedsitter' },
            { label: 'One Bed', href: '/properties?type=1bedroom' },
            { label: 'Two Bed', href: '/properties?type=2bedroom' },
          ],
        },
        { label: 'My Bookings', icon: MapPin, href: '/tenant/dashboard', children: [] },
        { label: 'Favorites', icon: Heart, href: '/tenant/favorites', children: [] },
        {
          label: 'Account',
          icon: User,
          href: '/profile',
          children: [
            { label: 'Profile', href: '/profile' },
            { label: 'Settings', href: '/profile' },
          ],
        },
        { label: 'Support', icon: Heart, href: '/support', children: [] },
      ]
  }
}

function getRoleLabel(role: string) {
  if (role === 'landlord') return 'Landlord Portal'
  if (role === 'admin' || role === 'super_admin') return 'Admin Portal'
  return 'Tenant Portal'
}

function getRoleBadge(role: string) {
  if (role === 'super_admin') return { label: 'Super Admin', cls: 'bg-violet-500/15 text-violet-600 dark:text-violet-400' }
  if (role === 'admin') return { label: 'Admin', cls: 'bg-blue-500/15 text-blue-600 dark:text-blue-400' }
  if (role === 'landlord') return { label: 'Landlord', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' }
  return { label: 'Tenant', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' }
}

function getInitials(name: string) {
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
}

// ── Verification banner (landlord-only) ───────────────────────────────────────
function VerificationBanner({ state }: { state: 'pending' | 'rejected' | null }) {
  if (!state) return null
  const isPending = state === 'pending'
  return (
    <div className={`mx-3 mb-2 p-3 rounded-xl border text-xs font-nunito ${isPending ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-amber-800 dark:text-amber-300' : 'border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-800 text-red-700 dark:text-red-400'}`}>
      <div className="flex items-start gap-2">
        {isPending
          ? <Shield className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          : <Lock className="h-3.5 w-3.5 mt-0.5 shrink-0" />}
        <div>
          <p className="font-semibold mb-0.5">{isPending ? 'Pending Approval' : 'Verification Rejected'}</p>
          <p className="leading-relaxed opacity-90">
            {isPending
              ? 'Some features are locked until an admin approves your account.'
              : 'Update your documents in Profile and contact support.'}
          </p>
        </div>
      </div>
    </div>
  )
}

interface SidebarProps { onLogout?: () => void }

export function Sidebar({ onLogout }: SidebarProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [expandedMenu, setExpandedMenu] = useState<string | null>(null)

  const [sessionRole, setSessionRole] = useState<string>('tenant')
  const [sessionName, setSessionName] = useState<string>('User')
  const [sessionEmail, setSessionEmail] = useState<string>('user@example.com')
  const [isVerified, setIsVerified] = useState(false)
  const [verificationState, setVerificationState] = useState<'pending' | 'rejected' | null>(null)

  const pathname = usePathname()
  const router = useRouter()

  // ── Session sync ──────────────────────────────────────────────────────────
  useEffect(() => {
    const sync = () => {
      const session = getSession()
      setSessionRole(session?.user.role ?? 'tenant')
      setSessionName(session?.user.fullName ?? 'User')
      setSessionEmail(session?.user.email ?? 'user@example.com')
    }
    sync()
    window.addEventListener('storage', sync)
    window.addEventListener(AUTH_CHANGED_EVENT, sync)
    return () => { window.removeEventListener('storage', sync); window.removeEventListener(AUTH_CHANGED_EVENT, sync) }
  }, [])

  // ── Fetch verification status for landlords ───────────────────────────────
  useEffect(() => {
    if (sessionRole !== 'landlord') { setIsVerified(true); setVerificationState(null); return }
    backendGetMyProfile().then((me) => {
      const v = (me.verification_status ?? '').toString().toUpperCase()
      const s = (me.status ?? '').toString().toUpperCase()
      if (v === 'VERIFIED' && s !== 'SUSPENDED') {
        setIsVerified(true)
        setVerificationState(null)
      } else if (v === 'REJECTED') {
        setIsVerified(false)
        setVerificationState('rejected')
      } else {
        setIsVerified(false)
        setVerificationState('pending')
      }
    }).catch(() => { setIsVerified(false); setVerificationState('pending') })
  }, [sessionRole])

  // ── Responsive ────────────────────────────────────────────────────────────
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024)
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  useEffect(() => { if (!isMobile) setIsOpen(false) }, [isMobile])

  const navigationItems = getNavigationItems(sessionRole, isVerified)
  const isActive = (href: string) => href !== '#' && !!pathname?.startsWith(href)
  const roleBadge = getRoleBadge(sessionRole)
  const initials = getInitials(sessionName)

  const handleLogout = () => {
    signOut()
    setSessionRole('tenant'); setSessionName('User'); setSessionEmail('user@example.com')
    onLogout?.()
    router.push('/')
  }

  const toggleMenu = (label: string) => setExpandedMenu(expandedMenu === label ? null : label)

  // ── Sidebar content ───────────────────────────────────────────────────────
  const sidebarContent = (
    <div className="flex flex-col h-full">

      {/* Logo strip */}
      <div className="px-5 py-5 border-b border-border/60">
        <Link href="/" className="flex items-center gap-2.5 mb-3">
          <TyrentLogo />
        </Link>
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-[11px] font-semibold text-muted-foreground font-nunito tracking-wide uppercase">
            {getRoleLabel(sessionRole)}
          </span>
        </div>
      </div>

      {/* User card */}
      <div className="px-4 py-4 border-b border-border/60">
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-muted/50 hover:bg-muted/80 transition-colors">
          {/* Avatar */}
          <div className="relative shrink-0">
            <div className="h-10 w-10 rounded-xl tyrent-gradient flex items-center justify-center text-white font-bold text-sm font-montserrat shadow-sm">
              {initials || <User size={18} />}
            </div>
            {/* Online dot */}
            <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-background" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground font-montserrat truncate leading-tight">{sessionName}</p>
            <p className="text-[11px] text-muted-foreground font-nunito truncate mt-0.5">{sessionEmail}</p>
          </div>
        </div>
        {/* Role badge */}
        <div className="mt-2 px-1">
          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full font-nunito tracking-wide ${roleBadge.cls}`}>
            <Shield className="h-2.5 w-2.5" />
            {roleBadge.label}
          </span>
        </div>
      </div>

      {/* Verification banner — landlord only */}
      {sessionRole === 'landlord' && verificationState && (
        <div className="px-1 pt-3">
          <VerificationBanner state={verificationState} />
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
        {navigationItems.map((item, idx) => {
          const Icon = item.icon
          const hasChildren = item.children.length > 0
          const itemIsActive = isActive(item.href)
          const menuIsExpanded = expandedMenu === item.label

          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.04 }}
            >
              {hasChildren ? (
                <button
                  onClick={() => toggleMenu(item.label)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 font-nunito font-medium text-sm ${
                    itemIsActive
                      ? 'bg-primary/12 text-primary'
                      : 'text-foreground/80 hover:text-foreground hover:bg-muted/60'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${itemIsActive ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    <Icon size={16} />
                  </div>
                  <span className="flex-1 text-left">{item.label}</span>
                  <motion.div animate={{ rotate: menuIsExpanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                    <ChevronDown size={14} className="text-muted-foreground" />
                  </motion.div>
                </button>
              ) : (
                <Link
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all duration-200 font-nunito font-medium text-sm ${
                    itemIsActive
                      ? 'bg-primary/12 text-primary'
                      : 'text-foreground/80 hover:text-foreground hover:bg-muted/60'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${itemIsActive ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'}`}>
                    <Icon size={16} />
                  </div>
                  <span>{item.label}</span>
                  {/* Active indicator */}
                  {itemIsActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
                </Link>
              )}

              {/* Children */}
              <AnimatePresence>
                {hasChildren && menuIsExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="overflow-hidden"
                  >
                    <div className="ml-5 mt-0.5 pl-4 border-l border-border/60 space-y-0.5 py-1">
                      {item.children.map((child) => {
                        const childIsActive = isActive(child.href)
                        const isLocked = !!child.locked

                        if (isLocked) {
                          return (
                            <div
                              key={child.href}
                              title={child.lockedReason}
                              className="flex items-center gap-2 px-3 py-2 text-xs rounded-lg text-muted-foreground/50 cursor-not-allowed select-none"
                            >
                              <Lock size={11} className="shrink-0" />
                              <span className="line-through">{child.label}</span>
                              <span className="ml-auto text-[9px] font-semibold bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full font-nunito">
                                Locked
                              </span>
                            </div>
                          )
                        }

                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            onClick={() => setIsOpen(false)}
                            className={`flex items-center gap-2 px-3 py-2 text-xs rounded-lg transition-colors font-nunito ${
                              childIsActive
                                ? 'text-primary font-semibold bg-primary/8'
                                : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                            }`}
                          >
                            <span className={`w-1 h-1 rounded-full shrink-0 ${childIsActive ? 'bg-primary' : 'bg-muted-foreground/40'}`} />
                            {child.label}
                          </Link>
                        )
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )
        })}
      </nav>

      {/* Bottom section */}
      <div className="p-4 border-t border-border/60 space-y-2">
        {/* Quick link to main site */}
        <Link
          href="/"
          className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors font-nunito"
        >
          <div className="w-6 h-6 rounded-md bg-muted flex items-center justify-center">
            <svg width="12" height="12" viewBox="0 0 200 200" fill="none">
              <rect x="20" y="20" width="160" height="22" rx="5" fill="currentColor" opacity="0.6" />
              <rect x="86" y="42" width="28" height="64" rx="4" fill="currentColor" opacity="0.6" />
              <polyline points="30,105 100,68 170,105" stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.6" />
            </svg>
          </div>
          Back to main site
        </Link>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors font-nunito"
        >
          <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/30 flex items-center justify-center shrink-0">
            <LogOut size={15} className="text-red-500" />
          </div>
          Sign out
        </button>
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile toggle */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed top-4 left-4 z-50 lg:hidden bg-background border border-border text-foreground p-2 rounded-xl shadow-lg hover:bg-muted transition-colors"
        aria-label="Toggle menu"
      >
        {isOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {/* Mobile overlay */}
      {isMobile && (
        <>
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={() => setIsOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-sm z-30"
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {isOpen && (
              <motion.aside
                initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }}
                transition={{ type: 'spring', damping: 22, stiffness: 300 }}
                className="fixed left-0 top-0 z-40 h-screen w-72 bg-background border-r border-border flex flex-col shadow-2xl"
              >
                {sidebarContent}
              </motion.aside>
            )}
          </AnimatePresence>
        </>
      )}

      {/* Desktop static */}
      {!isMobile && (
        <aside className="hidden lg:flex flex-col h-screen w-72 sticky top-0 bg-background border-r border-border shadow-sm">
          {sidebarContent}
        </aside>
      )}
    </>
  )
}
