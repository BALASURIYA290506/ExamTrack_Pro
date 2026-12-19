const SHARD_COUNT = 64

// In-memory caches to prevent duplicate network fetches and repeated unpacking
const shardCache = new Map()
const inFlightShardFetches = new Map()
const studentCache = new Map()

/**
 * Deterministic FNV-1a 32-bit hash mapped to 64 shards ("00" .. "63").
 * Must stay identical to scripts/build-student-shards.mjs.
 */
export function getShardId(normalizedReg) {
  let hash = 0x811c9dc5
  for (let i = 0; i < normalizedReg.length; i++) {
    hash ^= normalizedReg.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return String((hash >>> 0) & (SHARD_COUNT - 1)).padStart(2, '0')
}

async function fetchShard(shardId) {
  if (shardCache.has(shardId)) {
    return shardCache.get(shardId)
  }

  if (inFlightShardFetches.has(shardId)) {
    return inFlightShardFetches.get(shardId)
  }

  const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || '/'
  const url = `${baseUrl}data/shards/${shardId}.json`

  const promise = fetch(url, { headers: { Accept: 'application/json' } })
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to load student shard ${shardId} (${res.status})`)
      }
      const shard = await res.json()
      shardCache.set(shardId, shard)
      return shard
    })
    .finally(() => {
      inFlightShardFetches.delete(shardId)
    })

  inFlightShardFetches.set(shardId, promise)
  return promise
}

function hydrateStudentRecords(shard, entry) {
  if (!entry || !Array.isArray(entry.e)) return []
  const subjects = shard.subjects || []
  const records = new Array(entry.e.length)

  for (let i = 0; i < entry.e.length; i++) {
    const tuple = entry.e[i]
    records[i] = {
      'Student Name': tuple.length > 6 ? tuple[6] : entry.n,
      'Register Number': entry.r,
      'Date': tuple[0],
      'Slot': tuple[1],
      'Category': tuple[2],
      'Subject Code': tuple[3],
      'Subject Name': subjects[tuple[4]] || '',
      'Room / Hall': tuple[5] || ''
    }
  }

  return records
}

/**
 * Fetches only the single ~38 KB static JSON shard containing the searched
 * register number, unpacks its records, and caches the result in memory.
 * Zero main-thread parsing or indexing occurs on page load or while typing.
 */
export async function findStudentRecords(registerNumber) {
  const key = String(registerNumber || '').trim().toLowerCase()
  if (!key) return []

  if (studentCache.has(key)) {
    return studentCache.get(key)
  }

  const shardId = getShardId(key)
  const shard = await fetchShard(shardId)
  const entry = shard && shard.students ? shard.students[key] : null
  const records = hydrateStudentRecords(shard, entry)

  studentCache.set(key, records)
  return records
}
