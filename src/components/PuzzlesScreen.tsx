import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Move, PieceSymbol, Square } from 'chess.js'
import { Check, ChevronRight, Crosshair, ExternalLink, Eye, Flame, Lightbulb, Puzzle as PuzzleIcon, RotateCcw, X } from 'lucide-react'
import type { BoardThemeId } from '../game/constants'
import {
  DIFFICULTY_LABELS,
  INITIAL_STATS,
  isPuzzleStats,
  judgePuzzleMove,
  parseDataset,
  pickPuzzle,
  puzzleThemeLabels,
  ratingChange,
  recordResult,
  solutionSans,
  solverColor,
  solverMoveCount,
  THEME_FILTERS,
} from '../game/lichessPuzzles'
import type { Difficulty, LichessPuzzle, PuzzleDataset, PuzzleStats, ThemeFilter } from '../game/lichessPuzzles'
import type { SoundName } from '../game/soundEngine'
import { useChessGame } from '../game/useChessGame'
import { cx } from '../lib/cx'
import { isOneOf, useStoredState } from '../lib/storage'
import { Board } from './Board'
import type { PromotionState, SystemArrow } from './Board'
import { EvalBar } from './EvalBar'

interface PuzzlesScreenProps {
  boardTheme: BoardThemeId
  showCoordinates: boolean
  animations: boolean
  onSound: (name: SoundName) => void
  onExit: () => void
}

let datasetPromise: Promise<PuzzleDataset> | null = null

function loadDataset(): Promise<PuzzleDataset> {
  datasetPromise ??= fetch(`${import.meta.env.BASE_URL}puzzles/lichess.json`)
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.json()
    })
    .then(parseDataset)
    .catch((error: unknown) => {
      datasetPromise = null
      throw error
    })
  return datasetPromise
}

const DIFFICULTIES: Difficulty[] = ['easier', 'normal', 'harder']
const THEME_IDS = THEME_FILTERS.map((filter) => filter.id)

export function soundForMove(move: Move): SoundName {
  if (move.san.includes('#') || move.san.includes('+')) return 'check'
  if (move.promotion) return 'promote'
  if (move.isKingsideCastle() || move.isQueensideCastle()) return 'castle'
  return move.captured ? 'capture' : 'move'
}

function uciParts(uci: string): { from: Square; to: Square; promotion?: PieceSymbol } {
  return { from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: (uci[4] as PieceSymbol) || undefined }
}

