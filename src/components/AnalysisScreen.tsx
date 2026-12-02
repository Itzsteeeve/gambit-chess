import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Color, Move, PieceSymbol, Square } from 'chess.js'
import {
  ArrowUpRight,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Import,
  Microscope,
  RefreshCcw,
  RotateCcw,
  Swords,
} from 'lucide-react'
import { COLOR_LABELS, opposite } from '../game/constants'
import type { BoardThemeId } from '../game/constants'
import {
  createLine,
  currentNode,
  formatPv,
  goTo,
  legalMovesAt,
  lineMoves,
  linePgn,
  playMove,
  positionFacts,
} from '../game/analysisLine'
import type { AnalysisLine, SimpleMove } from '../game/analysisLine'
import { parseUciMove } from '../game/engineLevels'
import { DEFAULT_FEN } from '../game/handicap'
import { isPlayablePosition, parseImport } from '../game/importGame'
import { formatEval, scoreForColor, scoreToCp } from '../game/moveRating'
import { moveLabel, REASON_LABELS, resultHeadline } from '../game/notation'
import { openingName } from '../game/openings'
import type { SoundName } from '../game/soundEngine'
import { LIVE_MAX_DEPTH, useLiveAnalysis } from '../game/useLiveAnalysis'
import { cx } from '../lib/cx'
import { isBoolean, useStoredState } from '../lib/storage'
import { Board } from './Board'
import type { CaptureFx, PromotionState, SystemArrow } from './Board'
import { EvalBar } from './EvalBar'
import { IconButton } from './IconButton'
import { MoveList } from './MoveList'

/** What the analysis board opens with. A new `id` replaces whatever is on it. */
export interface AnalysisSeed {
  id: number
  startFen: string
  moves: SimpleMove[]
  /** Shown ply; the end of the line when omitted. */
  ply?: number
  orientation: Color
}

interface AnalysisScreenProps {
  seed: AnalysisSeed
  boardTheme: BoardThemeId
  showCoordinates: boolean
  animations: boolean
  onSound: (name: SoundName) => void
  onCopy: (text: string, label: string) => void
  /** Starts a game from the shown position. */
  onPlayFrom: (fen: string) => void
  /** Opens the full review of a pasted game record. */
  onReview: (text: string) => void
}

/** An empty board asks for a game right away. */
const isEmptySeed = (seed: AnalysisSeed) => seed.moves.length === 0 && seed.startFen === DEFAULT_FEN

function soundFor(move: Move): SoundName {
  if (move.san.includes('#') || move.san.includes('+')) return 'check'
  if (move.promotion) return 'promote'
  if (move.isKingsideCastle() || move.isQueensideCastle()) return 'castle'
  return move.captured ? 'capture' : 'move'
}

