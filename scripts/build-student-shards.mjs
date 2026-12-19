import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const projectRoot = path.resolve(__dirname, '..')

const PRACTICAL_PATH = path.join(projectRoot, 'src', 'data', 'students_practical.json')
const THEORY_PATH = path.join(projectRoot, 'src', 'data', 'students_theory.json')
const SHARDS_DIR = path.join(projectRoot, 'public', 'data', 'shards')
const SHARD_COUNT = 64

/**
 * Deterministic FNV-1a 32-bit hash mapped to 64 shards ("00" .. "63").
 * Must stay identical to src/utils/studentDataService.js.
 */
export function getShardId(normalizedReg) {
  let hash = 0x811c9dc5
  for (let i = 0; i < normalizedReg.length; i++) {
    hash ^= normalizedReg.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return String((hash >>> 0) & (SHARD_COUNT - 1)).padStart(2, '0')
}

function addRecord(shards, key, student) {
  if (!key) return
  const shardId = getShardId(key)
  let shard = shards[Number(shardId)]
  if (!shard) {
    shard = { subjects: [], subjectMap: new Map(), students: {} }
    shards[Number(shardId)] = shard
  }

  const subjectName = student['Subject Name'] || student.subjectName || ''
  let subjectIdx = shard.subjectMap.get(subjectName)
  if (subjectIdx === undefined) {
    subjectIdx = shard.subjects.length
    shard.subjects.push(subjectName)
    shard.subjectMap.set(subjectName, subjectIdx)
  }

  const studentName = student['Student Name'] || student.studentName || ''
  const rawReg = String(student['Register Number'] ?? student.registerNumber ?? '').trim()
  const date = student['Date'] || student.date || ''
  const slot = student['Slot'] || student.session || ''
  const category = student['Category'] || student.category || ''
  const subjectCode = student['Subject Code'] || student.subjectCode || ''
  const roomHall =
    student['Room / Hall'] ??
    student['Updated Location'] ??
    student['Location'] ??
    student['Venue'] ??
    student.roomHall ??
    ''

  let entry = shard.students[key]
  if (!entry) {
    entry = {
      n: studentName,
      r: rawReg,
      e: []
    }
    shard.students[key] = entry
  }

  const examTuple = [date, slot, category, subjectCode, subjectIdx, roomHall]
  if (studentName !== entry.n) {
    examTuple.push(studentName)
  }
  entry.e.push(examTuple)
}

export function buildShards() {
  const practicalData = JSON.parse(fs.readFileSync(PRACTICAL_PATH, 'utf8'))
  const theoryData = JSON.parse(fs.readFileSync(THEORY_PATH, 'utf8'))

  const shards = new Array(SHARD_COUNT).fill(null)

  const processDataset = (records) => {
    for (let i = 0; i < records.length; i++) {
      const student = records[i]
      const reg = student['Register Number'] ?? student.registerNumber
      let regStr = ''
      if (reg !== undefined && reg !== null) {
        regStr = String(reg).trim().toLowerCase()
        if (regStr) {
          addRecord(shards, regStr, student)
        }
      }

      const ref = student['Reference Number'] ?? student.referenceNumber
      if (ref !== undefined && ref !== null) {
        const refStr = String(ref).trim().toLowerCase()
        if (refStr && refStr !== regStr) {
          addRecord(shards, refStr, student)
        }
      }
    }
  }

  processDataset(practicalData)
  processDataset(theoryData)

  fs.mkdirSync(SHARDS_DIR, { recursive: true })
  for (const existing of fs.readdirSync(SHARDS_DIR)) {
    if (existing.endsWith('.json')) {
      fs.unlinkSync(path.join(SHARDS_DIR, existing))
    }
  }

  let totalBytes = 0
  let minBytes = Infinity
  let maxBytes = 0
  let totalStudents = 0

  for (let i = 0; i < SHARD_COUNT; i++) {
    const shardId = String(i).padStart(2, '0')
    const shard = shards[i] || { subjects: [], students: {} }
    const payload = JSON.stringify({
      subjects: shard.subjects,
      students: shard.students
    })
    const outPath = path.join(SHARDS_DIR, `${shardId}.json`)
    fs.writeFileSync(outPath, payload, 'utf8')

    const bytes = Buffer.byteLength(payload, 'utf8')
    totalBytes += bytes
    if (bytes < minBytes) minBytes = bytes
    if (bytes > maxBytes) maxBytes = bytes
    totalStudents += Object.keys(shard.students).length
  }

  return {
    shardCount: SHARD_COUNT,
    totalStudents,
    totalRecords: practicalData.length + theoryData.length,
    totalBytes,
    avgBytes: Math.round(totalBytes / SHARD_COUNT),
    minBytes,
    maxBytes
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const t0 = performance.now()
  const stats = buildShards()
  const elapsed = (performance.now() - t0).toFixed(2)
  console.log(
    `Built ${stats.shardCount} shards (${stats.totalStudents} students, ${stats.totalRecords} records) in ${elapsed}ms: ` +
      `total=${(stats.totalBytes / 1024).toFixed(1)} KB, avg=${(stats.avgBytes / 1024).toFixed(1)} KB, ` +
      `min=${(stats.minBytes / 1024).toFixed(1)} KB, max=${(stats.maxBytes / 1024).toFixed(1)} KB`
  )
}
