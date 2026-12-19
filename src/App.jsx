import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
import { Analytics } from '@vercel/analytics/react'
import SearchForm from './components/SearchForm'
import { findStudentRecords } from './utils/studentDataService'
import { rescheduledUpdates } from './data/rescheduled'

// Lazy-load non-critical routes/components to keep the landing page bundle tiny (<50 KB)
const Timetable = lazy(() => import('./components/Timetable'))
const CalendarView = lazy(() => import('./components/CalendarView'))
const Admin = lazy(() => import('./pages/Admin'))

// Helper for date conversion: DD.MM.YYYY to YYYY-MM-DD
const convertDate = (dateStr) => {
  if (!dateStr) return null
  const parts = String(dateStr).trim().split('.')
  if (parts.length === 3) {
    const day = parts[0].padStart(2, '0')
    const month = parts[1].padStart(2, '0')
    const year = parts[2]
    return `${year}-${month}-${day}`
  }
  return dateStr
}

// Helper for session normalization: "F.N." -> "FN", "A.N." -> "AN"
const normalizeSession = (slot) => {
  if (!slot) return ''
  const upper = String(slot).toUpperCase().replace(/\./g, '').trim()
  if (upper === 'FN' || upper === 'F N' || upper === 'FORENOON') return 'FN'
  if (upper === 'AN' || upper === 'A N' || upper === 'AFTERNOON') return 'AN'
  return upper
}

// Per-document cache for Firestore venue overrides so repeated searches avoid re-fetching
const venueOverrideCache = new Map()
const inFlightOverrideFetches = new Map()

async function fetchVenueOverridesForDocs(docIds) {
  const uniqueIds = [...new Set(docIds)].filter(Boolean)
  const missingIds = uniqueIds.filter((id) => !venueOverrideCache.has(id))

  if (missingIds.length > 0) {
    try {
      const timeoutMs = 4000
      const fetchPromise = (async () => {
        const [{ db }, { doc, getDoc }] = await Promise.all([
          import('./firebase'),
          import('firebase/firestore')
        ])
        if (!db) return

        await Promise.allSettled(
          missingIds.map(async (docId) => {
            if (inFlightOverrideFetches.has(docId)) {
              return inFlightOverrideFetches.get(docId)
            }
            const req = getDoc(doc(db, 'theoryVenueOverrides', docId))
              .then((snap) => {
                if (snap.exists()) {
                  const data = snap.data()
                  venueOverrideCache.set(docId, { hall: data.hall, seatNo: data.seatNo })
                } else {
                  venueOverrideCache.set(docId, null)
                }
              })
              .catch(() => {
                // Do not cache transient network failures so subsequent searches can retry
              })
              .finally(() => {
                inFlightOverrideFetches.delete(docId)
              })
            inFlightOverrideFetches.set(docId, req)
            return req
          })
        )
      })()

      await Promise.race([
        fetchPromise,
        new Promise((resolve) => setTimeout(resolve, timeoutMs))
      ])
    } catch (err) {
      console.error('Failed to fetch venue overrides from Firebase', err)
    }
  }

  const overrides = {}
  for (const id of uniqueIds) {
    const cached = venueOverrideCache.get(id)
    if (cached) {
      overrides[id] = cached
    }
  }
  return overrides
}

