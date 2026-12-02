import {
  ArrowDownUp,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  CircleAlert,
  CornerDownLeft,
  Microscope,
  Swords,
  Trophy,
} from 'lucide-react'
import type { MoveRating } from '../game/moveRating'
import { MOVE_RATING_META } from '../game/moveRating'
import { IconButton } from './IconButton'
import { MoveRatingBadge } from './MoveRatingBadge'

interface ReviewBarProps {
  ply: number
  total: number
  /** e.g. "12… Nf6"; null at the start position. */
  moveLabel: string | null
  rating?: MoveRating | null
  /** Engine's best move in the shown position, as SAN. */
  bestSan?: string | null
  gameOver: boolean
  onNavigate: (ply: number) => void
  onExit: () => void
  onFlip: () => void
  /** Opens the result card; replaces the exit once the game is over. */
  onShowResult: () => void
  /** The main action for an imported game, in place of the summary or exit button. */
  nextMoment?: { label: string; onClick: () => void }
  onNextMistake?: () => void
  /** Starts a new game from the shown position; absent when it cannot be played. */
  onPlayFrom?: () => void
  /** Opens the game on the analysis board at the shown position. */
  onAnalyze?: () => void
}

/** Replaces the board toolbar while a past position is shown. */
export function ReviewBar({
  ply,
  total,
  moveLabel,
  rating,
  bestSan,
  gameOver,
  onNavigate,
  onExit,
  onFlip,
  onShowResult,
  nextMoment,
  onNextMistake,
  onPlayFrom,
  onAnalyze,
}: ReviewBarProps) {
  return (
    <div className="board-toolbar review-bar" role="toolbar" aria-label="Procházení partie">
      <div className="toolbar-group">
        <IconButton label="Na začátek (Home)" onClick={() => onNavigate(0)} disabled={ply === 0} tooltipPosition="top">
          <ChevronFirst size={18} />
        </IconButton>
        <IconButton label="Předchozí tah (←)" onClick={() => onNavigate(ply - 1)} disabled={ply === 0} tooltipPosition="top">
          <ChevronLeft size={18} />
        </IconButton>
        <IconButton
          label="Další tah (→)"
          onClick={() => onNavigate(ply + 1)}
          disabled={ply >= total}
          tooltipPosition="top"
        >
          <ChevronRight size={18} />
        </IconButton>
        <IconButton label="Na konec (End)" onClick={() => onNavigate(total)} disabled={ply >= total} tooltipPosition="top">
          <ChevronLast size={18} />
        </IconButton>
      </div>
      {gameOver ? (
        <IconButton label="Otočit desku (F)" onClick={onFlip} tooltipPosition="top">
          <ArrowDownUp size={18} />
        </IconButton>
      ) : null}

      <div className="review-bar-status" aria-live="polite">
        {rating ? <MoveRatingBadge rating={rating} size="xs" /> : null}
        <span className="review-bar-move">{moveLabel ?? 'Výchozí pozice'}</span>
        {rating ? <span className="review-bar-rating">{MOVE_RATING_META[rating].label}</span> : null}
        {bestSan ? <span className="review-bar-best">{gameOver ? 'Lepší' : 'Nejlepší'}: {bestSan}</span> : null}
      </div>

      {onNextMistake ? (
        <button type="button" className="toolbar-text-button" onClick={onNextMistake} aria-label="Další chyba">
          <CircleAlert size={17} />
          <span>Další chyba</span>
        </button>
      ) : null}
      {onAnalyze ? (
        <button type="button" className="toolbar-text-button" onClick={onAnalyze} aria-label="Otevřít v analýze">
          <Microscope size={17} />
          <span>Analýza</span>
        </button>
      ) : null}
      {onPlayFrom ? (
        <button type="button" className="toolbar-text-button" onClick={onPlayFrom} aria-label="Hrát odsud">
          <Swords size={17} />
          <span>Hrát odsud</span>
        </button>
      ) : null}
      {nextMoment ? (
        <button type="button" className="toolbar-result-button review-bar-key" onClick={nextMoment.onClick}>
          <span>{nextMoment.label}</span>
          <ChevronsRight size={16} aria-hidden="true" />
        </button>
      ) : (
        <button
          type="button"
          className="toolbar-result-button review-bar-exit"
          onClick={gameOver ? onShowResult : onExit}
          aria-label={gameOver ? 'Zobrazit souhrn rozboru' : 'Zpět do hry'}
        >
          {gameOver ? <Trophy size={16} /> : <CornerDownLeft size={16} />}
          <span>{gameOver ? 'Souhrn' : 'Zpět do hry'}</span>
        </button>
      )}
    </div>
  )
}