/** "Úlohy": tactics puzzles from the Lichess database, rated like on Lichess. */
export function PuzzlesScreen({ onExit, ...boardProps }: PuzzlesScreenProps) {
  const [dataset, setDataset] = useState<PuzzleDataset | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [stats, setStats] = useStoredState<PuzzleStats>('gambit.puzzle-stats', INITIAL_STATS, isPuzzleStats)
  const [theme, setTheme] = useStoredState<ThemeFilter>('gambit.puzzle-theme', 'all', isOneOf(THEME_IDS))
  const [difficulty, setDifficulty] = useStoredState<Difficulty>(
    'gambit.puzzle-difficulty',
    'normal',
    isOneOf(DIFFICULTIES),
  )
  const [current, setCurrent] = useState<LichessPuzzle | null>(null)
  /** Rating change of the last finished puzzle, shown next to the rating. */
  const [lastDelta, setLastDelta] = useState<{ id: string; delta: number } | null>(null)
  const [run, setRun] = useState(0)

  const statsRef = useRef(stats)
  statsRef.current = stats

  const load = useCallback(() => {
    setLoadError(false)
    loadDataset().then(setDataset, () => setLoadError(true))
  }, [])
  useEffect(load, [load])

  const pickNext = useCallback(
    (exclude: string | null, nextTheme = theme, nextDifficulty = difficulty) => {
      if (!dataset) return
      setCurrent(pickPuzzle(dataset.puzzles, statsRef.current, nextTheme, nextDifficulty, Math.random, exclude))
      setRun((value) => value + 1)
    },
    [dataset, difficulty, theme],
  )

  useEffect(() => {
    if (dataset && !current) pickNext(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once the data is there
  }, [dataset])

  const finish = useCallback(
    (puzzle: LichessPuzzle, won: boolean) => {
      setLastDelta({ id: puzzle.id, delta: ratingChange(statsRef.current, puzzle.rating, won) })
      setStats((previous) => recordResult(previous, puzzle, won))
    },
    [setStats],
  )

  if (loadError) {
    return (
      <main className="app-main app-main--home">
        <section className="training-empty">
          <PuzzleIcon size={28} aria-hidden="true" />
          <h1 className="start-title">Úlohy se nenačetly</h1>
          <p>Soubor s úlohami se nepodařilo stáhnout. Zkontroluj připojení a zkus to znovu.</p>
          <div className="training-empty-actions">
            <button type="button" className="button button--ghost" onClick={onExit}>
              Zpět na úvod
            </button>
            <button type="button" className="button button--primary" onClick={load} autoFocus>
              <RotateCcw size={16} />
              Zkusit znovu
            </button>
          </div>
        </section>
      </main>
    )
  }

  if (!dataset || !current) {
    return (
      <main className="app-main app-main--home">
        <section className="training-empty" aria-busy="true">
          <PuzzleIcon size={28} aria-hidden="true" />
          <p>{dataset ? 'Pro tento výběr tu žádná úloha není.' : 'Načítám úlohy…'}</p>
          {dataset ? (
            <button type="button" className="button button--primary" onClick={() => setTheme('all')}>
              Zobrazit všechny motivy
            </button>
          ) : null}
        </section>
      </main>
    )
  }

  return (
    <PuzzleBoard
      key={`${current.id}-${run}`}
      puzzle={current}
      stats={stats}
      lastDelta={lastDelta?.id === current.id ? lastDelta.delta : null}
      theme={theme}
      difficulty={difficulty}
      onTheme={(value) => {
        setTheme(value)
        pickNext(current.id, value, difficulty)
      }}
      onDifficulty={(value) => {
        setDifficulty(value)
        pickNext(current.id, theme, value)
      }}
      onFinish={finish}
      onNext={() => pickNext(current.id)}
      onRetry={() => setRun((value) => value + 1)}
      {...boardProps}
    />
  )
}

type Phase = 'setup' | 'solve' | 'wrong' | 'reply' | 'solved'

interface PuzzleBoardProps extends Omit<PuzzlesScreenProps, 'onExit'> {
  puzzle: LichessPuzzle
  stats: PuzzleStats
  lastDelta: number | null
  theme: ThemeFilter
  difficulty: Difficulty
  onTheme: (theme: ThemeFilter) => void
  onDifficulty: (difficulty: Difficulty) => void
  onFinish: (puzzle: LichessPuzzle, won: boolean) => void
  onNext: () => void
  onRetry: () => void
}

function PuzzleBoard({
  puzzle,
  stats,
  lastDelta,
  theme,
  difficulty,
  onTheme,
  onDifficulty,
  onFinish,
  onNext,
  onRetry,
  boardTheme,
  showCoordinates,
  animations,
  onSound,
}: PuzzleBoardProps) {
  const game = useChessGame()
  const solver = solverColor(puzzle)
  const [phase, setPhase] = useState<Phase>('setup')
  /** Index into `puzzle.moves` of the solver's next move. */
  const [index, setIndex] = useState(1)
  const [selected, setSelected] = useState<Square | null>(null)
  const [promotion, setPromotion] = useState<PromotionState | null>(null)
  const [help, setHelp] = useState<0 | 1 | 2>(0)
  /** Set once the puzzle counts as failed (a wrong move or the solution shown). */
  const [failed, setFailed] = useState(false)
  const [wrongSan, setWrongSan] = useState<string | null>(null)
  const recorded = useRef(false)
  const timer = useRef<number | null>(null)

  const { reset, move: playOnBoard, undo } = game
  const later = useCallback((ms: number, action: () => void) => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = null
      action()
    }, ms)
  }, [])
  useEffect(() => () => void (timer.current !== null && window.clearTimeout(timer.current)), [])

  const playUci = useCallback(
    (uci: string) => {
      const { from, to, promotion: type } = uciParts(uci)
      const result = playOnBoard(from, to, type)
      if (result.ok && result.move) onSound(soundForMove(result.move))
    },
    [onSound, playOnBoard],
  )

  // Set the puzzle up: show the position, then the opponent's move that starts it.
  useLayoutEffect(() => {
    reset({ fen: puzzle.fen })
    later(animations ? 650 : 250, () => {
      playUci(puzzle.moves[0])
      setPhase('solve')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the board is keyed on the puzzle
  }, [])

  const record = (won: boolean) => {
    if (recorded.current) return
    recorded.current = true
    onFinish(puzzle, won)
  }

  const fail = () => {
    if (!failed) {
      setFailed(true)
      record(false)
    }
  }

  const play = (from: Square, to: Square, type?: PieceSymbol) => {
    setSelected(null)
    setPromotion(null)
    const result = playOnBoard(from, to, type)
    const move = result.move
    if (!result.ok || !move) return
    const verdict = judgePuzzleMove(puzzle, index, move)
    if (verdict.kind === 'wrong') {
      onSound('illegal')
      setWrongSan(move.san)
      setPhase('wrong')
      fail()
      later(700, () => {
        if (!undo()) reset({ fen: move.before })
        setPhase('solve')
      })
      return
    }
    setWrongSan(null)
    setHelp(0)
    onSound(soundForMove(move))
    if (verdict.kind === 'solved') {
      setPhase('solved')
      setIndex(puzzle.moves.length)
      record(true)
      later(120, () => onSound('great'))
      return
    }
    setPhase('reply')
    later(animations ? 420 : 200, () => {
      playUci(verdict.reply)
      setIndex((value) => value + 2)
      setPhase('solve')
    })
  }

  const interactive = phase === 'solve' && !promotion

  const tryMove = (from: Square, to: Square) => {
    if (!interactive) return
    const candidates = game.getLegalMoves(from).filter((candidate) => candidate.to === to)
    if (candidates.length === 0) {
      onSound('illegal')
      return
    }
    const options = candidates.flatMap((candidate) => (candidate.promotion ? [candidate.promotion] : []))
    if (options.length > 0) {
      setSelected(from)
      setPromotion({ from, to, color: solver, options })
      return
    }
    play(from, to)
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
    const own = game.pieces.some((piece) => piece.square === square && piece.color === solver)
    setSelected(own ? square : null)
  }

  const expected = phase === 'solved' ? null : puzzle.moves[index]
  const expectedParts = expected ? uciParts(expected) : null
  const showSolution = () => {
    fail()
    setHelp(2)
  }

  const legalTargets = selected
    ? game.getLegalMoves(selected).map((candidate) => ({ square: candidate.to, capture: Boolean(candidate.captured) }))
    : []
  const systemArrows: SystemArrow[] =
    help === 2 && expectedParts && phase === 'solve' ? [{ ...expectedParts, kind: 'best' }] : []

  const total = solverMoveCount(puzzle)
  const done = Math.floor((index - 1) / 2)
  const side = solver === 'w' ? 'bílého' : 'černého'
  const solution = useMemo(() => solutionSans(puzzle), [puzzle])
  const themes = puzzleThemeLabels(puzzle)

  let heading = `Najdi nejlepší tah za ${side}`
  let detail =
    total === 1 ? 'Stačí jeden tah.' : `Řešení má ${total} ${total < 5 ? 'tahy' : 'tahů'}. Soupeř odpovídá sám.`
  if (phase === 'setup') {
    heading = 'Soupeř táhne…'
    detail = 'Úloha začne jeho tahem.'
  } else if (phase === 'wrong') {
    heading = 'Tohle není ono'
    detail = `${wrongSan ?? 'Tento tah'} nevede k cíli. Zkus to znovu.`
  } else if (phase === 'reply') {
    heading = 'Správně!'
    detail = 'Soupeř odpovídá…'
  } else if (phase === 'solved') {
    heading = failed ? 'Vyřešeno, ale s pomocí' : 'Výborně, vyřešeno!'
    detail = `Řešení: ${solution.filter((_, i) => i % 2 === 0).join(', ')}.`
  } else if (failed && help === 2) {
    heading = 'Řešení je na desce'
    detail = 'Zahraj tah podle šipky a pokračuj.'
  } else if (done > 0) {
    heading = 'Dobře, pokračuj'
    detail = `Zbývá ${total - done} z ${total}.`
  }

  const rating = Math.round(stats.rating)
  const tone = phase === 'solved' ? (failed ? 'warn' : 'good') : phase === 'wrong' ? 'bad' : 'neutral'

  return (
    <main className="app-main">
      <section className="play-stage" aria-label="Deska s úlohou">
        <div className="board-column">
          <p className="training-strip">
            <span className={cx('side-dot', solver === 'w' ? 'side-dot--white' : 'side-dot--black')} aria-hidden="true" />
            Hraješ za {solver === 'w' ? 'bílé' : 'černé'}
            <span className="training-strip-meta">
              {total > 1 ? `Tah ${Math.min(done + 1, total)} z ${total}` : 'Jeden tah'}
            </span>
          </p>
          <div className="board-area">
            <EvalBar score={null} orientation={solver} showAnalysis={false} />
            <Board
              pieces={game.pieces}
              turn={game.turn}
              orientation={solver}
              selected={selected}
              legalTargets={legalTargets}
              lastMove={game.lastMove}
              checkSquare={game.checkSquare}
              outcome={null}
              promotion={promotion}
              locked={!interactive}
              captureFx={null}
              moveCount={game.moveCount}
              gameNumber={game.gameNumber}
              boardTheme={boardTheme}
              showCoordinates={showCoordinates}
              animations={animations}
              movableColor={solver}
              hint={help === 1 && expectedParts && phase === 'solve' ? { level: 1, ...expectedParts } : null}
              systemArrows={systemArrows}
              onSelect={setSelected}
              onTap={tap}
              onDrop={tryMove}
              onClearSelection={() => setSelected(null)}
              onPromote={(type) => promotion && play(promotion.from, promotion.to, type)}
              onCancelPromotion={() => {
                setPromotion(null)
                setSelected(null)
              }}
            />
          </div>
          <div className="training-strip" />
          <div className="board-toolbar" role="toolbar" aria-label="Ovládání úlohy">
            <button
              type="button"
              className="toolbar-text-button"
              onClick={() => setHelp(1)}
              disabled={phase !== 'solve' || help > 0}
            >
              <Lightbulb size={17} />
              <span>Napověz</span>
            </button>
            <button
              type="button"
              className="toolbar-text-button"
              onClick={showSolution}
              disabled={phase !== 'solve' || help === 2}
            >
              <Eye size={17} />
              <span>Řešení</span>
            </button>
            <button type="button" className="toolbar-text-button" onClick={onRetry} disabled={phase === 'setup'}>
              <RotateCcw size={17} />
              <span>Znovu</span>
            </button>
            <button
              type="button"
              className={cx('toolbar-result-button training-next', phase === 'solved' && 'is-ready')}
              onClick={onNext}
              autoFocus={phase === 'solved'}
            >
              <ChevronRight size={17} />
              <span>{phase === 'solved' ? 'Další úloha' : 'Přeskočit'}</span>
            </button>
          </div>
        </div>
      </section>

      <aside className="side-panel" aria-label="Úlohy">
        <div className="side-panel-inner">
          <header className="training-head analysis-head">
            <h1>
              <PuzzleIcon size={17} aria-hidden="true" />
              Úlohy
            </h1>
            <span className="puzzle-rating" title="Tvůj rating v úlohách">
              {rating}
              {lastDelta !== null && lastDelta !== 0 ? (
                <em className={cx('puzzle-delta', lastDelta > 0 ? 'is-up' : 'is-down')}>
                  {lastDelta > 0 ? `+${lastDelta}` : lastDelta}
                </em>
              ) : null}
            </span>
          </header>

          <div className={cx('training-feedback puzzle-feedback', `is-${tone}`)} aria-live="polite">
            <span className="puzzle-feedback-icon" aria-hidden="true">
              {phase === 'solved' && !failed ? <Check size={18} /> : phase === 'wrong' ? <X size={18} /> : <Crosshair size={18} />}
            </span>
            <div>
              <strong>{heading}</strong>
              <p>{detail}</p>
            </div>
          </div>

          <dl className="puzzle-facts">
            <div>
              <dt>Obtížnost</dt>
              <dd>{puzzle.rating}</dd>
            </div>
            <div>
              <dt>Vyřešeno</dt>
              <dd>{stats.solved}</dd>
            </div>
            <div>
              <dt>
                <Flame size={13} aria-hidden="true" /> Série
              </dt>
              <dd>
                {stats.streak}
                <small> / nejlepší {stats.bestStreak}</small>
              </dd>
            </div>
          </dl>

          {phase === 'solved' ? (
            <div className="puzzle-after">
              {themes.length > 0 ? (
                <p className="puzzle-themes">
                  Motiv: <strong>{themes.join(', ')}</strong>
                </p>
              ) : null}
              <a
                className="text-action"
                href={`https://lichess.org/training/${puzzle.id}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={14} />
                Úloha na Lichessu
              </a>
            </div>
          ) : null}

          <section className="puzzle-filters" aria-label="Výběr úloh">
            <h2>Obtížnost</h2>
            <div
              className="side-tabs puzzle-segmented"
              role="radiogroup"
              aria-label="Obtížnost úloh"
              style={{ '--i': DIFFICULTIES.indexOf(difficulty), '--n': DIFFICULTIES.length } as CSSProperties}
            >
              {DIFFICULTIES.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={difficulty === value}
                  className={cx('side-tab', difficulty === value && 'is-active')}
                  onClick={() => value !== difficulty && onDifficulty(value)}
                >
                  {DIFFICULTY_LABELS[value]}
                </button>
              ))}
            </div>

            <h2>Motiv</h2>
            <div className="puzzle-themes-grid" role="radiogroup" aria-label="Motiv úloh">
              {THEME_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  role="radio"
                  aria-checked={theme === filter.id}
                  className={cx('analysis-chip', theme === filter.id && 'is-on')}
                  onClick={() => filter.id !== theme && onTheme(filter.id)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <p className="puzzle-credit">
              Úlohy pocházejí z otevřené databáze Lichess (CC0). Rating se upravuje po každé úloze podle její obtížnosti.
            </p>
          </section>
        </div>
      </aside>
    </main>
  )
}
