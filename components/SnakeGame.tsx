'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useGameSounds } from '@/components/useGameSounds'

const ARENA_CONFIG = {
  '1': {
    speed: 180,
    gridColor: '#0a1a0a',
    headColor: '#00ff41',
    bodyColor: '#00aa2a',
    borderColor: '#cd7f32',
    foodExpiry: null as number | null,
    obstacles: 0,
    specialFoodChance: 0,
    growExtra: 0,
    label: 'BRONZE',
    tip: 'LEARN THE BASICS',
  },
  '2': {
    speed: 110,
    gridColor: '#0a0a1a',
    headColor: '#00cfff',
    bodyColor: '#0088aa',
    borderColor: '#C0C0C0',
    foodExpiry: 10000 as number | null,
    obstacles: 8,
    specialFoodChance: 0.4,
    growExtra: 1,
    label: 'SILVER',
    tip: 'STAY SHARP.',
  },
  '3': {
    speed: 65,
    gridColor: '#1a1000',
    headColor: '#FFD700',
    bodyColor: '#aa8800',
    borderColor: '#FFD700',
    foodExpiry: 6000 as number | null,
    obstacles: 14,
    specialFoodChance: 0.6,
    growExtra: 2,
    label: 'GOLD',
    tip: 'YOU WILL DIE.',
  },
}

// ─── Prize pool config — 1 CRC entry fee, mirrors page.tsx ──────────────────
const ARENA_POOL = {
  '1': { fee: 1, rakePct: 10, top10Pct: 70 },
  '2': { fee: 1, rakePct: 8,  top10Pct: 75 },
  '3': { fee: 1, rakePct: 5,  top10Pct: 80 },
}

const GRID = 20
const CELL = 20
const WIDTH = GRID * CELL
const HEIGHT = GRID * CELL

type Point = { x: number; y: number }
type Dir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'
type FoodType = 'normal' | 'bonus' | 'penalty'

interface FoodItem {
  pos: Point
  type: FoodType
  spawnTime: number
}

interface Obstacle {
  x: number
  y: number
  moving?: boolean
  dx?: number
  dy?: number
}

