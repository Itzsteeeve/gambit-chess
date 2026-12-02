import { Chess } from 'chess.js'
import type { Color, Move } from 'chess.js'

/**
 * Tactics puzzles from the Lichess puzzle database (CC0), bundled as
 * public/puzzles/lichess.json by scripts/build-puzzles.mjs.
 *
 * A Lichess puzzle starts one move early: `moves[0]` is the opponent's move
 * that sets the puzzle up, then the solver plays `moves[1]`, the opponent
 * answers with `moves[2]`, and so on. The solver always makes the last move.
 */

export interface LichessPuzzle {
  id: string
  /** Position before the opponent's setup move. */
  fen: string
  /** UCI moves: setup move, then solver and opponent alternating. */
  moves: string[]
  rating: number
  themes: string[]
}

export interface PuzzleDataset {
  puzzles: LichessPuzzle[]
}

export function parseDataset(value: unknown): PuzzleDataset {
  const rows = (value as { puzzles?: unknown })?.puzzles
  if (!Array.isArray(rows)) throw new Error('Soubor s úlohami je poškozený.')
  const puzzles = rows.flatMap((row): LichessPuzzle[] => {
    if (!Array.isArray(row) || row.length < 5) return []
    const [id, fen, moves, rating, themes] = row
    if (typeof id !== 'string' || typeof fen !== 'string' || typeof moves !== 'string') return []
    if (typeof rating !== 'number' || typeof themes !== 'string') return []
    const list = moves.split(' ').filter(Boolean)
    if (list.length < 2) return []
    return [{ id, fen, moves: list, rating, themes: themes.split(' ').filter(Boolean) }]
  })
  return { puzzles }
}

/** The side that solves the puzzle (the one not making the setup move). */
export function solverColor(puzzle: LichessPuzzle): Color {
  return puzzle.fen.split(' ')[1] === 'w' ? 'b' : 'w'
}

/** Number of moves the solver has to find. */
export function solverMoveCount(puzzle: LichessPuzzle): number {
  return Math.floor(puzzle.moves.length / 2)
}

