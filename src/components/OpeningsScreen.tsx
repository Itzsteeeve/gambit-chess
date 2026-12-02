import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Square } from 'chess.js'
import { BookOpen, ChevronLeft, ChevronRight, GraduationCap, Lightbulb, Repeat, RotateCcw, Target } from 'lucide-react'
import type { BoardThemeId } from '../game/constants'
import { chapterKey, OPENING_COURSES } from '../game/openingCourses'
import type { OpeningChapter, OpeningCourse } from '../game/openingCourses'
import {
  chapterStatus,
  chapterSteps,
  checkMove,
  courseSummary,
  isOpeningProgress,
  learnerMoveCount,
  nextChapter,
  progressOf,
  recordDrill,
  recordLearned,
  STATUS_LABELS,
} from '../game/openingTrainer'
import type { OpeningProgress } from '../game/openingTrainer'
import type { SoundName } from '../game/soundEngine'
import { useChessGame } from '../game/useChessGame'
import { cx } from '../lib/cx'
import { isOneOf, useStoredState } from '../lib/storage'
import { Board } from './Board'
import type { SystemArrow } from './Board'
import { EvalBar } from './EvalBar'
import { soundForMove } from './PuzzlesScreen'

interface OpeningsScreenProps {
  boardTheme: BoardThemeId
  showCoordinates: boolean
  animations: boolean
  onSound: (name: SoundName) => void
}

type Mode = 'learn' | 'drill'

const COURSE_IDS = OPENING_COURSES.map((course) => course.id)
const MODES: Mode[] = ['learn', 'drill']
const SHORT_NAMES: Record<string, string> = {
  italian: 'Italská',
  london: 'Londýnský',
  vienna: 'Vídeňský',
  'caro-kann': 'Caro-Kann',
}

/** "Zahájení": learn a repertoire line by line, then drill it with spaced repetition. */
export function OpeningsScreen(props: OpeningsScreenProps) {
  const [courseId, setCourseId] = useStoredState('gambit.opening-course', COURSE_IDS[0], isOneOf(COURSE_IDS))
  const [mode, setMode] = useStoredState<Mode>('gambit.opening-mode', 'learn', isOneOf(MODES))
  const [progress, setProgress] = useStoredState<OpeningProgress>('gambit.opening-progress', {}, isOpeningProgress)
  const course = OPENING_COURSES.find((candidate) => candidate.id === courseId) ?? OPENING_COURSES[0]
  const [chapterId, setChapterId] = useState<string>(() => nextChapter(course, progress, Date.now())?.id ?? '')
  const chapter = course.chapters.find((candidate) => candidate.id === chapterId) ?? course.chapters[0]
  const [run, setRun] = useState(0)

  const openCourse = (id: string) => {
    const next = OPENING_COURSES.find((candidate) => candidate.id === id) ?? OPENING_COURSES[0]
    setCourseId(next.id)
    setChapterId(nextChapter(next, progress, Date.now())?.id ?? next.chapters[0].id)
    setRun((value) => value + 1)
  }

  const openChapter = (id: string, nextMode: Mode = mode) => {
    setMode(nextMode)
    setChapterId(id)
    setRun((value) => value + 1)
  }

  const finish = useCallback(
    (key: string, finishedMode: Mode, mistakes: number) => {
      const now = Date.now()
      setProgress((previous) =>
        finishedMode === 'learn' ? recordLearned(previous, key, now) : recordDrill(previous, key, mistakes, now),
      )
    },
    [setProgress],
  )

  return (
    <ChapterBoard
      key={`${course.id}/${chapter.id}/${mode}/${run}`}
      course={course}
      chapter={chapter}
      mode={mode}
      progress={progress}
      onCourse={openCourse}
      onChapter={openChapter}
      onMode={(value) => openChapter(chapter.id, value)}
      onFinish={finish}
      onRestart={() => setRun((value) => value + 1)}
      {...props}
    />
  )
}

interface ChapterBoardProps extends OpeningsScreenProps {
  course: OpeningCourse
  chapter: OpeningChapter
  mode: Mode
  progress: OpeningProgress
  onCourse: (id: string) => void
  onChapter: (id: string, mode?: Mode) => void
  onMode: (mode: Mode) => void
  onFinish: (key: string, mode: Mode, mistakes: number) => void
  onRestart: () => void
}