/** "Rozbor" board: both sides move, Stockfish shows its three best lines. */
export function AnalysisScreen({
  seed,
  boardTheme,
  showCoordinates,
  animations,
  onSound,
  onCopy,
  onPlayFrom,
  onReview,
}: AnalysisScreenProps) {
  const [line, setLine] = useState<AnalysisLine>(() => createLine(seed.startFen, seed.moves, seed.ply))
  const [orientation, setOrientation] = useState<Color>(seed.orientation)
  /** Bumped when a new line is loaded, so the board does not animate the jump. */
  const [boardKey, setBoardKey] = useState(seed.id)
  const [selected, setSelected] = useState<Square | null>(null)
  const [promotion, setPromotion] = useState<PromotionState | null>(null)
  const [captureFx, setCaptureFx] = useState<CaptureFx | null>(null)
  const [loadOpen, setLoadOpen] = useState(() => isEmptySeed(seed))
  const [loadText, setLoadText] = useState('')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [engineOn, setEngineOn] = useStoredState('gambit.analysis-engine', true, isBoolean)
  const [showArrows, setShowArrows] = useStoredState('gambit.analysis-arrows', true, isBoolean)
  const captureId = useRef(0)

  // A new seed (e.g. "Otevřít v analýze" again) replaces the board.
  const seedRef = useRef(seed.id)
  useEffect(() => {
    if (seedRef.current === seed.id) return
    seedRef.current = seed.id
    setLine(createLine(seed.startFen, seed.moves, seed.ply))
    setOrientation(seed.orientation)
    setBoardKey((value) => value + 1)
    setSelected(null)
    setPromotion(null)
    setLoadOpen(isEmptySeed(seed))
  }, [seed])

  const node = currentNode(line)
  const facts = useMemo(() => positionFacts(node), [node])
  const moves = useMemo(() => lineMoves(line), [line])
  const standardStart = line.nodes[0].fen === DEFAULT_FEN
  const live = useLiveAnalysis(node.fen, { enabled: engineOn })
  const analysis = live.analysis

  const legalTargets = useMemo(
    () =>
      selected
        ? legalMovesAt(node.fen, selected).map((move) => ({ square: move.to, capture: Boolean(move.captured) }))
        : [],
    [node.fen, selected],
  )

  const apply = useCallback(
    (next: AnalysisLine, move: Move | null) => {
      setLine(next)
      setSelected(null)
      setPromotion(null)
      if (move) onSound(soundFor(move))
    },
    [onSound],
  )

  const play = useCallback(
    (from: Square, to: Square, promotionType?: PieceSymbol) => {
      const result = playMove(line, from, to, promotionType)
      setSelected(null)
      setPromotion(null)
      if (!result) {
        onSound('illegal')
        return
      }
      if (result.captured) {
        captureId.current += 1
        setCaptureFx({ id: captureId.current, piece: result.captured, square: result.captured.square })
      }
      setLoadOpen(false)
      apply(result.line, result.move)
    },
    [apply, line, onSound],
  )

  const tryMove = (from: Square, to: Square) => {
    const candidates = legalMovesAt(node.fen, from).filter((move) => move.to === to)
    if (candidates.length === 0) {
      setSelected(null)
      return
    }
    const options = candidates.flatMap((move) => (move.promotion ? [move.promotion] : []))
    if (options.length > 0) {
      setSelected(from)
      setPromotion({ from, to, color: facts.turn, options })
      return
    }
    play(from, to)
  }

  const tap = (square: Square, wasSelected: boolean) => {
    if (promotion) return
    if (wasSelected) {
      setSelected(null)
      return
    }
    if (selected && legalTargets.some((target) => target.square === square)) {
      tryMove(selected, square)
      return
    }
    const own = node.pieces.some((piece) => piece.square === square && piece.color === facts.turn)
    setSelected(own ? square : null)
  }

  const playUci = (uci: string | undefined) => {
    const parsed = uci ? parseUciMove(uci) : null
    if (parsed) play(parsed.from as Square, parsed.to as Square, parsed.promotion as PieceSymbol | undefined)
  }

  const navigate = useCallback(
    (ply: number) => {
      const next = goTo(line, ply)
      if (next === line) return
      // Stepping forward sounds like the move; jumping and going back stay quiet.
      apply(next, ply === line.ply + 1 ? (next.nodes[next.ply].move ?? null) : null)
    },
    [apply, line],
  )

  // Arrow keys browse, F flips. Dialogs and text fields keep their keys.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return
      if (document.querySelector('[role="dialog"]')) return
      const moves: Record<string, number> = {
        ArrowLeft: line.ply - 1,
        ArrowRight: line.ply + 1,
        Home: 0,
        End: line.nodes.length - 1,
      }
      if (event.key in moves) {
        event.preventDefault()
        navigate(moves[event.key])
      } else if (event.key === 'f' || event.key === 'F') {
        event.preventDefault()
        setOrientation((value) => opposite(value))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [line.nodes.length, line.ply, navigate])

  /** A game gets its full review; a position goes on this board. */
  const loadFromText = (text: string) => {
    const result = parseImport(text)
    if (result.kind === 'error') {
      setLoadError(result.message)
      return
    }
    if (result.kind === 'game') {
      onReview(text)
      return
    }
    const next = createLine(result.fen)
    setLine(next)
    setOrientation(positionFacts(currentNode(next)).turn)
    setBoardKey((value) => value + 1)
    setSelected(null)
    setPromotion(null)
    setLoadError(null)
    setLoadText('')
    setLoadOpen(false)
    onSound('ui')
  }

  const resetBoard = () => {
    setLine(createLine())
    setOrientation('w')
    setBoardKey((value) => value + 1)
    setSelected(null)
    setPromotion(null)
    setLoadOpen(false)
  }

  // Lines, scores from White's point of view.
  const engineLines = (analysis?.lines ?? [])
    .filter((engineLine) => engineLine.pv.length > 0)
    .map((engineLine) => {
      const white = scoreForColor(engineLine.score, facts.turn, 'w')
      return { ...engineLine, white, ...formatPv(node.fen, engineLine.pv, 10) }
    })
  const topScore = analysis?.lines[0] ? scoreForColor(analysis.lines[0].score, facts.turn, 'w') : null

  const systemArrows: SystemArrow[] = []
  if (showArrows && engineOn) {
    engineLines.slice(0, 2).forEach((engineLine, index) => {
      const parsed = parseUciMove(engineLine.pv[0])
      if (parsed) {
        systemArrows.push({ from: parsed.from as Square, to: parsed.to as Square, kind: index === 0 ? 'best' : 'hint' })
      }
    })
  }

  const shownMove = node.move
  const status = facts.outcome
    ? `${resultHeadline(facts.outcome)} · ${REASON_LABELS[facts.outcome.reason]}`
    : `${shownMove ? moveLabel(shownMove) : 'Výchozí pozice'} · na tahu ${COLOR_LABELS[facts.turn].toLowerCase()}`
  const opening = standardStart
    ? (openingName(moves, line.ply) ?? (line.ply === 0 ? 'Zahájení se ukáže po prvním tahu' : 'Zahájení bez názvu'))
    : undefined
  const last = line.nodes.length - 1
  const depth = analysis?.depth ?? 0

  return (
    <main className="app-main analysis-screen">
      <section className="play-stage" aria-label="Analytická deska">
        <div className="board-column">
          <p className="training-strip">
            <span className={cx('side-dot', facts.turn === 'w' ? 'side-dot--white' : 'side-dot--black')} aria-hidden="true" />
            {facts.outcome ? resultHeadline(facts.outcome) : `Na tahu ${COLOR_LABELS[facts.turn].toLowerCase()}`}
            {topScore && engineOn ? <strong className="analysis-strip-eval">{formatEval(topScore)}</strong> : null}
          </p>
          <div className="board-area">
            <EvalBar score={engineOn ? topScore : null} orientation={orientation} showAnalysis={engineOn} />
            <Board
              pieces={node.pieces}
              turn={facts.turn}
              orientation={orientation}
              selected={selected}
              legalTargets={legalTargets}
              lastMove={shownMove}
              undoneMove={line.nodes[line.ply + 1]?.move ?? null}
              checkSquare={facts.checkSquare}
              outcome={null}
              promotion={promotion}
              captureFx={captureFx}
              moveCount={line.ply}
              gameNumber={boardKey}
              boardTheme={boardTheme}
              showCoordinates={showCoordinates}
              animations={animations}
              movableColor={facts.turn}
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
          <div className="board-toolbar" role="toolbar" aria-label="Ovládání analýzy">
            <div className="toolbar-group">
              <IconButton label="Na začátek (Home)" onClick={() => navigate(0)} disabled={line.ply === 0} tooltipPosition="top">
                <ChevronFirst size={18} />
              </IconButton>
              <IconButton
                label="Předchozí tah (←)"
                onClick={() => navigate(line.ply - 1)}
                disabled={line.ply === 0}
                tooltipPosition="top"
              >
                <ChevronLeft size={18} />
              </IconButton>
              <IconButton
                label="Další tah (→)"
                onClick={() => navigate(line.ply + 1)}
                disabled={line.ply >= last}
                tooltipPosition="top"
              >
                <ChevronRight size={18} />
              </IconButton>
              <IconButton label="Na konec (End)" onClick={() => navigate(last)} disabled={line.ply >= last} tooltipPosition="top">
                <ChevronLast size={18} />
              </IconButton>
            </div>
            <div className="toolbar-group">
              <IconButton label="Otočit desku (F)" onClick={() => setOrientation((value) => opposite(value))} tooltipPosition="top">
                <RefreshCcw size={17} />
              </IconButton>
              <IconButton
                label={showArrows ? 'Skrýt šipky Stockfishe' : 'Ukázat šipky Stockfishe'}
                onClick={() => setShowArrows((value) => !value)}
                active={showArrows}
                disabled={!engineOn}
                tooltipPosition="top"
              >
                <ArrowUpRight size={17} />
              </IconButton>
            </div>
            {isPlayablePosition(node.fen) && !facts.outcome ? (
              <button
                type="button"
                className="toolbar-result-button training-next"
                onClick={() => onPlayFrom(node.fen)}
                aria-label="Hrát odsud"
              >
                <Swords size={16} />
                <span>Hrát odsud</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <aside className="side-panel" aria-label="Analýza">
        <div className="side-panel-inner">
          <header className="training-head analysis-head">
            <h1>
              <Microscope size={17} aria-hidden="true" />
              Analýza
            </h1>
            <div className="analysis-head-actions">
              <button
                type="button"
                className={cx('analysis-chip', engineOn && 'is-on')}
                onClick={() => setEngineOn((value) => !value)}
                aria-pressed={engineOn}
              >
                <Cpu size={14} aria-hidden="true" />
                Stockfish {engineOn ? 'zapnutý' : 'vypnutý'}
              </button>
            </div>
          </header>

          {engineOn ? (
            <section className="engine-lines" aria-label="Nejlepší varianty" aria-busy={live.searching}>
              <div className="engine-lines-meta">
                {live.status === 'error' ? (
                  <>
                    <span>Stockfish neodpovídá.</span>
                    <button type="button" className="text-action" onClick={live.retry}>
                      <RotateCcw size={13} />
                      Zkusit znovu
                    </button>
                  </>
                ) : live.status === 'loading' ? (
                  <span>Načítám Stockfish…</span>
                ) : facts.outcome ? (
                  <span>Partie v této pozici skončila.</span>
                ) : (
                  <>
                    <span>
                      Hloubka {depth || '…'}
                      {live.searching ? ` / ${LIVE_MAX_DEPTH}` : ''}
                    </span>
                    <span
                      className={cx('engine-depth', live.searching && 'is-searching')}
                      style={{ '--depth': Math.min(1, depth / LIVE_MAX_DEPTH) } as CSSProperties}
                      aria-hidden="true"
                    />
                  </>
                )}
              </div>
              {!facts.outcome ? (
                <ol className="engine-line-list">
                  {engineLines.length === 0
                    ? [0, 1, 2].map((index) => (
                        <li key={index}>
                          <span className="engine-line is-placeholder" aria-hidden="true">
                            <span className="engine-line-eval">…</span>
                            <span className="engine-line-pv" />
                          </span>
                        </li>
                      ))
                    : engineLines.map((engineLine) => {
                        const favours = scoreToCp(engineLine.white) >= 0 ? 'w' : 'b'
                        return (
                          <li key={engineLine.multipv}>
                            <button
                              type="button"
                              className="engine-line"
                              onClick={() => playUci(engineLine.pv[0])}
                              title={`Zahrát ${engineLine.sans[0] ?? ''}`}
                            >
                              <span className={cx('engine-line-eval', `engine-line-eval--${favours}`)}>
                                {formatEval(engineLine.white)}
                              </span>
                              <span className="engine-line-pv">{engineLine.text}</span>
                            </button>
                          </li>
                        )
                      })}
                </ol>
              ) : null}
            </section>
          ) : null}

          {loadOpen ? (
            <form
              className="analysis-load"
              onSubmit={(event) => {
                event.preventDefault()
                loadFromText(loadText)
              }}
            >
              <label htmlFor="analysis-load-text">Vlož PGN z chess.com (Sdílet → PGN) nebo FEN</label>
              <textarea
                id="analysis-load-text"
                value={loadText}
                onChange={(event) => {
                  setLoadText(event.target.value)
                  setLoadError(null)
                }}
                onPaste={(event) => {
                  // A whole game or position pasted into the empty field needs no further click.
                  const pasted = event.clipboardData.getData('text/plain')
                  if (loadText.trim() || parseImport(pasted).kind === 'error') return
                  event.preventDefault()
                  loadFromText(pasted)
                }}
                rows={4}
                spellCheck={false}
                placeholder={'[Event "Live Chess"]\n[Site "Chess.com"]\n…\n1. e4 e5 2. Nf3 Nc6 …'}
                // On a touch screen the keyboard would cover the board.
                autoFocus={window.matchMedia('(pointer: fine)').matches}
              />
              {loadError ? (
                <p className="analysis-load-error" role="alert">
                  {loadError}
                </p>
              ) : null}
              <div className="analysis-load-actions">
                <button type="button" className="text-action" onClick={resetBoard}>
                  Výchozí pozice
                </button>
                <div className="footer-spacer" />
                <button type="button" className="button button--ghost" onClick={() => setLoadOpen(false)}>
                  Zrušit
                </button>
                <button type="submit" className="button button--primary" disabled={!loadText.trim()}>
                  <Import size={15} />
                  Rozebrat
                </button>
              </div>
            </form>
          ) : null}

          <MoveList
            history={moves}
            turn={facts.turn}
            outcome={null}
            isCheck={Boolean(facts.checkSquare)}
            opening={opening}
            customStart={!standardStart}
            viewPly={line.ply}
            onSelectPly={navigate}
            reviewStatus={status}
            onCopyPgn={() => onCopy(linePgn(line), 'PGN')}
            onCopyFen={() => onCopy(node.fen, 'FEN')}
            onImport={() => {
              setLoadOpen((value) => !value)
              setLoadError(null)
            }}
          />
        </div>
      </aside>
    </main>
  )
}