function uciOf(move: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`
}

export type AttemptResult =
  /** Right move; `reply` is the opponent's answer to play next. */
  | { kind: 'continue'; reply: string }
  /** Right move and the puzzle is solved. */
  | { kind: 'solved' }
  | { kind: 'wrong' }

/**
 * Judges the solver's move at `index` (an index into `moves`, always odd).
 * Like on Lichess, any move that mates is accepted, even if it is not the
 * stored one.
 */
export function judgePuzzleMove(puzzle: LichessPuzzle, index: number, move: Move): AttemptResult {
  const expected = puzzle.moves[index]
  const right = uciOf(move) === expected || move.san.endsWith('#')
  if (!right) return { kind: 'wrong' }
  const reply = puzzle.moves[index + 1]
  if (!reply || move.san.endsWith('#')) return { kind: 'solved' }
  return { kind: 'continue', reply }
}

/** SAN of the whole solution from the puzzle position (after the setup move). */
export function solutionSans(puzzle: LichessPuzzle): string[] {
  const chess = new Chess(puzzle.fen)
  const sans: string[] = []
  puzzle.moves.forEach((uci, index) => {
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    if (index > 0) sans.push(move.san)
  })
  return sans
}

// ------------------------------------------------------------------ rating

export interface PuzzleStats {
  /** The solver's puzzle rating. */
  rating: number
  solved: number
  failed: number
  /** Solved in a row without a mistake. */
  streak: number
  bestStreak: number
  /** Recently played puzzle ids, newest first, so they do not come back soon. */
  recent: string[]
}

export const INITIAL_STATS: PuzzleStats = {
  rating: 1200,
  solved: 0,
  failed: 0,
  streak: 0,
  bestStreak: 0,
  recent: [],
}

const RECENT_LIMIT = 400

/** Elo update with a larger step while the rating is still settling. */
export function ratingChange(stats: PuzzleStats, puzzleRating: number, won: boolean): number {
  const games = stats.solved + stats.failed
  const k = games < 10 ? 48 : games < 30 ? 32 : 20
  const expected = 1 / (1 + 10 ** ((puzzleRating - stats.rating) / 400))
  return Math.round(k * ((won ? 1 : 0) - expected))
}

export function recordResult(stats: PuzzleStats, puzzle: LichessPuzzle, won: boolean): PuzzleStats {
  const streak = won ? stats.streak + 1 : 0
  return {
    rating: Math.max(400, stats.rating + ratingChange(stats, puzzle.rating, won)),
    solved: stats.solved + (won ? 1 : 0),
    failed: stats.failed + (won ? 0 : 1),
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    recent: [puzzle.id, ...stats.recent.filter((id) => id !== puzzle.id)].slice(0, RECENT_LIMIT),
  }
}

export function isPuzzleStats(value: unknown): value is PuzzleStats {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Partial<PuzzleStats>
  return (
    typeof s.rating === 'number' &&
    typeof s.solved === 'number' &&
    typeof s.failed === 'number' &&
    typeof s.streak === 'number' &&
    typeof s.bestStreak === 'number' &&
    Array.isArray(s.recent) &&
    s.recent.every((id) => typeof id === 'string')
  )
}

// --------------------------------------------------------------- selection

export type Difficulty = 'easier' | 'normal' | 'harder'

export const DIFFICULTY_OFFSET: Record<Difficulty, number> = { easier: -250, normal: 0, harder: 250 }

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easier: 'Lehčí',
  normal: 'Přiměřené',
  harder: 'Těžší',
}

/** Theme filters offered in the app, with Czech labels. */
export const THEME_FILTERS = [
  { id: 'all', label: 'Vše' },
  { id: 'mateIn1', label: 'Mat 1 tahem' },
  { id: 'mateIn2', label: 'Mat 2 tahy' },
  { id: 'mateIn3', label: 'Mat 3 tahy' },
  { id: 'fork', label: 'Vidlička' },
  { id: 'pin', label: 'Vazba' },
  { id: 'skewer', label: 'Napíchnutí' },
  { id: 'discoveredAttack', label: 'Odtažný útok' },
  { id: 'sacrifice', label: 'Oběť' },
  { id: 'deflection', label: 'Odlákání' },
  { id: 'hangingPiece', label: 'Visící figura' },
  { id: 'backRankMate', label: 'Mat na poslední řadě' },
  { id: 'promotion', label: 'Proměna' },
  { id: 'endgame', label: 'Koncovka' },
  { id: 'opening', label: 'Zahájení' },
] as const

export type ThemeFilter = (typeof THEME_FILTERS)[number]['id']

/** Czech names for themes shown on a puzzle (only the telling ones). */
export const THEME_LABELS: Record<string, string> = {
  mateIn1: 'mat 1 tahem',
  mateIn2: 'mat 2 tahy',
  mateIn3: 'mat 3 tahy',
  mate: 'mat',
  fork: 'vidlička',
  pin: 'vazba',
  skewer: 'napíchnutí',
  discoveredAttack: 'odtažný útok',
  doubleCheck: 'dvojitý šach',
  sacrifice: 'oběť',
  deflection: 'odlákání',
  attraction: 'vlákání',
  clearance: 'uvolnění',
  interference: 'přerušení',
  xRayAttack: 'rentgen',
  zugzwang: 'nevýhoda tahu',
  trappedPiece: 'chycená figura',
  hangingPiece: 'visící figura',
  backRankMate: 'mat na poslední řadě',
  smotheredMate: 'udušený mat',
  promotion: 'proměna',
  advancedPawn: 'postupující pěšec',
  defensiveMove: 'obranný tah',
  quietMove: 'tichý tah',
  exposedKing: 'odkrytý král',
  kingsideAttack: 'útok na krále',
  opening: 'zahájení',
  middlegame: 'střední hra',
  endgame: 'koncovka',
  rookEndgame: 'věžová koncovka',
  pawnEndgame: 'pěšcová koncovka',
}

/** Up to `limit` Czech theme names of a puzzle, mates and motifs first. */
export function puzzleThemeLabels(puzzle: LichessPuzzle, limit = 3): string[] {
  const order = Object.keys(THEME_LABELS)
  return puzzle.themes
    .filter((theme) => theme in THEME_LABELS && !(theme === 'mate' && puzzle.themes.some((t) => t.startsWith('mateIn'))))
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .slice(0, limit)
    .map((theme) => THEME_LABELS[theme])
}

export function matchesTheme(puzzle: LichessPuzzle, theme: ThemeFilter): boolean {
  return theme === 'all' || puzzle.themes.includes(theme)
}

/**
 * Picks the next puzzle: matching the theme, not played recently, with a
 * rating as close as possible to the target (the solver's rating shifted by
 * the difficulty), choosing randomly among the closest few.
 */
export function pickPuzzle(
  puzzles: readonly LichessPuzzle[],
  stats: PuzzleStats,
  theme: ThemeFilter,
  difficulty: Difficulty,
  random: () => number = Math.random,
  exclude: string | null = null,
): LichessPuzzle | null {
  const target = stats.rating + DIFFICULTY_OFFSET[difficulty]
  const matching = puzzles.filter((puzzle) => matchesTheme(puzzle, theme) && puzzle.id !== exclude)
  if (matching.length === 0) return null
  const recent = new Set(stats.recent)
  const fresh = matching.filter((puzzle) => !recent.has(puzzle.id))
  const pool = fresh.length > 0 ? fresh : matching
  const sorted = [...pool].sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target))
  const window = sorted.slice(0, Math.min(12, sorted.length))
  return window[Math.floor(random() * window.length)] ?? null
}