function ChapterBoard({
  course,
  chapter,
  mode,
  progress,
  onCourse,
  onChapter,
  onMode,
  onFinish,
  onRestart,
  boardTheme,
  showCoordinates,
  animations,
  onSound,
}: ChapterBoardProps) {
  const game = useChessGame()
  const steps = chapterSteps(chapter)
  const side = course.side
  const key = chapterKey(course, chapter)
  /** Index of the next move of the line. */
  const [ply, setPly] = useState(0)
  const [selected, setSelected] = useState<Square | null>(null)
  const [mistakes, setMistakes] = useState(0)
  /** Wrong tries at the current move; the drill shows the answer after two. */
  const [misses, setMisses] = useState(0)
  const [hinted, setHinted] = useState(false)
  const [wrong, setWrong] = useState(false)
  const finished = ply >= steps.length
  const recorded = useRef(false)

  const { reset, move: playOnBoard, undo } = game
  useLayoutEffect(() => {
    reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the board is keyed on the chapter
  }, [])

  // The app plays the other side, a moment after the learner's move.
  const step = steps[ply]
  const opponentToMove = Boolean(step) && step.color !== side
  useEffect(() => {
    if (!opponentToMove) return
    const timer = window.setTimeout(
      () => {
        const result = playOnBoard(step.uci.slice(0, 2) as Square, step.uci.slice(2, 4) as Square)
        if (result.ok && result.move) onSound(soundForMove(result.move))
        setPly((value) => value + 1)
      },
      ply === 0 ? 500 : animations ? 520 : 260,
    )
    return () => window.clearTimeout(timer)
  }, [animations, onSound, opponentToMove, playOnBoard, ply, step])

  useEffect(() => {
    if (!finished || recorded.current) return
    recorded.current = true
    onFinish(key, mode, mistakes)
    onSound(mode === 'drill' && mistakes > 0 ? 'end-draw' : 'great')
  }, [finished, key, mistakes, mode, onFinish, onSound])

  useEffect(() => {
    if (!wrong) return
    const timer = window.setTimeout(() => setWrong(false), 900)
    return () => window.clearTimeout(timer)
  }, [wrong])

  const interactive = Boolean(step) && step.color === side

  const tryMove = (from: Square, to: Square) => {
    if (!interactive) return
    const candidates = game.getLegalMoves(from).filter((candidate) => candidate.to === to)
    if (candidates.length === 0) {
      onSound('illegal')
      setSelected(null)
      return
    }
    // Repertoire lines never promote, so the first candidate is the move.
    const candidate = candidates.find((move) => !move.promotion || move.promotion === 'q') ?? candidates[0]
    if (checkMove(step, candidate) === 'wrong') {
      onSound('illegal')
      setSelected(null)
      setWrong(true)
      setMisses((value) => value + 1)
      if (misses === 0 && !hinted) setMistakes((value) => value + 1)
      return
    }
    const result = playOnBoard(from, to, candidate.promotion)
    setSelected(null)
    if (!result.ok || !result.move) return
    onSound(soundForMove(result.move))
    setMisses(0)
    setHinted(false)
    setWrong(false)
    setPly((value) => value + 1)
  }

  const tap = (square: Square, wasSelected: boolean) => {
    if (!interactive) return
    if (wasSelected) {
      setSelected(null)
      return
    }
    if (selected && game.getLegalMoves(selected).some((candidate) => candidate.to === square)) {
      tryMove(selected, square)
      return
    }
    const own = game.pieces.some((piece) => piece.square === square && piece.color === side)
    setSelected(own ? square : null)
  }

  /** Back to the previous move the learner made (learning mode only). */
  const stepBack = () => {
    let target = ply
    do {
      if (!undo()) break
      target -= 1
    } while (target > 0 && steps[target].color !== side)
    setPly(target)
    setSelected(null)
    setMisses(0)
    setWrong(false)
  }

  const hint = () => {
    if (!hinted && misses === 0) setMistakes((value) => value + 1)
    setHinted(true)
  }

  const showArrow = interactive && (mode === 'learn' || hinted || misses >= 2)
  const systemArrows: SystemArrow[] = showArrow
    ? [{ from: step.uci.slice(0, 2) as Square, to: step.uci.slice(2, 4) as Square, kind: 'best' }]
    : []
  const legalTargets = selected
    ? game.getLegalMoves(selected).map((candidate) => ({ square: candidate.to, capture: Boolean(candidate.captured) }))
    : []

  const lastPlayed = ply > 0 ? steps[ply - 1] : null
  const totalOwn = learnerMoveCount(course, chapter)
  const doneOwn = steps.slice(0, ply).filter((item) => item.color === side).length
  const now = Date.now()
  const summary = courseSummary(course, progress, now)
  const following = nextChapter(course, progress, now, chapter.id)

  // Feedback for the side panel: what just happened and what to do now.
  let heading: string
  let detail: string | null = null
  if (finished) {
    heading =
      mode === 'learn'
        ? 'Kapitola prošlá'
        : mistakes === 0
          ? 'Bez chyby!'
          : `Hotovo, ${mistakes} ${mistakes === 1 ? 'chyba' : mistakes < 5 ? 'chyby' : 'chyb'}`
    detail =
      mode === 'learn'
        ? 'Teď ji zkus zahrát zpaměti v režimu Procvičit.'
        : mistakes === 0
          ? 'Kapitola se vrátí k opakování až za delší dobu.'
          : 'Kapitola se vrátí k opakování brzy, ať se tahy usadí.'
  } else if (wrong) {
    heading = 'Tento tah do repertoáru nepatří'
    detail = mode === 'drill' && misses >= 2 ? 'Správný tah ukazuje šipka.' : 'Zkus jiný tah.'
  } else if (interactive) {
    heading = mode === 'learn' ? `Zahraj ${step.san}` : 'Tvůj tah'
    detail = mode === 'learn' ? (step.note ?? null) : hinted || misses >= 2 ? `Správně je ${step.san}.` : null
  } else {
    heading = ply === 0 ? 'Soupeř začíná…' : 'Soupeř odpovídá…'
  }
  // The comment on the move just played (both modes, once the move is on the board).
  // In the learning mode the learner's own comments were shown before the move.
  const comment = lastPlayed?.note && !(mode === 'learn' && lastPlayed.color === side) ? lastPlayed : null
  const commentNumber = Math.floor((ply - 1) / 2) + 1

  return (
    <main className="app-main">
      <section className="play-stage" aria-label="Deska se zahájením">
        <div className="board-column">
          <p className="training-strip">
            <span className={cx('side-dot', side === 'w' ? 'side-dot--white' : 'side-dot--black')} aria-hidden="true" />
            {course.name} · hraješ za {side === 'w' ? 'bílé' : 'černé'}
            <span className="training-strip-meta">
              Tah {Math.min(doneOwn + (finished ? 0 : 1), totalOwn)} z {totalOwn}
            </span>
          </p>
          <div className="board-area">
            <EvalBar score={null} orientation={side} showAnalysis={false} />
            <Board
              pieces={game.pieces}
              turn={game.turn}
              orientation={side}
              selected={selected}
              legalTargets={legalTargets}
              lastMove={game.lastMove}
              checkSquare={game.checkSquare}
              outcome={null}
              promotion={null}
              locked={!interactive}
              captureFx={null}
              moveCount={game.moveCount}
              gameNumber={game.gameNumber}
              boardTheme={boardTheme}
              showCoordinates={showCoordinates}
              animations={animations}
              movableColor={side}
              systemArrows={systemArrows}
              onSelect={setSelected}
              onTap={tap}
              onDrop={tryMove}
              onClearSelection={() => setSelected(null)}
              onPromote={() => undefined}
              onCancelPromotion={() => undefined}
            />
          </div>
          <div className="training-strip" />
          <div className="board-toolbar" role="toolbar" aria-label="Ovládání tréninku zahájení">
            {mode === 'learn' ? (
              <button
                type="button"
                className="toolbar-text-button"
                onClick={stepBack}
                disabled={!steps.slice(0, ply).some((item) => item.color === side) || opponentToMove}
              >
                <ChevronLeft size={17} />
                <span>Zpět</span>
              </button>
            ) : (
              <button
                type="button"
                className="toolbar-text-button"
                onClick={hint}
                disabled={!interactive || hinted || misses >= 2}
              >
                <Lightbulb size={17} />
                <span>Napověz</span>
              </button>
            )}
            <button type="button" className="toolbar-text-button" onClick={onRestart} disabled={ply === 0}>
              <RotateCcw size={17} />
              <span>Znovu</span>
            </button>
            {finished && mode === 'learn' ? (
              <button
                type="button"
                className="toolbar-result-button training-next is-ready"
                onClick={() => onChapter(chapter.id, 'drill')}
                autoFocus
              >
                <Target size={16} />
                <span>Procvičit</span>
              </button>
            ) : (
              <button
                type="button"
                className={cx('toolbar-result-button training-next', finished && 'is-ready')}
                onClick={() => following && onChapter(following.id)}
                disabled={!following}
                autoFocus={finished}
              >
                <ChevronRight size={17} />
                <span>Další kapitola</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <aside className="side-panel" aria-label="Zahájení">
        <div className="side-panel-inner opening-panel">
          <div
            className="side-tabs opening-courses"
            role="tablist"
            aria-label="Zahájení"
            style={{ '--i': OPENING_COURSES.indexOf(course), '--n': OPENING_COURSES.length } as CSSProperties}
          >
            {OPENING_COURSES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === course.id}
                className={cx('side-tab', item.id === course.id && 'is-active')}
                onClick={() => item.id !== course.id && onCourse(item.id)}
              >
                {SHORT_NAMES[item.id] ?? item.name}
              </button>
            ))}
          </div>

          <div className="opening-scroll">
            <section className="opening-course" aria-labelledby="opening-course-title">
              <div className="opening-course-head">
                <h1 id="opening-course-title">{course.name}</h1>
                <span className={cx('opening-side', `opening-side--${side}`)}>
                  Za {side === 'w' ? 'bílé' : 'černé'}
                </span>
              </div>
              <p className="opening-moves">{course.moves}</p>
              <p className="opening-summary">{course.summary}</p>
              <div className="opening-progress" aria-label={`Umíš ${summary.mastered} z ${summary.total} kapitol`}>
                <span
                  className="opening-progress-bar"
                  style={{ '--seen': summary.seen / summary.total, '--mastered': summary.mastered / summary.total } as CSSProperties}
                  aria-hidden="true"
                />
                <span>
                  Prošlé {summary.seen}/{summary.total} · umím {summary.mastered}
                  {summary.due > 0 ? ` · k opakování ${summary.due}` : ''}
                </span>
              </div>
              <details className="opening-ideas">
                <summary>
                  <BookOpen size={14} aria-hidden="true" />
                  Plány a myšlenky
                </summary>
                <ul>
                  {course.ideas.map((idea) => (
                    <li key={idea}>{idea}</li>
                  ))}
                </ul>
              </details>
            </section>

            <div
              className="side-tabs opening-modes"
              role="radiogroup"
              aria-label="Režim"
              style={{ '--i': MODES.indexOf(mode), '--n': MODES.length } as CSSProperties}
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'learn'}
                className={cx('side-tab', mode === 'learn' && 'is-active')}
                onClick={() => mode !== 'learn' && onMode('learn')}
              >
                <GraduationCap size={15} aria-hidden="true" />
                Naučit
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === 'drill'}
                className={cx('side-tab', mode === 'drill' && 'is-active')}
                onClick={() => mode !== 'drill' && onMode('drill')}
              >
                <Repeat size={15} aria-hidden="true" />
                Procvičit
              </button>
            </div>

            <section
              className={cx('opening-coach', wrong && 'is-wrong', finished && 'is-done')}
              aria-live="polite"
              aria-label="Komentář"
            >
              <p className="opening-chapter-name">{chapter.name}</p>
              <strong>{heading}</strong>
              {detail ? <p>{detail}</p> : null}
              {comment ? (
                <p className="opening-comment">
                  <span>
                    {commentNumber}
                    {comment.color === 'w' ? '.' : '…'} {comment.san}
                  </span>
                  {comment.note}
                </p>
              ) : null}
              <ol className="opening-line" aria-label="Zahrané tahy">
                {steps.slice(0, ply).map((item, index) => (
                  <li key={index} className={cx(item.color === side && 'is-own')}>
                    {index % 2 === 0 ? <span className="opening-line-number">{index / 2 + 1}.</span> : null}
                    {item.san}
                  </li>
                ))}
              </ol>
            </section>

            <ul className="opening-chapters" aria-label="Kapitoly">
              {course.chapters.map((item) => {
                const status = chapterStatus(progressOf(progress, chapterKey(course, item)), now)
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={cx('opening-chapter', item.id === chapter.id && 'is-current')}
                      aria-current={item.id === chapter.id ? 'true' : undefined}
                      onClick={() => onChapter(item.id)}
                    >
                      <span className="opening-chapter-text">
                        <strong>{item.name}</strong>
                        <span>{item.summary}</span>
                      </span>
                      <span className={cx('opening-status', `opening-status--${status}`)}>{STATUS_LABELS[status]}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </aside>
    </main>
  )
}