function App() {
  const [studentSchedule, setStudentSchedule] = useState(null)
  const [studentInfo, setStudentInfo] = useState(null)
  const [showCalendar, setShowCalendar] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const isSearchingRef = useRef(false)
  const [darkMode, setDarkMode] = useState(() => {
    // Check localStorage for saved preference, default to light mode (false)
    const savedMode = localStorage.getItem('darkMode')
    return savedMode === 'true' ? true : false
  })

  // Update document class and localStorage when dark mode changes
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    localStorage.setItem('darkMode', darkMode)
  }, [darkMode])

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev)
  }, [])

  const handleSearch = useCallback(async (registerNumber) => {
    if (isSearchingRef.current) return
    isSearchingRef.current = true
    setIsSearching(true)

    try {
      const filtered = await findStudentRecords(registerNumber)

      if (filtered.length === 0) {
        alert('Student not found! Please check your register number.')
        return
      }

      // Compute exact override doc IDs only for this student's exams
      const docIds = filtered.map((student) => {
        const studentRegNumber = String(student['Register Number'] || student.registerNumber || '').trim()
        const slot = student['Slot'] || student.session || ''
        const dateStr = student['Date'] || student.date || ''
        const sessionNormalized = normalizeSession(slot)
        return `${studentRegNumber}_${dateStr}_${sessionNormalized}`
      })

      const venueOverrides = await fetchVenueOverridesForDocs(docIds)

      // Map to standardized format and sort
      const mapped = filtered.map((student, idx) => {
        const studentRegNumber = String(student['Register Number'] || student.registerNumber || '').trim()
        const slot = student['Slot'] || student.session || ''
        const dateStr = student['Date'] || student.date || ''
        
        const sessionNormalized = normalizeSession(slot)
        const docId = docIds[idx]
        const overridenVenue = venueOverrides[docId]

        const formattedDate = convertDate(dateStr)
        let isRescheduled = false
        let finalDate = formattedDate

        if (rescheduledUpdates[formattedDate]) {
          finalDate = rescheduledUpdates[formattedDate]
          isRescheduled = true
        }
        
        let finalRoom = overridenVenue?.hall || student['Room / Hall'] || student['Updated Location'] || student['Location'] || student['Venue'] || student.roomHall || ''
        let finalSeatNo = overridenVenue?.seatNo || null

        return {
          studentName: student['Student Name'] || student.studentName || '',
          registerNumber: studentRegNumber,
          date: finalDate,
          originalDate: formattedDate,
          isRescheduled: isRescheduled,
          session: sessionNormalized,
          category: student['Category'] || student.category || '',
          subjectCode: student['Subject Code'] || student.subjectCode || '',
          subjectName: student['Subject Name'] || student.subjectName || '',
          roomHall: finalRoom,
          seatNo: finalSeatNo
        }
      })

      // Sort by date, then by session (FN before AN)
      const sorted = mapped.sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0
        const dateB = b.date ? new Date(b.date).getTime() : 0

        if (dateA !== dateB) {
          return dateA - dateB
        }

        // Same date: FN comes before AN
        if (a.session === 'FN' && b.session === 'AN') return -1
        if (a.session === 'AN' && b.session === 'FN') return 1
        return 0
      })

      setStudentSchedule(sorted)
      setStudentInfo({
        name: sorted[0].studentName,
        registerNumber: sorted[0].registerNumber
      })
    } catch (err) {
      console.error('Failed to search student schedule:', err)
      alert('Unable to load schedule right now. Please try again.')
    } finally {
      isSearchingRef.current = false
      setIsSearching(false)
    }
  }, [])

  const handleBack = useCallback(() => {
    setStudentSchedule(null)
    setStudentInfo(null)
    setShowCalendar(false)
  }, [])

  const handleCalendarView = useCallback(() => {
    setShowCalendar(true)
  }, [])

  const handleBackToTimetable = useCallback(() => {
    setShowCalendar(false)
  }, [])

  if (window.location.pathname === '/admin') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-white dark:bg-black" />}>
        <Admin />
      </Suspense>
    )
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black transition-colors duration-300">
      <div className="container mx-auto px-4 py-8">
        <Suspense fallback={<div className="min-h-screen bg-white dark:bg-black" />}>
          {!studentSchedule ? (
            <SearchForm onSearch={handleSearch} isSearching={isSearching} darkMode={darkMode} toggleDarkMode={toggleDarkMode} />
          ) : showCalendar ? (
            <CalendarView
              schedule={studentSchedule}
              studentInfo={studentInfo}
              onBack={handleBackToTimetable}
              darkMode={darkMode}
              toggleDarkMode={toggleDarkMode}
            />
          ) : (
            <Timetable
              schedule={studentSchedule}
              studentInfo={studentInfo}
              onBack={handleBack}
              onCalendarView={handleCalendarView}
              darkMode={darkMode}
              toggleDarkMode={toggleDarkMode}
            />
          )}
        </Suspense>
      </div>
      <Analytics />
    </div>
  )
}

export default App

