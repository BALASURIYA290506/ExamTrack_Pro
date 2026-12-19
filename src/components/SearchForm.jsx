import { useState, useRef, useMemo, memo } from 'react'

function SearchForm({ onSearch, isSearching = false, darkMode, toggleDarkMode }) {
  const inputRef = useRef(null)

  // Load saved rememberMe state
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return localStorage.getItem('rememberMe') === 'true'
    } catch {
      return false
    }
  })

  // Load saved register number directly during initial render
  const initialRegisterNumber = useMemo(() => {
    try {
      const isRemembered = localStorage.getItem('rememberMe') === 'true'
      return isRemembered ? (localStorage.getItem('rememberedRegisterNumber') || '') : ''
    } catch {
      return ''
    }
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    if (isSearching) return
    const regValue = inputRef.current ? inputRef.current.value.trim() : ''

    if (!regValue) {
      alert('Please enter your register number.')
      return
    }

    // Save or remove register number based on remember me checkbox
    try {
      if (rememberMe) {
        localStorage.setItem('rememberedRegisterNumber', regValue)
        localStorage.setItem('rememberMe', 'true')
      } else {
        localStorage.removeItem('rememberedRegisterNumber')
        localStorage.removeItem('rememberMe')
      }
    } catch {
      // ignore localStorage errors in private mode
    }

    onSearch(regValue)
  }

  return (
    <div className="flex items-start justify-center min-h-screen pt-8 pb-2 px-2 bg-white dark:bg-black transition-colors duration-300">
      {/* Dark Mode Toggle - Top Right */}
      <button
        onClick={toggleDarkMode}
        className="fixed top-4 right-4 sm:top-6 sm:right-6 p-2.5 sm:p-3 rounded-full bg-gray-200 dark:bg-zinc-800 
                   hover:bg-gray-300 dark:hover:bg-zinc-700 transition-all duration-300 shadow-lg z-50"
        aria-label="Toggle dark mode"
      >
        {darkMode ? (
          // Sun icon for light mode
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
          </svg>
        ) : (
          // Moon icon for dark mode
          <svg className="w-5 h-5 sm:w-6 sm:h-6 text-gray-700" fill="currentColor" viewBox="0 0 20 20">
            <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
          </svg>
        )}
      </button>

      <div className="w-full max-w-lg flex flex-col items-center">
        {/* New Notification Pill - Outside Card */}
        <div className="mb-6 animate-fade-in-up">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-300 border border-blue-100 dark:border-blue-800 shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
            </span>
            Odd Sem Term 2 timetable has been updated!
          </span>
        </div>

        <div className="w-full bg-white dark:bg-black rounded-2xl shadow-lg border border-gray-200 dark:border-zinc-700 p-5 sm:p-8 transition-colors duration-300">
          <div className="text-center mb-4 sm:mb-6">
            <div className="inline-flex items-center justify-center mb-3 sm:mb-4">
              <img src="/logo.svg" alt="ExamTrack Pro Logo" width="108" height="108" decoding="async" className="w-24 h-24 sm:w-[108px] sm:h-[108px]" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-black dark:text-white mb-2">
              ExamTrack Pro
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">Smart Exam Scheduler</p>
            <p className="text-gray-400 dark:text-gray-500 text-xs mt-1.5">Enter your register number to view your schedule</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
            <div>
              <label htmlFor="registerNumber" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                Register Number
              </label>
              <input
                id="registerNumber"
                type="text"
                ref={inputRef}
                defaultValue={initialRegisterNumber}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                inputMode="text"
                className="w-full px-4 py-2.5 sm:py-3 bg-white dark:bg-zinc-900 border-2 border-gray-300 dark:border-zinc-700 rounded-xl 
                         text-black dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 
                         focus:ring-black dark:focus:ring-white focus:border-black dark:focus:border-white transition-colors duration-200 text-sm sm:text-base"
                placeholder="e.g., 21222XXXXXXX"
                required
                autoFocus
              />
            </div>

            {/* Remember Me Checkbox */}
            <div className="flex items-center">
              <input
                id="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 text-black dark:text-white bg-white dark:bg-zinc-900 border-2 border-gray-300 dark:border-zinc-700 
                         rounded focus:ring-2 focus:ring-black dark:focus:ring-white cursor-pointer"
              />
              <label htmlFor="rememberMe" className="ml-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer select-none">
                Remember my register number
              </label>
            </div>

            <button
              type="submit"
              disabled={isSearching}
              className="w-full bg-black dark:bg-white hover:bg-gray-800 dark:hover:bg-gray-200 
                       text-white dark:text-black font-bold py-2.5 sm:py-3 px-6 rounded-xl transition-all duration-200 
                       shadow-lg hover:shadow-xl 
                       hover:-translate-y-1 active:translate-y-0 text-sm sm:text-base disabled:opacity-70 disabled:cursor-wait disabled:hover:translate-y-0"
            >
              {isSearching ? 'Loading Schedule...' : 'View Schedule'}
            </button>
          </form>
        </div>

        {/* Developer Credits */}
        <div className="mt-6 w-full bg-white dark:bg-black rounded-xl shadow-md border border-gray-200 dark:border-zinc-700 p-4 transition-colors duration-300">
          <p className="text-xs text-gray-500 dark:text-gray-400 text-center mb-3 font-medium">Developed by</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            {/* Developer 1 */}
            <a
              href="https://www.linkedin.com/in/m-balasuriya/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-gray-50 dark:bg-zinc-900 hover:bg-gray-100 dark:hover:bg-zinc-800 
                       rounded-lg transition-all duration-200 border border-gray-200 dark:border-zinc-700 w-full sm:w-auto justify-center"
            >
              <div className="flex items-center gap-2 flex-1">
                <img
                  src="/developer1.webp"
                  alt="Balasuriya M"
                  width="32"
                  height="32"
                  decoding="async"
                  className="w-8 h-8 rounded-full object-cover border border-gray-200 dark:border-zinc-700"
                />
                <div className="text-left">
                  <p className="text-sm font-semibold text-black dark:text-white">Balasuriya M</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Full Stack Developer</p>
                </div>
              </div>
              <svg className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
              </svg>
            </a>

            {/* Developer 2 */}
            <a
              href="https://www.linkedin.com/in/bala-saravanan-k-421a13325/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-gray-50 dark:bg-zinc-900 hover:bg-gray-100 dark:hover:bg-zinc-800 
                       rounded-lg transition-all duration-200 border border-gray-200 dark:border-zinc-700 w-full sm:w-auto justify-center"
            >
              <div className="flex items-center gap-2 flex-1">
                <img
                  src="/developer2.webp"
                  alt="Bala Saravanan K"
                  width="32"
                  height="32"
                  decoding="async"
                  className="w-8 h-8 rounded-full object-cover border border-gray-200 dark:border-zinc-700"
                />
                <div className="text-left">
                  <p className="text-sm font-semibold text-black dark:text-white">Bala Saravanan K</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Web Designer</p>
                </div>
              </div>
              <svg className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

export default memo(SearchForm)

