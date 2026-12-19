import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { findStudentRecords, getShardId } from '../src/utils/studentDataService.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '..')

// Polyfill browser fetch for public/data/shards/*.json in Node
globalThis.fetch = async (url) => {
  const relPath = String(url).replace(/^\/+/, '')
  const fullPath = path.join(projectRoot, 'public', relPath)
  if (!fs.existsSync(fullPath)) {
    return { ok: false, status: 404 }
  }
  const text = fs.readFileSync(fullPath, 'utf8')
  return {
    ok: true,
    status: 200,
    json: async () => JSON.parse(text)
  }
}

const convertDate = (dateStr) => {
  if (!dateStr) return null
  const parts = String(dateStr).trim().split('.')
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
  }
  return dateStr
}

const normalizeSession = (slot) => {
  if (!slot) return ''
  const upper = String(slot).toUpperCase().replace(/\./g, '').trim()
  if (upper === 'FN' || upper === 'F N' || upper === 'FORENOON') return 'FN'
  if (upper === 'AN' || upper === 'A N' || upper === 'AFTERNOON') return 'AN'
  return upper
}

const simulateSearch = async (regNo) => {
  const filtered = await findStudentRecords(regNo)
  const mapped = filtered.map((student) => ({
    studentName: student['Student Name'] || '',
    registerNumber: String(student['Register Number'] || '').trim(),
    date: convertDate(student['Date'] || ''),
    session: normalizeSession(student['Slot'] || ''),
    category: student['Category'] || '',
    subjectCode: student['Subject Code'] || '',
    subjectName: student['Subject Name'] || '',
    roomHall: student['Room / Hall'] || ''
  }))

  return mapped.sort((a, b) => {
    const dateA = a.date ? new Date(a.date).getTime() : 0
    const dateB = b.date ? new Date(b.date).getTime() : 0
    if (dateA !== dateB) return dateA - dateB
    if (a.session === 'FN' && b.session === 'AN') return -1
    if (a.session === 'AN' && b.session === 'FN') return 1
    return 0
  })
}

async function test() {
  const practical = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'src', 'data', 'students_practical.json'), 'utf8')
  )
  const theory = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'src', 'data', 'students_theory.json'), 'utf8')
  )

  // Build ground-truth map from raw datasets
  const expected = new Map()
  for (const row of [...practical, ...theory]) {
    const key = String(row['Register Number']).trim().toLowerCase()
    if (!expected.has(key)) expected.set(key, [])
    expected.get(key).push(row)
  }

  console.log(`Verifying all ${expected.size} unique students (${practical.length + theory.length} records)...`)
  const tAll0 = performance.now()
  let verifiedStudents = 0
  let verifiedRecords = 0

  for (const [reg, origRecords] of expected.entries()) {
    const actualRecords = await findStudentRecords(reg)
    if (actualRecords.length !== origRecords.length) {
      throw new Error(`Count mismatch for ${reg}: expected ${origRecords.length}, got ${actualRecords.length}`)
    }
    for (let i = 0; i < origRecords.length; i++) {
      const o = origRecords[i]
      const a = actualRecords[i]
      for (const field of [
        'Student Name',
        'Register Number',
        'Date',
        'Slot',
        'Category',
        'Subject Code',
        'Subject Name',
        'Room / Hall'
      ]) {
        if ((o[field] || '') !== (a[field] || '')) {
          throw new Error(`Field mismatch for ${reg} [${i}].${field}: "${o[field]}" vs "${a[field]}"`)
        }
      }
      verifiedRecords++
    }
    verifiedStudents++
  }
  const tAll1 = performance.now()
  console.log(`Verified ${verifiedStudents} students / ${verifiedRecords} records in ${(tAll1 - tAll0).toFixed(2)}ms with 0 mismatches.`)

  // Pick representative students dynamically from ground truth
  const pSet = new Set(practical.map((r) => String(r['Register Number']).trim().toLowerCase()))
  const tSet = new Set(theory.map((r) => String(r['Register Number']).trim().toLowerCase()))
  const theoryOnlyReg = [...tSet].find((r) => !pSet.has(r))
  const practicalOnlyReg = [...pSet].find((r) => !tSet.has(r))
  const bothReg = [...tSet].find((r) => pSet.has(r))

  const theoryOnly = await simulateSearch(theoryOnlyReg)
  const practicalOnly = await simulateSearch(practicalOnlyReg)
  const both = await simulateSearch(`  ${bothReg.toUpperCase()}  `)
  const missing = await simulateSearch('999999999999')

  if (!theoryOnly.length || !theoryOnly.every((e) => e.category === 'Theory')) {
    throw new Error(`Theory-only check failed for ${theoryOnlyReg}`)
  }
  if (!practicalOnly.length || !practicalOnly.every((e) => e.category === 'Practical')) {
    throw new Error(`Practical-only check failed for ${practicalOnlyReg}`)
  }
  if (!both.some((e) => e.category === 'Theory') || !both.some((e) => e.category === 'Practical')) {
    throw new Error(`Both theory & practical check failed for ${bothReg}`)
  }
  if (missing.length !== 0) {
    throw new Error('Missing student check failed')
  }

  for (let i = 1; i < both.length; i++) {
    const prev = both[i - 1]
    const curr = both[i]
    const prevTime = new Date(prev.date).getTime()
    const currTime = new Date(curr.date).getTime()
    if (prevTime > currTime) throw new Error(`Sorting error: ${prev.date} before ${curr.date}`)
    if (prevTime === currTime && prev.session === 'AN' && curr.session === 'FN') {
      throw new Error(`Session sorting error: ${prev.session} before ${curr.session}`)
    }
  }

  // Warm cache timing
  const tWarm0 = performance.now()
  await findStudentRecords(bothReg)
  const tWarm1 = performance.now()

  console.log(`Sample theory-only (${theoryOnlyReg}, shard ${getShardId(theoryOnlyReg)}): ${theoryOnly.length} exams`)
  console.log(`Sample practical-only (${practicalOnlyReg}, shard ${getShardId(practicalOnlyReg)}): ${practicalOnly.length} exams`)
  console.log(`Sample both (${bothReg}, shard ${getShardId(bothReg)}): ${both.length} exams`)
  console.log(`Warm cached lookup time: ${(tWarm1 - tWarm0).toFixed(4)}ms`)
  console.log('ALL SEARCH & SORTING CHECKS PASSED!')
}

test().catch((err) => {
  console.error(err)
  process.exit(1)
})
