// Builds public/puzzles/lichess.json: a small, offline selection from the
// Lichess puzzle database (CC0, https://database.lichess.org/#puzzles).
//
// The database is sorted by puzzle id, which is random, so the start of the
// file is a fair sample. The script streams it, keeps well-tested popular
// puzzles until every rating band is full, and stops downloading.
//
//   node scripts/build-puzzles.mjs [--per-band 500] [--source file.csv.zst]

import fs from 'node:fs'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { createZstdDecompress } from 'node:zlib'
import { createInterface } from 'node:readline'

const SOURCE_URL = 'https://database.lichess.org/lichess_db_puzzle.csv.zst'
const OUT = path.resolve(import.meta.dirname, '../public/puzzles/lichess.json')

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : fallback
}
const PER_BAND = Number(option('--per-band', 500))
const SOURCE = option('--source', null)

/** Rating bands [from, to), each filled with the same number of puzzles. */
const BANDS = [
  [0, 1000],
  [1000, 1300],
  [1300, 1600],
  [1600, 1900],
  [1900, 2200],
  [2200, 3500],
]

/** Themes the app offers as filters; others are dropped to keep the file small. */
const THEMES = new Set([
  'mateIn1',
  'mateIn2',
  'mateIn3',
  'mate',
  'fork',
  'pin',
  'skewer',
  'discoveredAttack',
  'doubleCheck',
  'sacrifice',
  'deflection',
  'attraction',
  'clearance',
  'interference',
  'xRayAttack',
  'zugzwang',
  'trappedPiece',
  'hangingPiece',
  'backRankMate',
  'smotheredMate',
  'promotion',
  'advancedPawn',
  'defensiveMove',
  'quietMove',
  'exposedKing',
  'kingsideAttack',
  'opening',
  'middlegame',
  'endgame',
  'rookEndgame',
  'pawnEndgame',
  'short',
  'long',
  'veryLong',
  'oneMove',
  'crushing',
  'advantage',
  'equality',
])

const bands = BANDS.map(() => [])
const full = () => bands.every((band) => band.length >= PER_BAND)

async function input() {
  if (SOURCE) return fs.createReadStream(SOURCE)
  const controller = new AbortController()
  const response = await fetch(SOURCE_URL, { signal: controller.signal })
  if (!response.ok || !response.body) throw new Error(`Download failed: ${response.status}`)
  const stream = Readable.fromWeb(response.body)
  stream.abortDownload = () => controller.abort()
  return stream
}

/**
 * Drops zstd skippable frames (magic 0x184D2A5?) at the start of the stream:
 * the Lichess file opens with one, and Node's decoder rejects it.
 */
function skipLeadingFrames() {
  let pending = Buffer.alloc(0)
  let done = false
  return new Transform({
    transform(chunk, _encoding, callback) {
      if (done) return callback(null, chunk)
      pending = Buffer.concat([pending, chunk])
      while (pending.length >= 8) {
        const magic = pending.readUInt32LE(0)
        if ((magic & 0xfffffff0) !== 0x184d2a50) {
          done = true
          const rest = pending
          pending = Buffer.alloc(0)
          return callback(null, rest)
        }
        const size = 8 + pending.readUInt32LE(4)
        if (pending.length < size) break
        pending = pending.subarray(size)
      }
      callback()
    },
  })
}

const raw = await input()
const lines = createInterface({
  input: raw.pipe(skipLeadingFrames()).pipe(createZstdDecompress()),
  crlfDelay: Infinity,
})

let seen = 0
for await (const line of lines) {
  seen += 1
  if (seen === 1) continue // header
  // PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags
  const [id, fen, moves, rating, deviation, popularity, plays, themes] = line.split(',')
  const r = Number(rating)
  if (Number(deviation) > 80 || Number(popularity) < 88 || Number(plays) < 800) continue
  const band = BANDS.findIndex(([from, to]) => r >= from && r < to)
  if (band < 0 || bands[band].length >= PER_BAND) continue
  const kept = themes.split(' ').filter((theme) => THEMES.has(theme))
  bands[band].push([id, fen, moves, r, kept.join(' ')])
  if (full()) break
}
raw.abortDownload?.()
raw.destroy()

const puzzles = bands.flat().sort((a, b) => a[3] - b[3])
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(
  OUT,
  JSON.stringify({
    source: 'Lichess puzzle database (CC0), https://database.lichess.org/#puzzles',
    fields: ['id', 'fen', 'moves', 'rating', 'themes'],
    puzzles,
  }),
)
console.log(`Read ${seen} rows, wrote ${puzzles.length} puzzles to ${path.relative(process.cwd(), OUT)}`)
console.log(bands.map((band, i) => `${BANDS[i].join('-')}: ${band.length}`).join(', '))
