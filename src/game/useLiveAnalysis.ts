import { useCallback, useEffect, useRef, useState } from 'react'
import type { EngineStatus } from './useStockfish'
import { terminalAnalysis } from './moveRating'
import type { EngineAnalysis } from './uciEngine'
import { UciEngine, isEngineCancellation } from './uciEngine'

/** Each step publishes its lines, so the panel fills in quickly and then sharpens. */
export const LIVE_DEPTHS = [10, 14, 18, 22] as const
export const LIVE_MAX_DEPTH = LIVE_DEPTHS[LIVE_DEPTHS.length - 1]

interface LiveState {
  fen: string
  analysis: EngineAnalysis | null
  /** The deepest step has finished (or the position has no moves). */
  done: boolean
}

/**
 * Its own worker for the analysis board: analyses the shown position with
 * several lines and ever deeper, and starts over whenever the position changes.
 */
export function useLiveAnalysis(fen: string, { enabled = true, lines = 3 }: { enabled?: boolean; lines?: number } = {}) {
  const engineRef = useRef<UciEngine | null>(null)
  const [status, setStatus] = useState<EngineStatus>(enabled ? 'loading' : 'idle')
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<LiveState>({ fen: '', analysis: null, done: false })

  useEffect(() => {
    if (!enabled) {
      setStatus('idle')
      return
    }
    let cancelled = false
    const engine = new UciEngine()
    engineRef.current = engine
    setStatus('loading')
    engine
      .init()
      .then(() => {
        if (!cancelled) setStatus('ready')
      })
      .catch((reason: unknown) => {
        if (!cancelled && !isEngineCancellation(reason)) setStatus('error')
      })
    return () => {
      cancelled = true
      engine.dispose()
      if (engineRef.current === engine) engineRef.current = null
    }
  }, [enabled, attempt])

  useEffect(() => {
    const engine = engineRef.current
    if (status !== 'ready' || !engine || !fen) return

    const finished = terminalAnalysis(fen)
    if (finished) {
      setState({ fen, analysis: finished, done: true })
      return
    }

    setState({ fen, analysis: null, done: false })
    const controller = new AbortController()
    void (async () => {
      for (const depth of LIVE_DEPTHS) {
        let result: EngineAnalysis
        try {
          result = await engine.analyze(fen, { depth, multipv: lines, signal: controller.signal, timeoutMs: 60_000 })
        } catch (reason) {
          if (controller.signal.aborted || isEngineCancellation(reason)) return
          // A deep step that times out keeps the lines found so far.
          setState((previous) => (previous.fen === fen ? { ...previous, done: true } : previous))
          if (engineRef.current === engine && depth === LIVE_DEPTHS[0]) setStatus('error')
          return
        }
        if (controller.signal.aborted) return
        setState({ fen, analysis: result, done: depth === LIVE_MAX_DEPTH })
      }
    })()
    return () => controller.abort()
  }, [fen, lines, status])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  const current = state.fen === fen ? state : { fen, analysis: null, done: false }
  return {
    status,
    analysis: current.analysis,
    searching: status === 'ready' && !current.done,
    retry,
  }
}
