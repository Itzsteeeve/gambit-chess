import { Chess } from 'chess.js'
import type { Color, Move } from 'chess.js'
import { chapterKey, parseLine } from './openingCourses'
import type { OpeningChapter, OpeningCourse } from './openingCourses'

/**
 * Opening trainer: a chapter is a line of moves; the learner plays their
 * side, the app plays the other. Progress uses spaced repetition (Leitner
 * boxes): a chapter played without a mistake moves up a box and comes back
 * later; a mistake sends it back to the first box.
 */

export interface TrainerStep {
  san: string
  uci: string
  color: Color
  note: string | null
  /** Position before the move. */
  before: string
  after: string
}

const lineCache = new Map<string, TrainerStep[]>()

/** The chapter's moves with positions and comments; throws on an illegal move. */
export function chapterSteps(chapter: OpeningChapter): TrainerStep[] {
  const cached = lineCache.get(chapter.line)
  if (cached) return cached
  const chess = new Chess()
  const steps = parseLine(chapter.line).map(({ san, note }) => {
    const before = chess.fen()
    let move: Move
    try {
      move = chess.move(san)
    } catch {
      throw new Error(`Neplatný tah ${san} v kapitole ${chapter.name}.`)
    }
    return { san: move.san, uci: move.lan, color: move.color, note, before, after: move.after }
  })
  lineCache.set(chapter.line, steps)
  return steps
}

/** Number of moves the learner plays in the chapter. */
export function learnerMoveCount(course: OpeningCourse, chapter: OpeningChapter): number {
  return chapterSteps(chapter).filter((step) => step.color === course.side).length
}

export type MoveCheck = 'right' | 'wrong'

export function checkMove(step: TrainerStep, move: Pick<Move, 'lan'>): MoveCheck {
  return move.lan === step.uci ? 'right' : 'wrong'
}

// ----------------------------------------------------------------- progress

export interface ChapterProgress {
  /** Leitner box, 0 = still learning. */
  box: number
  /** When the chapter should be repeated (ms since epoch). */
  due: number
  /** Completed at least once in the learning mode or the drill. */
  seen: boolean
  /** Drill runs without a mistake, in total. */
  clean: number
}

export type OpeningProgress = Record<string, ChapterProgress>

const DAY = 24 * 60 * 60 * 1000

/** Wait before the next repetition, per box. */
export const BOX_INTERVALS = [0, 1 * DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY] as const

export const MASTERED_BOX = 4

export function progressOf(progress: OpeningProgress, key: string): ChapterProgress {
  return progress[key] ?? { box: 0, due: 0, seen: false, clean: 0 }
}

/** The learner went through the chapter in the learning mode. */
export function recordLearned(progress: OpeningProgress, key: string, now: number): OpeningProgress {
  const current = progressOf(progress, key)
  if (current.seen) return progress
  return { ...progress, [key]: { ...current, seen: true, due: now } }
}

/** Result of a drill run: `mistakes` is the number of wrong moves. */
export function recordDrill(progress: OpeningProgress, key: string, mistakes: number, now: number): OpeningProgress {
  const current = progressOf(progress, key)
  const box = mistakes === 0 ? Math.min(current.box + 1, BOX_INTERVALS.length - 1) : 0
  return {
    ...progress,
    [key]: {
      box,
      due: now + BOX_INTERVALS[box],
      seen: true,
      clean: current.clean + (mistakes === 0 ? 1 : 0),
    },
  }
}

export type ChapterStatus = 'new' | 'due' | 'learning' | 'mastered'

export function chapterStatus(entry: ChapterProgress, now: number): ChapterStatus {
  if (!entry.seen) return 'new'
  if (entry.due <= now) return 'due'
  return entry.box >= MASTERED_BOX ? 'mastered' : 'learning'
}

export const STATUS_LABELS: Record<ChapterStatus, string> = {
  new: 'Nové',
  due: 'K opakování',
  learning: 'Učím se',
  mastered: 'Umím',
}

/**
 * The chapter to drill next: the most overdue one, then a new one, then the
 * one with the lowest box. `null` only for an empty course.
 */
export function nextChapter(
  course: OpeningCourse,
  progress: OpeningProgress,
  now: number,
  exclude: string | null = null,
): OpeningChapter | null {
  const entries = course.chapters
    .filter((chapter) => chapter.id !== exclude || course.chapters.length === 1)
    .map((chapter) => ({ chapter, entry: progressOf(progress, chapterKey(course, chapter)) }))
  const due = entries.filter(({ entry }) => entry.seen && entry.due <= now).sort((a, b) => a.entry.due - b.entry.due)
  if (due[0]) return due[0].chapter
  const fresh = entries.find(({ entry }) => !entry.seen)
  if (fresh) return fresh.chapter
  const sorted = [...entries].sort((a, b) => a.entry.box - b.entry.box || a.entry.due - b.entry.due)
  return sorted[0]?.chapter ?? null
}

export interface CourseSummary {
  total: number
  seen: number
  mastered: number
  due: number
}

export function courseSummary(course: OpeningCourse, progress: OpeningProgress, now: number): CourseSummary {
  const statuses = course.chapters.map((chapter) => chapterStatus(progressOf(progress, chapterKey(course, chapter)), now))
  return {
    total: statuses.length,
    seen: statuses.filter((status) => status !== 'new').length,
    mastered: course.chapters.filter((chapter) => progressOf(progress, chapterKey(course, chapter)).box >= MASTERED_BOX)
      .length,
    due: statuses.filter((status) => status === 'due').length,
  }
}

function isChapterProgress(value: unknown): value is ChapterProgress {
  if (typeof value !== 'object' || value === null) return false
  const p = value as Partial<ChapterProgress>
  return (
    typeof p.box === 'number' && typeof p.due === 'number' && typeof p.seen === 'boolean' && typeof p.clean === 'number'
  )
}

export function isOpeningProgress(value: unknown): value is OpeningProgress {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.values(value).every(isChapterProgress)
}
