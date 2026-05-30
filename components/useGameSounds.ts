import { useRef, useCallback, useEffect } from 'react'

function playTone(
  ctx: AudioContext,
  freq: number,
  type: OscillatorType,
  gainVal: number,
  startTime: number,
  duration: number,
) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.type = type
  osc.frequency.setValueAtTime(freq, startTime)
  gain.gain.setValueAtTime(gainVal, startTime)
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration)
  osc.start(startTime)
  osc.stop(startTime + duration + 0.05)
}

export function useGameSounds() {
  const ctxRef = useRef<AudioContext | null>(null)
  const bgNodesRef = useRef<{ osc: OscillatorNode; gain: GainNode }[]>([])
  const bgRunning = useRef(false)

  function getCtx(): AudioContext {
    if (!ctxRef.current) {
      ctxRef.current = new AudioContext()
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume()
    }
    return ctxRef.current
  }

  const eat = useCallback(() => {
    try {
      const ctx = getCtx()
      const t = ctx.currentTime
      playTone(ctx, 523, 'square', 0.15, t, 0.08)
      playTone(ctx, 784, 'square', 0.12, t + 0.06, 0.08)
    } catch { /* ignore */ }
  }, [])

  const bonus = useCallback(() => {
    try {
      const ctx = getCtx()
      const t = ctx.currentTime
      ;[523, 659, 784, 1047].forEach((freq, i) => {
        playTone(ctx, freq, 'square', 0.18, t + i * 0.07, 0.1)
      })
    } catch { /* ignore */ }
  }, [])

  const penalty = useCallback(() => {
    try {
      const ctx = getCtx()
      const t = ctx.currentTime
      playTone(ctx, 330, 'sawtooth', 0.15, t, 0.1)
      playTone(ctx, 247, 'sawtooth', 0.12, t + 0.1, 0.12)
    } catch { /* ignore */ }
  }, [])

  const stopBg = useCallback(() => {
    bgRunning.current = false
    bgNodesRef.current.forEach(({ osc, gain }) => {
      try {
        gain.gain.exponentialRampToValueAtTime(0.001, (ctxRef.current?.currentTime || 0) + 0.3)
        osc.stop((ctxRef.current?.currentTime || 0) + 0.35)
      } catch { /* ignore */ }
    })
    bgNodesRef.current = []
  }, [])

  const die = useCallback(() => {
    try {
      stopBg()
      const ctx = getCtx()
      const t = ctx.currentTime
      const bufSize = ctx.sampleRate * 0.4
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1
      const noise = ctx.createBufferSource()
      noise.buffer = buf
      const noiseGain = ctx.createGain()
      noiseGain.gain.setValueAtTime(0.3, t)
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4)
      noise.connect(noiseGain)
      noiseGain.connect(ctx.destination)
      noise.start(t)
      ;[440, 330, 247, 185].forEach((freq, i) => {
        playTone(ctx, freq, 'sawtooth', 0.2, t + i * 0.08, 0.15)
      })
    } catch { /* ignore */ }
  }, [stopBg])

  const startBg = useCallback(() => {
    if (bgRunning.current) return
    try {
      const ctx = getCtx()
      bgRunning.current = true

      const bassOsc = ctx.createOscillator()
      const bassGain = ctx.createGain()
      bassOsc.type = 'triangle'
      bassOsc.frequency.value = 55
      bassGain.gain.value = 0.04
      bassOsc.connect(bassGain)
      bassGain.connect(ctx.destination)
      bassOsc.start()

      const shimOsc = ctx.createOscillator()
      const shimGain = ctx.createGain()
      shimOsc.type = 'sine'
      shimOsc.frequency.value = 880
      shimGain.gain.value = 0.02
      shimOsc.connect(shimGain)
      shimGain.connect(ctx.destination)
      shimOsc.start()

      const lfo = ctx.createOscillator()
      const lfoGain = ctx.createGain()
      lfo.frequency.value = 2.5
      lfoGain.gain.value = 0.015
      lfo.connect(lfoGain)
      lfoGain.connect(shimGain.gain)
      lfo.start()

      bgNodesRef.current = [
        { osc: bassOsc, gain: bassGain },
        { osc: shimOsc, gain: shimGain },
        { osc: lfo, gain: lfoGain },
      ]
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    return () => {
      stopBg()
      ctxRef.current?.close()
    }
  }, [stopBg])

  return { eat, bonus, penalty, die, startBg, stopBg }
}