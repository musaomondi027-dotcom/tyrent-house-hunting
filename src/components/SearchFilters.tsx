'use client'

import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Search,
  SlidersHorizontal,
  Wifi,
  Car,
  Dumbbell,
  Shield,
  Home,
  X,
  ChevronDown
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const amenities = [
  { icon: Wifi, label: 'WiFi' },
  { icon: Car, label: 'Parking' },
  { icon: Dumbbell, label: 'Gym' },
  { icon: Shield, label: 'Security' },
  { icon: Home, label: 'Furnished' },
]

const bedroomOptions = ['Any', 'Studio', '1', '2', '3', '4+']
const distanceOptions = ['1 km', '2 km', '5 km', '10 km+']

export default function SearchFilters() {
  const [showFilters, setShowFilters] = useState(false)
  const [location, setLocation] = useState('')
  const [propertyType, setPropertyType] = useState('')
  const [budget, setBudget] = useState('')
  const [selectedBedrooms, setSelectedBedrooms] = useState('Any')
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([])
  const [selectedDistance, setSelectedDistance] = useState('')
  const [priceRange, setPriceRange] = useState(100000)

  const toggleAmenity = (label: string) => {
    setSelectedAmenities(prev =>
      prev.includes(label) ? prev.filter(a => a !== label) : [...prev, label]
    )
  }

  const activeFilterCount = [
    selectedBedrooms !== 'Any',
    selectedAmenities.length > 0,
    selectedDistance !== '',
    priceRange !== 100000,
  ].filter(Boolean).length

  const clearAll = () => {
    setSelectedBedrooms('Any')
    setSelectedAmenities([])
    setSelectedDistance('')
    setPriceRange(100000)
  }

  return (
    <div className="bg-white dark:bg-gray-950 border-b border-gray-200 dark:border-gray-800 sticky top-0 z-30">
      {/* Main search row */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 py-4">

          {/* Search input */}
          <div className="relative p-2 flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              value={location}
              onChange={e => setLocation(e.target.value)}
              placeholder="Search by location…"
              className="w-full pl-9 pr-4 py-2.5 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
            />
          </div>

          {/* Divider */}
          <div className="hidden md:block h-8 w-px bg-gray-200 dark:bg-gray-700" />

          {/* Type pill */}
          <div className="hidden md:block relative">
            <select
              value={propertyType}
              onChange={e => setPropertyType(e.target.value)}
              className="appearance-none pl-4 pr-8 py-2.5 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary cursor-pointer transition"
            >
              <option value="">Any type</option>
              <option value="bedsitter">Bedsitter</option>
              <option value="1bed">1 Bedroom</option>
              <option value="2bed">2 Bedrooms</option>
              <option value="3bed">3+ Bedrooms</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 pointer-events-none" />
          </div>

          {/* Budget pill */}
          <div className="hidden md:block relative">
            <select
              value={budget}
              onChange={e => setBudget(e.target.value)}
              className="appearance-none pl-4 pr-8 py-2.5 rounded-full border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-700 dark:text-gray-300 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary cursor-pointer transition"
            >
              <option value="">Any budget</option>
              <option value="20">Under KES 20K</option>
              <option value="50">KES 20K – 50K</option>
              <option value="100">KES 50K – 100K</option>
              <option value="100+">KES 100K+</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400 pointer-events-none" />
          </div>

          {/* Filters button */}
          <motion.button
            onClick={() => setShowFilters(v => !v)}
            whileTap={{ scale: 0.97 }}
            className={`flex items-center gap-2 pl-4 pr-4 py-2.5 rounded-full border text-sm font-medium transition ml-auto shrink-0 ${
              showFilters || activeFilterCount > 0
                ? 'border-gray-900 dark:border-white bg-gray-900 dark:bg-white text-white dark:text-gray-900'
                : 'border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 hover:border-gray-400'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className={`text-xs w-5 h-5 rounded-full flex items-center justify-center font-semibold ${
                showFilters || activeFilterCount > 0
                  ? 'bg-white dark:bg-gray-900 text-gray-900 dark:text-white'
                  : 'bg-gray-900 text-white'
              }`}>
                {activeFilterCount}
              </span>
            )}
          </motion.button>
        </div>
      </div>

      {/* Filter panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden border-t border-gray-100 dark:border-gray-800"
          >
            <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">

                {/* Bedrooms */}
                <div>
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
                    Bedrooms
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {bedroomOptions.map(bed => (
                      <button
                        key={bed}
                        onClick={() => setSelectedBedrooms(bed)}
                        className={`px-3.5 py-1.5 rounded-full text-sm border transition ${
                          selectedBedrooms === bed
                            ? 'border-gray-900 dark:border-white bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium'
                            : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400'
                        }`}
                      >
                        {bed}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Price range */}
                <div>
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
                    Max price
                  </p>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500 dark:text-gray-400">KES 10K</span>
                      <span className="font-semibold text-gray-900 dark:text-gray-100">
                        KES {priceRange.toLocaleString()}
                      </span>
                      <span className="text-gray-500 dark:text-gray-400">200K</span>
                    </div>
                    <input
                      type="range"
                      min="10000"
                      max="200000"
                      step="5000"
                      value={priceRange}
                      onChange={e => setPriceRange(Number(e.target.value))}
                      className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full appearance-none cursor-pointer accent-gray-900 dark:accent-white"
                    />
                  </div>
                </div>

                {/* Amenities */}
                <div>
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
                    Amenities
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {amenities.map(({ icon: Icon, label }) => (
                      <button
                        key={label}
                        onClick={() => toggleAmenity(label)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm border transition ${
                          selectedAmenities.includes(label)
                            ? 'border-gray-900 dark:border-white bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium'
                            : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400'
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
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
                    Distance from CBD
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {distanceOptions.map(d => (
                      <button
                        key={d}
                        onClick={() => setSelectedDistance(selectedDistance === d ? '' : d)}
                        className={`px-3.5 py-1.5 rounded-full text-sm border transition ${
                          selectedDistance === d
                            ? 'border-gray-900 dark:border-white bg-gray-900 dark:bg-white text-white dark:text-gray-900 font-medium'
                            : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer actions */}
              <div className="flex items-center justify-between mt-6 pt-5 border-t border-gray-100 dark:border-gray-800">
                <button
                  onClick={clearAll}
                  className="text-sm font-medium text-gray-700 dark:text-gray-300 underline underline-offset-2 hover:text-gray-900 dark:hover:text-white transition"
                >
                  Clear all
                </button>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    size="sm"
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
                    Show results
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}