export default function SnakeGame({ arenaId }: { arenaId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const router = useRouter()
  const config = ARENA_CONFIG[arenaId as keyof typeof ARENA_CONFIG] || ARENA_CONFIG['1']
  const poolCfg = ARENA_POOL[arenaId as keyof typeof ARENA_POOL] || ARENA_POOL['1']
  const sounds = useGameSounds()

  const [phase, setPhase] = useState<'countdown' | 'playing' | 'dead'>('countdown')
  const [countdown, setCountdown] = useState(3)
  const [score, setScore] = useState(0)
  const [highScore, setHighScore] = useState(0)
  const [foodTimeLeft, setFoodTimeLeft] = useState<number | null>(null)

  // ── Prize pool state ──────────────────────────────────────────────────────
  const [gamesPlayed, setGamesPlayed]   = useState(0)
  const [totalCrcPaid, setTotalCrcPaid] = useState(0)
  const [livePool, setLivePool]         = useState<number | null>(null)
  const gamesRef = useRef(0)

  const snake = useRef<Point[]>([{ x: 10, y: 10 }])
  const dir = useRef<Dir>('RIGHT')
  const nextDir = useRef<Dir>('RIGHT')
  const food = useRef<FoodItem>({ pos: { x: 5, y: 5 }, type: 'normal', spawnTime: Date.now() })
  const obstaclesRef = useRef<Obstacle[]>([])
  const hazardZones = useRef<Point[]>([])
  const gameLoop = useRef<ReturnType<typeof setTimeout> | null>(null)
  const animFrame = useRef<number | null>(null)
  const foodTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const scoreRef = useRef(0)
  const alive = useRef(false)
  const tickRef = useRef(0)

  // ── Fetch live prize pool from Supabase ───────────────────────────────────
  async function fetchLivePool() {
    try {
      const { count } = await supabase
        .from('matches')
        .select('*', { count: 'exact', head: true })
        .eq('arena_id', parseInt(arenaId))
      if (count !== null) {
        const gross = count * poolCfg.fee
        const rake  = Math.round(gross * poolCfg.rakePct / 100)
        const net   = gross - rake
        const top10 = Math.round(net * poolCfg.top10Pct / 100)
        setLivePool(top10)
      }
    } catch {
      // non-critical — pool display fails silently
    }
  }

  function spawnFood() {
    if (foodTimer.current) clearTimeout(foodTimer.current)
    let pos: Point = { x: 0, y: 0 }
    let attempts = 0
    do {
      pos = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID),
      }
      attempts++
      if (attempts > 300) break
    } while (
      snake.current.some(s => s.x === pos.x && s.y === pos.y) ||
      obstaclesRef.current.some(o => o.x === pos.x && o.y === pos.y)
    )

    let type: FoodType = 'normal'
    const rand = Math.random()
    if (config.specialFoodChance > 0) {
      if (rand < config.specialFoodChance * 0.6) type = 'bonus'
      else if (rand < config.specialFoodChance) type = 'penalty'
    }

    food.current = { pos, type, spawnTime: Date.now() }

    if (config.foodExpiry) {
      foodTimer.current = setTimeout(() => {
        if (alive.current) spawnFood()
      }, config.foodExpiry)
    }
  }

  function spawnObstacles() {
    if (config.obstacles === 0) return
    const obs: Obstacle[] = []
    let attempts = 0
    while (obs.length < config.obstacles && attempts < 500) {
      attempts++
      const x = Math.floor(Math.random() * GRID)
      const y = Math.floor(Math.random() * GRID)
      if (Math.abs(x - 10) < 3 && Math.abs(y - 10) < 3) continue
      if (obs.some(o => o.x === x && o.y === y)) continue
      const moving = arenaId === '3' && obs.length < 3
      obs.push({
        x, y, moving,
        dx: moving ? (Math.random() > 0.5 ? 1 : -1) : 0,
        dy: 0,
      })
    }
    obstaclesRef.current = obs
  }

  function spawnHazards() {
    if (arenaId !== '3') return
    const zones: Point[] = []
    for (let i = 0; i < 4; i++) {
      zones.push({
        x: Math.floor(Math.random() * (GRID - 2)),
        y: Math.floor(Math.random() * (GRID - 2)),
      })
    }
    hazardZones.current = zones
  }

  function draw() {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, WIDTH, HEIGHT)

    ctx.fillStyle = config.gridColor
    for (let x = 0; x < GRID; x++) {
      for (let y = 0; y < GRID; y++) {
        ctx.fillRect(x * CELL + CELL / 2 - 1, y * CELL + CELL / 2 - 1, 2, 2)
      }
    }

    // Hazard zones
    hazardZones.current.forEach(hz => {
      ctx.fillStyle = 'rgba(255, 50, 0, 0.15)'
      ctx.fillRect(hz.x * CELL, hz.y * CELL, CELL * 2, CELL * 2)
      ctx.strokeStyle = 'rgba(255, 50, 0, 0.4)'
      ctx.lineWidth = 1
      ctx.strokeRect(hz.x * CELL, hz.y * CELL, CELL * 2, CELL * 2)
    })

    // Obstacles
    obstaclesRef.current.forEach(obs => {
      ctx.fillStyle = obs.moving ? '#ff6600' : '#444444'
      ctx.shadowColor = obs.moving ? '#ff6600' : 'transparent'
      ctx.shadowBlur = obs.moving ? 8 : 0
      ctx.fillRect(obs.x * CELL + 1, obs.y * CELL + 1, CELL - 2, CELL - 2)
      ctx.strokeStyle = obs.moving ? '#ffaa00' : '#666666'
      ctx.lineWidth = 1
      ctx.shadowBlur = 0
      ctx.beginPath()
      ctx.moveTo(obs.x * CELL + 4, obs.y * CELL + 4)
      ctx.lineTo(obs.x * CELL + CELL - 4, obs.y * CELL + CELL - 4)
      ctx.moveTo(obs.x * CELL + CELL - 4, obs.y * CELL + 4)
      ctx.lineTo(obs.x * CELL + 4, obs.y * CELL + CELL - 4)
      ctx.stroke()
    })

    // Food
    const now = Date.now()
    const blink = Math.floor(now / 300) % 2 === 0
    let urgency = 0
    if (config.foodExpiry) {
      urgency = Math.min((now - food.current.spawnTime) / config.foodExpiry, 1)
    }

    const foodColors = {
      normal: blink ? '#ff4444' : '#ff8888',
      bonus: blink ? '#FFD700' : '#ffee88',
      penalty: blink ? '#aa00ff' : '#cc66ff',
    }

    ctx.fillStyle = foodColors[food.current.type]
    ctx.shadowColor = foodColors[food.current.type]
    ctx.shadowBlur = urgency > 0.6 ? 20 : 12
    ctx.beginPath()
    ctx.arc(
      food.current.pos.x * CELL + CELL / 2,
      food.current.pos.y * CELL + CELL / 2,
      CELL / 2 - 2 - urgency * 2,
      0, Math.PI * 2
    )
    ctx.fill()

    if (food.current.type === 'bonus') {
      ctx.fillStyle = '#000'
      ctx.font = 'bold 10px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('+3', food.current.pos.x * CELL + CELL / 2, food.current.pos.y * CELL + CELL / 2 + 4)
    } else if (food.current.type === 'penalty') {
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 10px monospace'
      ctx.textAlign = 'center'
      ctx.fillText('-1', food.current.pos.x * CELL + CELL / 2, food.current.pos.y * CELL + CELL / 2 + 4)
    }
    ctx.shadowBlur = 0

    // Snake
    snake.current.forEach((seg, i) => {
      const isHead = i === 0
      ctx.fillStyle = isHead ? config.headColor : config.bodyColor
      ctx.shadowColor = isHead ? config.headColor : 'transparent'
      ctx.shadowBlur = isHead ? 10 : 0
      ctx.fillRect(seg.x * CELL + 1, seg.y * CELL + 1, CELL - 2, CELL - 2)
      if (isHead) {
        ctx.fillStyle = '#000'
        ctx.shadowBlur = 0
        ctx.fillRect(seg.x * CELL + 5, seg.y * CELL + 5, 3, 3)
        ctx.fillRect(seg.x * CELL + 12, seg.y * CELL + 5, 3, 3)
      }
    })
    ctx.shadowBlur = 0

    ctx.strokeStyle = config.borderColor
    ctx.lineWidth = 2
    ctx.strokeRect(0, 0, WIDTH, HEIGHT)

    ctx.fillStyle = config.borderColor
    ctx.font = '8px monospace'
    ctx.textAlign = 'right'
    ctx.fillText(config.label, WIDTH - 4, 10)
  }

  function animLoop() {
    draw()
    if (config.foodExpiry && alive.current) {
      const left = Math.max(0, config.foodExpiry - (Date.now() - food.current.spawnTime))
      setFoodTimeLeft(Math.ceil(left / 1000))
    }
    animFrame.current = requestAnimationFrame(animLoop)
  }

  function moveObstacles() {
    if (arenaId !== '3') return
    obstaclesRef.current = obstaclesRef.current.map(obs => {
      if (!obs.moving) return obs
      let nx = obs.x + (obs.dx || 0)
      if (nx < 0 || nx >= GRID) {
        obs = { ...obs, dx: -(obs.dx || 0) }
        nx = obs.x
      }
      return { ...obs, x: nx }
    })
  }

  function step() {
    if (!alive.current) return
    tickRef.current++
    dir.current = nextDir.current

    if (tickRef.current % 5 === 0) moveObstacles()
    if (arenaId === '3' && tickRef.current % 30 === 0) spawnHazards()

    const head = snake.current[0]
    const newHead: Point = {
      x: head.x + (dir.current === 'RIGHT' ? 1 : dir.current === 'LEFT' ? -1 : 0),
      y: head.y + (dir.current === 'DOWN' ? 1 : dir.current === 'UP' ? -1 : 0),
    }

    if (newHead.x < 0 || newHead.x >= GRID || newHead.y < 0 || newHead.y >= GRID) {
      endGame(); return
    }
    if (snake.current.some(s => s.x === newHead.x && s.y === newHead.y)) {
      endGame(); return
    }
    if (obstaclesRef.current.some(o => o.x === newHead.x && o.y === newHead.y)) {
      endGame(); return
    }
    if (arenaId === '3') {
      const inHazard = hazardZones.current.some(
        hz => newHead.x >= hz.x && newHead.x < hz.x + 2 &&
              newHead.y >= hz.y && newHead.y < hz.y + 2
      )
      if (inHazard && Math.random() < 0.5) { endGame(); return }
    }

    snake.current = [newHead, ...snake.current]

    if (newHead.x === food.current.pos.x && newHead.y === food.current.pos.y) {
      let points = 1
     if (food.current.type === 'bonus') { points = 3; sounds.bonus() }
else if (food.current.type === 'penalty') { points = -1; sounds.penalty() }
else { sounds.eat() }
      scoreRef.current = Math.max(0, scoreRef.current + points)
      setScore(scoreRef.current)
      for (let i = 0; i < config.growExtra; i++) {
        snake.current.push({ ...snake.current[snake.current.length - 1] })
      }
      spawnFood()
    } else {
      snake.current.pop()
    }

    gameLoop.current = setTimeout(step, config.speed)
  }

  async function endGame() {
    alive.current = false
    sounds.die()
    if (gameLoop.current) clearTimeout(gameLoop.current)
    if (animFrame.current) cancelAnimationFrame(animFrame.current)
    if (foodTimer.current) clearTimeout(foodTimer.current)
    setHighScore(prev => Math.max(prev, scoreRef.current))
    setFoodTimeLeft(null)
    setPhase('dead')
    draw()

    // ── Increment session games count & CRC paid ──────────────────────────
    gamesRef.current += 1
    setGamesPlayed(gamesRef.current)
    setTotalCrcPaid(gamesRef.current * poolCfg.fee)

    try {
      const wallet = localStorage.getItem('circlesAddress') || 'guest_' + Math.random().toString(36).substring(2, 8)
      await supabase.from('matches').insert({
        wallet_address: wallet,
        username: localStorage.getItem('snakeUsername') || 'ANON',
        arena_id: parseInt(arenaId),
        score: scoreRef.current,
        crc_paid: poolCfg.fee,
        games_count: gamesRef.current,
      })
      await fetchLivePool()
    } catch (err) {
      console.log('Score save failed:', err)
    }
  }

  function startGame() {
    snake.current = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }]
    dir.current = 'RIGHT'
    nextDir.current = 'RIGHT'
    scoreRef.current = 0
    tickRef.current = 0
    setScore(0)
    setFoodTimeLeft(null)
    spawnObstacles()
    spawnHazards()
    spawnFood()
    alive.current = true
    setPhase('playing')
    sounds.startBg()
    animFrame.current = requestAnimationFrame(animLoop)
    gameLoop.current = setTimeout(step, config.speed)
  }

  useEffect(() => {
    fetchLivePool()
  }, [])

  useEffect(() => {
    if (phase !== 'countdown') return
    if (countdown === 0) { startGame(); return }
    const t = setTimeout(() => setCountdown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, countdown])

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

  useEffect(() => {
    draw()
    return () => {
      if (gameLoop.current) clearTimeout(gameLoop.current)
      if (animFrame.current) cancelAnimationFrame(animFrame.current)
      if (foodTimer.current) clearTimeout(foodTimer.current)
    }
  }, [])

  const arenaColors: Record<string, string> = {
    '1': '#cd7f32', '2': '#C0C0C0', '3': '#FFD700'
  }
  const arenaColor = arenaColors[arenaId]

  return (
    <div className="flex flex-col items-center gap-4 font-mono">

      {/* ── HUD row 1: score ── */}
      <div className="flex gap-6 text-sm tracking-widest items-center">
        <span>SCORE: <span className="font-bold" style={{ color: arenaColor }}>{score}</span></span>
        <span>BEST: <span className="text-green-300 font-bold">{highScore}</span></span>
        {foodTimeLeft !== null && (
          <span className={`text-xs ${foodTimeLeft <= 3 ? 'text-red-400 animate-pulse' : 'text-yellow-600'}`}>
            ⏱ {foodTimeLeft}s
          </span>
        )}
      </div>

      {/* ── HUD row 2: prize pool tracker ── */}
      <div className="flex gap-3 text-xs tracking-widest w-full max-w-xs justify-between border border-green-900 px-3 py-2">
        <div className="flex flex-col items-center">
          <span className="text-green-900">GAMES</span>
          <span className="font-bold" style={{ color: arenaColor }}>{gamesPlayed}</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-green-900">CRC PAID</span>
          <span className="text-green-600 font-bold">{totalCrcPaid}</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="text-green-900">POOL (TOP 10)</span>
          <span className="text-green-400 font-bold">
            {livePool !== null ? `${livePool.toLocaleString()} CRC` : '...'}
          </span>
        </div>
      </div>

      <div className="relative">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          style={{ borderColor: config.borderColor }}
          className="border-2"
        />

        {phase === 'countdown' && (
          <div className="absolute inset-0 bg-black bg-opacity-80 flex flex-col items-center justify-center">
            <p className="text-xs tracking-widest mb-2" style={{ color: config.borderColor }}>
              {config.tip}
            </p>
            <p className="text-xs tracking-widest mb-4" style={{ color: config.borderColor }}>GET READY</p>
            <p className="text-7xl font-bold animate-pulse" style={{ color: config.headColor }}>
              {countdown === 0 ? 'GO!' : countdown}
            </p>
          </div>
        )}

        {phase === 'dead' && (
          <div className="absolute inset-0 bg-black bg-opacity-90 flex flex-col items-center justify-center gap-3">
            <p className="text-red-500 text-2xl font-bold tracking-widest">GAME OVER</p>
            <p style={{ color: config.headColor }} className="text-lg">SCORE: {score}</p>
            {score === highScore && score > 0 && (
              <p className="text-yellow-400 text-xs tracking-widest animate-pulse">★ NEW BEST!</p>
            )}

            {/* Session pool summary */}
            <div className="border border-green-900 px-4 py-2 text-center w-48">
              <p className="text-green-900 text-xs tracking-widest">SESSION TOTAL</p>
              <p className="text-green-600 text-xs mt-1 tracking-widest">
                {gamesRef.current} GAME{gamesRef.current !== 1 ? 'S' : ''} · {gamesRef.current * poolCfg.fee} CRC PAID
              </p>
              {livePool !== null && (
                <p className="text-green-400 text-xs mt-1 tracking-widest">
                  POOL: {livePool.toLocaleString()} CRC
                </p>
              )}
            </div>

            <div className="flex gap-4 mt-1">
              <button
                onClick={() => { setCountdown(3); setPhase('countdown') }}
                className="border px-6 py-2 text-sm tracking-widest transition-all"
                style={{ borderColor: config.borderColor, color: config.headColor }}
              >
                ▶ RETRY
              </button>
              <button
                onClick={() => router.push('/')}
                className="border border-green-900 text-green-700 px-6 py-2 text-sm tracking-widest hover:border-green-600 hover:text-green-400 transition-all"
              >
                ← MENU
              </button>
            </div>
            <button
              onClick={() => router.push('/leaderboard')}
              className="text-green-800 text-xs tracking-widest hover:text-green-600 transition-all"
            >
              VIEW LEADERBOARD →
            </button>
          </div>
        )}
      </div>

      {arenaId !== '1' && (
        <div className="flex gap-4 text-xs tracking-widest">
          <span className="text-yellow-400">● BONUS +3</span>
          <span className="text-purple-400">● PENALTY -1</span>
          {arenaId === '3' && <span className="text-orange-500">■ MOVING</span>}
          {arenaId === '3' && <span className="text-red-600">▪ HAZARD</span>}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2 mt-1">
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

      <p className="text-green-900 text-xs tracking-widest">WASD / ARROW KEYS TO MOVE</p>
    </div>
  )
}