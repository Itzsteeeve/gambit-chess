import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { chapterKey, OPENING_COURSES, parseLine } from './openingCourses'
import { openingName } from './openings'
import {
  BOX_INTERVALS,
  chapterStatus,
  chapterSteps,
  checkMove,
  courseSummary,
  isOpeningProgress,
  learnerMoveCount,
  MASTERED_BOX,
  nextChapter,
  progressOf,
  recordDrill,
  recordLearned,
} from './openingTrainer'

/** Position without the move counters, so transpositions compare equal. */
const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

describe('opening courses', () => {
  it('has the four courses', () => {
    expect(OPENING_COURSES.map((course) => course.name)).toEqual([
      'Italská hra',
      'Londýnský systém',
      'Vídeňský gambit',
      'Caro-Kann',
    ])
  })

  for (const course of OPENING_COURSES) {
    describe(course.name, () => {
      it('plays every chapter legally and ends with the learner’s move', () => {
        for (const chapter of course.chapters) {
          const steps = chapterSteps(chapter)
          expect(steps.length, chapter.id).toBeGreaterThanOrEqual(6)
          expect(steps[steps.length - 1].color, chapter.id).toBe(course.side)
        }
      })

      it('starts every chapter with the same first move', () => {
        const first = course.moves.replace(/^1./, '').split(' ')[0]
        for (const chapter of course.chapters) expect(chapterSteps(chapter)[0].san, chapter.id).toBe(first)
      })

      it('answers each position with one move only, across all chapters', () => {
        const answers = new Map<string, string>()
        for (const chapter of course.chapters) {
          for (const step of chapterSteps(chapter)) {
            if (step.color !== course.side) continue
            const key = positionKey(step.before)
            const known = answers.get(key)
            expect(known === undefined || known === step.san, `${chapter.id}: ${known} vs ${step.san}`).toBe(true)
            answers.set(key, step.san)
          }
        }
      })

      it('explains most of the learner’s moves and has unique chapter ids', () => {
        for (const chapter of course.chapters) {
          const explained = chapterSteps(chapter).filter((step) => step.note).length
          expect(explained, chapter.id).toBeGreaterThanOrEqual(Math.ceil(learnerMoveCount(course, chapter) / 2))
        }
        expect(new Set(course.chapters.map((chapter) => chapter.id)).size).toBe(course.chapters.length)
      })

      it('is recognised by the opening names', () => {
        const chess = new Chess()
        for (const step of chapterSteps(course.chapters[0])) chess.move(step.san)
        expect(openingName(chess.history({ verbose: true }))).toMatch(
          course.id === 'italian' ? /Italská/ : course.id === 'london' ? /Londýn/ : course.id === 'vienna' ? /Vídeň/ : /Caro/,
        )
      })
    })
  }
})

describe('parseLine', () => {
  it('attaches comments to the move before them', () => {
    expect(parseLine('e4 {Střed.} e5 Nf3 {Útok\n   na e5.}')).toEqual([
      { san: 'e4', note: 'Střed.' },
      { san: 'e5', note: null },
      { san: 'Nf3', note: 'Útok na e5.' },
    ])
  })

  it('rejects illegal moves', () => {
    expect(() => chapterSteps({ id: 'x', name: 'X', summary: '', line: 'e4 e5 Ke3' })).toThrow(/Ke3/)
  })
})

describe('checkMove', () => {
  it('compares moves by their long notation', () => {
    const [step] = chapterSteps(OPENING_COURSES[0].chapters[0])
    expect(checkMove(step, { lan: 'e2e4' })).toBe('right')
    expect(checkMove(step, { lan: 'd2d4' })).toBe('wrong')
  })
})

describe('spaced repetition', () => {
  const course = OPENING_COURSES[0]
  const [first, second] = course.chapters
  const key = chapterKey(course, first)
  const now = 1_000_000

  it('moves a clean run up a box and a mistake back to the start', () => {
    let progress = recordDrill({}, key, 0, now)
    expect(progressOf(progress, key)).toEqual({ box: 1, due: now + BOX_INTERVALS[1], seen: true, clean: 1 })
    progress = recordDrill(progress, key, 0, now)
    expect(progressOf(progress, key).box).toBe(2)
    progress = recordDrill(progress, key, 2, now)
    expect(progressOf(progress, key)).toMatchObject({ box: 0, due: now, clean: 2 })
  })

  it('reports the status of a chapter', () => {
    expect(chapterStatus(progressOf({}, key), now)).toBe('new')
    expect(chapterStatus({ box: 1, due: now + 1, seen: true, clean: 1 }, now)).toBe('learning')
    expect(chapterStatus({ box: MASTERED_BOX, due: now + 1, seen: true, clean: 4 }, now)).toBe('mastered')
    expect(chapterStatus({ box: 2, due: now - 1, seen: true, clean: 2 }, now)).toBe('due')
  })

  it('learning a chapter marks it seen and due', () => {
    const progress = recordLearned({}, key, now)
    expect(progressOf(progress, key)).toMatchObject({ seen: true, due: now, box: 0 })
    expect(recordLearned(progress, key, now + 5)).toBe(progress)
  })

  it('drills overdue chapters first, then new ones', () => {
    expect(nextChapter(course, {}, now)?.id).toBe(first.id)
    const progress = recordDrill({}, key, 0, now)
    expect(nextChapter(course, progress, now)?.id).toBe(second.id)
    expect(nextChapter(course, progress, now + BOX_INTERVALS[1])?.id).toBe(first.id)
    expect(nextChapter(course, {}, now, first.id)?.id).toBe(second.id)
  })

  it('summarises a course', () => {
    const progress = recordDrill(recordLearned({}, key, now), chapterKey(course, second), 0, now)
    expect(courseSummary(course, progress, now)).toEqual({ total: course.chapters.length, seen: 2, mastered: 0, due: 1 })
  })

  it('validates stored progress', () => {
    expect(isOpeningProgress({ a: { box: 1, due: 2, seen: true, clean: 0 } })).toBe(true)
    expect(isOpeningProgress({ a: { box: '1' } })).toBe(false)
    expect(isOpeningProgress([])).toBe(false)
  })
})
