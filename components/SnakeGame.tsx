'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

const GRID = 20
const CELL = 20
const WIDTH = GRID * CELL
const HEIGHT = GRID * CELL
const SPEEDS: Record<string, number> = { '1': 150, '2': 130, '3': 110 }

type Point = { x: number; y: number }
type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'

export default function SnakeGame({ arenaId }: { arenaId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const router = useRouter()
  const [phase, setPhase] = useState<'countdown' | 'playing' | 'dead'>('countdown')
  const [countdown, setCountdown] = useState(3)
  const [score, setScore] = useState(0)
  const [highScore, setHighScore] = useState(0)

  const snake = useRef<Point[]>([{ x: 10, y: 10 }])
  const dir = useRef<Dir>('RIGHT')
  const nextDir = useRef<Dir>('RIGHT')
  const food = useRef<Point>({ x: 5, y: 5 })
  const gameLoop = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scoreRef = useRef(0)
  const alive = useRef(false)

  function spawnFood() {
    let pos: Point
    do {
      pos = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID),
      }
    } while (snake.current.some(s => s.x === pos.x && s.y === pos.y))
    food.current = pos
  }

  function draw() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Background
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)

    // Grid dots
    ctx.fillStyle = '#0a1a0a'
    for (let x = 0; x < GRID; x++) {
      for (let y = 0; y < GRID; y++) {
        ctx.fillRect(x * CELL + CELL / 2 - 1, y * CELL + CELL / 2 - 1, 2, 2)
      }
    }

    // Food
    ctx.fillStyle = '#ff4444'
    ctx.shadowColor = '#ff4444'
    ctx.shadowBlur = 10
    ctx.fillRect(
      food.current.x * CELL + 3,
      food.current.y * CELL + 3,
      CELL - 6,
      CELL - 6
    )
    ctx.shadowBlur = 0

    // Snake
    snake.current.forEach((seg, i) => {
      const isHead = i === 0
      ctx.fillStyle = isHead ? '#00ff41' : '#00aa2a'
      ctx.shadowColor = isHead ? '#00ff41' : 'transparent'
      ctx.shadowBlur = isHead ? 8 : 0
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2)
    })
    ctx.shadowBlur = 0

    // Border
    ctx.strokeStyle = '#00ff41'
    ctx.lineWidth = 1
    ctx.strokeRect(0, 0, WIDTH, HEIGHT)
  }

  function step() {
    if (!alive.current) return
    dir.current = nextDir.current

    const head = snake.current[0]
    const newHead: Point = {
      x: head.x + (dir.current === 'RIGHT' ? 1 : dir.current === 'LEFT' ? -1 : 0),
      y: head.y + (dir.current === 'DOWN' ? 1 : dir.current === 'UP' ? -1 : 0),
    }

    // Wall collision
    if (newHead.x < 0 || newHead.x >= GRID || newHead.y < 0 || newHead.y >= GRID) {
      endGame(); return
    }

    // Self collision
    if (snake.current.some(s => s.x === newHead.x && s.y === newHead.y)) {
      endGame(); return
    }

    snake.current = [newHead, ...snake.current]

    if (newHead.x === food.current.x && newHead.y === food.current.y) {
      scoreRef.current += 1
      setScore(scoreRef.current)
      spawnFood()
    } else {
      snake.current.pop()
    }

    draw()
    gameLoop.current = setTimeout(step, SPEEDS[arenaId] || 150)
  }

  async function endGame() {
    alive.current = false
    if (gameLoop.current) clearTimeout(gameLoop.current)
    setHighScore(prev => Math.max(prev, scoreRef.current))
    setPhase('dead')
    draw()

    // Save score to Supabase
    try {
      await supabase.from('matches').insert({
        wallet_address: 'guest_' + Math.random().toString(36).substring(2, 8),
        username: 'PLAYER',
        arena_id: parseInt(arenaId),
        score: scoreRef.current,
      })
      console.log('Score saved!')
    } catch (err) {
      console.log('Score save failed:', err)
    }
  }

  function startGame() {
    snake.current = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]
    dir.current = 'RIGHT'
    nextDir.current = 'RIGHT'
    scoreRef.current = 0
    setScore(0)
    spawnFood()
    alive.current = true
    setPhase('playing')
    draw()
    gameLoop.current = setTimeout(step, SPEEDS[arenaId] || 150)
  }

  // Countdown
  useEffect(() => {
    if (phase !== 'countdown') return
    if (countdown === 0) { startGame(); return }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, countdown])

  // Keyboard controls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase !== 'playing') return
      const map: Record<string, Dir> = {
        ArrowUp: 'UP', ArrowDown: 'DOWN',
        ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
        w: 'UP', s: 'DOWN', a: 'LEFT', d: 'RIGHT',
        W: 'UP', S: 'DOWN', A: 'LEFT', D: 'RIGHT',
      }
      const newDir = map[e.key]
      if (!newDir) return
      const opposite: Record<Dir, Dir> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' }
      if (newDir !== opposite[dir.current]) nextDir.current = newDir
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

  // Initial draw
  useEffect(() => {
    draw()
    return () => { if (gameLoop.current) clearTimeout(gameLoop.current) }
  }, [])

  return (
    <div className="flex flex-col items-center gap-4 font-mono">
      {/* Score bar */}
      <div className="flex gap-8 text-sm tracking-widest">
        <span>SCORE: <span className="text-green-300 font-bold">{score}</span></span>
        <span>BEST: <span className="text-green-300 font-bold">{highScore}</span></span>
      </div>

      {/* Canvas wrapper */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className="border border-green-800"
        />

        {/* Countdown overlay */}
        {phase === 'countdown' && (
          <div className="absolute inset-0 bg-black bg-opacity-80 flex flex-col items-center justify-center">
            <p className="text-green-600 text-xs tracking-widest mb-4">GET READY</p>
            <p className="text-green-400 text-7xl font-bold animate-pulse">
              {countdown === 0 ? 'GO!' : countdown}
            </p>
          </div>
        )}

        {/* Game over overlay */}
        {phase === 'dead' && (
          <div className="absolute inset-0 bg-black bg-opacity-90 flex flex-col items-center justify-center gap-4">
            <p className="text-red-500 text-2xl font-bold tracking-widest">GAME OVER</p>
            <p className="text-green-400 text-lg">SCORE: {score}</p>
            <div className="flex gap-4 mt-4">
              <button
                onClick={() => { setCountdown(3); setPhase('countdown') }}
                className="border border-green-400 text-green-400 px-6 py-2 text-sm tracking-widest hover:bg-green-400 hover:text-black transition-all"
              >
                ▶ RETRY
              </button>
              <button
                onClick={() => router.push('/')}
                className="border border-green-800 text-green-700 px-6 py-2 text-sm tracking-widest hover:border-green-600 hover:text-green-400 transition-all"
              >
                ← MENU
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile controls */}
      <div className="grid grid-cols-3 gap-2 mt-2">
        {[
          { label: '▲', dir: 'UP', col: 'col-start-2' },
          { label: '◄', dir: 'LEFT', col: 'col-start-1' },
          { label: '▼', dir: 'DOWN', col: 'col-start-2' },
          { label: '►', dir: 'RIGHT', col: 'col-start-3' },
        ].map(btn => (
          <button
            key={btn.dir}
            onPointerDown={() => {
              if (phase !== 'playing') return
              const opposite: Record<string, string> = { UP: 'DOWN', DOWN: 'UP', LEFT: 'RIGHT', RIGHT: 'LEFT' }
              if (btn.dir !== opposite[dir.current]) nextDir.current = btn.dir as Dir
            }}
            className={`${btn.col} border border-green-800 text-green-600 w-12 h-12 flex items-center justify-center hover:border-green-400 hover:text-green-400 active:bg-green-900 transition-all`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <p className="text-green-900 text-xs tracking-widest mt-2">
        WASD / ARROW KEYS TO MOVE
      </p>
    </div>
  )
}