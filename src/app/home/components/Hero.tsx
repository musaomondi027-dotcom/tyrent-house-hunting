'use client'

import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import Link from "next/link"
import { useRouter } from 'next/navigation'
import { PageRoutes } from "@/constants/page-routes"
import { Search, MapPin, AlertCircle } from 'lucide-react'

const slides = [
  { image: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=1920&q=80', location: 'Westlands, Nairobi' },
  { image: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=1920&q=80', location: 'Kilimani, Nairobi' },
  { image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=1920&q=80', location: 'Karen, Nairobi' },
  { image: 'https://images.unsplash.com/photo-1493809842364-78817add7ffb?w=1920&q=80', location: 'Nairobi CBD' },
]

export default function Hero() {
  const [currentSlide, setCurrentSlide] = useState(0)
  const [user, setUser] = useState<any>(null)
  const [showTenantWarning, setShowTenantWarning] = useState(false)
  const router = useRouter()

  // Preload all images so transitions never flash a blank/white background
  useEffect(() => {
    slides.forEach(slide => {
      const img = new window.Image()
      img.src = slide.image
    })
  }, [])

  useEffect(() => {
    const storedUser = localStorage.getItem('current_user')
    if (storedUser) {
      try { setUser(JSON.parse(storedUser)) } catch {}
    }
  }, [])

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % slides.length)
    }, 6000)
    return () => clearInterval(interval)
  }, [])

  const handleListPropertyClick = () => {
    if (!user) { router.push('/auth/login'); return }
    if (!['LANDLORD', 'ADMIN', 'SUPER_ADMIN'].includes(user?.role)) {
      toast.error('Landlord Account Required', { description: 'You must have a landlord account to list properties.', duration: 4000 })
      setShowTenantWarning(true)
      return
    }
    router.push(PageRoutes.LANDLORD_CREATE_PROPERTY)
  }

  return (
    <section className="relative h-screen min-h-[600px] max-h-[900px] overflow-hidden">

      {/*
        All slide backgrounds stacked — only active one is opaque.
        A permanent #111 base + overlay prevents any white flash between transitions.
      */}
      <div className="absolute inset-0" style={{ backgroundColor: '#111' }}>
        {slides.map((slide, i) => (
          <div
            key={i}
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url('${slide.image}')`,
              opacity: i === currentSlide ? 1 : 0,
              transition: 'opacity 1.2s ease-in-out',
            }}
          />
        ))}
        {/* Permanent dark overlay — keeps text readable and fills any pixel gap */}
        <div className="absolute inset-0 bg-black/45" />
      </div>

      {/* Content — pt-20 clears the fixed header */}
      <div className="relative h-full flex flex-col items-center justify-center px-4 text-center pt-20">

        {/* Animated location label */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.4 }}
            className="flex items-center gap-1.5 text-white/70 text-sm mb-5"
          >
            <MapPin className="h-3.5 w-3.5" />
            <span className="font-medium tracking-wide">{slides[currentSlide].location}</span>
          </motion.div>
        </AnimatePresence>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1 }}
          className="text-white text-4xl md:text-5xl lg:text-[3.5rem] font-bold leading-tight tracking-tight mb-3 max-w-3xl"
          style={{ fontFamily: 'var(--font-montserrat, sans-serif)' }}
        >
          Find your perfect home in Kenya
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}
          className="text-white/65 text-base md:text-lg mb-10 max-w-sm"
          style={{ fontFamily: 'var(--font-nunito, sans-serif)' }}
        >
          Verified rentals across Nairobi — no agent fees
        </motion.p>

        {/* Airbnb-style search bar */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="w-full max-w-2xl"
        >
          <div className="bg-white dark:bg-gray-900 rounded-full shadow-2xl flex items-center overflow-hidden">
            {/* Location */}
            <div className="flex-1 px-6 py-3.5 border-r border-gray-200 dark:border-gray-700">
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-0.5 uppercase tracking-wide">
                Where
              </label>
              <input
                type="text"
                placeholder="Westlands, Kilimani…"
                className="w-full text-sm text-gray-700 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500 bg-transparent border-none outline-none"
              />
            </div>

            {/* Type */}
            <div className="flex-1 px-6 py-3.5 border-r border-gray-200 dark:border-gray-700 hidden sm:block">
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-0.5 uppercase tracking-wide">
                Type
              </label>
              <select className="w-full text-sm text-gray-600 dark:text-gray-400 bg-transparent border-none outline-none cursor-pointer">
                <option value="">Any type</option>
                <option value="bedsitter">Bedsitter</option>
                <option value="1bed">1 Bedroom</option>
                <option value="2bed">2 Bedrooms</option>
                <option value="3bed">3+ Bedrooms</option>
              </select>
            </div>

            {/* Budget */}
            <div className="flex-1 px-6 py-3.5 hidden md:block">
              <label className="block text-[11px] font-semibold text-gray-700 dark:text-gray-300 mb-0.5 uppercase tracking-wide">
                Budget
              </label>
              <select className="w-full text-sm text-gray-600 dark:text-gray-400 bg-transparent border-none outline-none cursor-pointer">
                <option value="">Any price</option>
                <option value="20">Under KES 20K</option>
                <option value="50">KES 20K – 50K</option>
                <option value="100">KES 50K – 100K</option>
                <option value="100+">KES 100K+</option>
              </select>
            </div>

            {/* Search button */}
            <div className="pr-2 pl-2">
              <Button
                size="lg"
                className="bg-primary hover:bg-primary/90 text-white rounded-full w-12 h-12 p-0 flex items-center justify-center shadow-lg"
                asChild
              >
                <Link href={PageRoutes.PROPERTIES}>
                  <Search className="h-5 w-5" />
                </Link>
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Landlord CTA */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7, delay: 0.5 }}
          className="mt-5"
        >
          <button
            onClick={handleListPropertyClick}
            className="text-white/65 hover:text-white text-sm underline underline-offset-2 transition-colors"
          >
            Are you a landlord? List your property →
          </button>
        </motion.div>
      </div>

      {/* Slide dots */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrentSlide(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === currentSlide ? 'w-6 bg-white' : 'w-1.5 bg-white/35 hover:bg-white/60'
            }`}
          />
        ))}
      </div>

      {/* Tenant Warning Modal */}
      <AnimatePresence>
        {showTenantWarning && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowTenantWarning(false)}
              className="fixed inset-0 bg-black/50 z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 max-w-sm w-full mx-4"
            >
              <div className="bg-card border border-border rounded-2xl shadow-2xl p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 bg-amber-500/20 rounded-lg">
                    <AlertCircle className="h-6 w-6 text-amber-500" />
                  </div>
                  <h3 className="text-lg font-bold text-foreground">Only for Landlords</h3>
                </div>
                <p className="text-muted-foreground mb-6">
                  Property listing is only available for landlords and administrators. As a tenant, you can browse and book properties.
                </p>
                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setShowTenantWarning(false)} className="flex-1">
                    Continue Browsing
                  </Button>
                  <Button
                    className="flex-1 bg-primary hover:bg-primary/90"
                    onClick={() => { setShowTenantWarning(false); router.push('/auth/login') }}
                  >
                    Sign In as Landlord
                  </Button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </section>
  )
}