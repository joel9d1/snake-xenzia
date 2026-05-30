'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

// ─── Must match ARENA_POOL in SnakeGame.tsx ───────────────────────────────────
const ARENA_META = {
  1: { name: 'BRONZE', color: '#cd7f32', fee: 1, rakePct: 10, top10Pct: 70, scoreMultiplier: 0.01 },
  2: { name: 'SILVER', color: '#C0C0C0', fee: 1, rakePct: 8,  top10Pct: 75, scoreMultiplier: 0.1  },
  3: { name: 'GOLD',   color: '#FFD700', fee: 1, rakePct: 5,  top10Pct: 80, scoreMultiplier: 1.0  },
}

// Rank share % per position — must sum to 100
const RANK_SHARE = [22, 18, 14, 11, 9, 7, 6, 5, 4.5, 3.5]

interface Player {
  wallet_address: string
  username: string
  arena_id: number
  score: number
  weighted_score: number
  games_count: number
  crc_paid: number
}

interface ArenaPool {
  gross: number
  rake: number
  net: number
  top10: number
  participants: number
}

function computePool(arenaId: number, participants: number): ArenaPool {
  const meta = ARENA_META[arenaId as keyof typeof ARENA_META]
  const gross = participants * meta.fee
  const rake  = Math.round(gross * meta.rakePct / 100)
  const net   = gross - rake
  const top10 = Math.round(net * meta.top10Pct / 100)
  return { gross, rake, net, top10, participants }
}

// Proportional reward based on weighted_score vs total weighted scores in top 10
function calcReward(playerWeighted: number, totalWeighted: number, pool: number): number {
  if (totalWeighted === 0) return 0
  return Math.round((playerWeighted / totalWeighted) * pool)
}

export default function Leaderboard() {
  const router = useRouter()
  const [activeArena, setActiveArena] = useState<1 | 2 | 3>(1)
  const [players, setPlayers]         = useState<Player[]>([])
  const [pool, setPool]               = useState<ArenaPool | null>(null)
  const [loading, setLoading]         = useState(true)
  const [myWallet, setMyWallet]       = useState<string | null>(null)

  useEffect(() => {
    const w = localStorage.getItem('circlesAddress')
    if (w) setMyWallet(w)
  }, [])

  useEffect(() => {
    fetchLeaderboard(activeArena)
  }, [activeArena])

  async function fetchLeaderboard(arenaId: number) {
    setLoading(true)
    try {
      // Fetch all players for this arena, ordered by games_count desc (primary)
      // then weighted_score desc (tiebreaker)
      const { data, error } = await supabase
        .from('matches')
        .select('wallet_address, username, arena_id, score, weighted_score, games_count, crc_paid')
        .eq('arena_id', arenaId)
        .order('games_count', { ascending: false })
        .order('weighted_score', { ascending: false })
        .limit(10)

      if (error) throw error

      const rows = (data || []) as Player[]
      setPlayers(rows)

      // Count total participants for pool calc
      const { count } = await supabase
        .from('matches')
        .select('*', { count: 'exact', head: true })
        .eq('arena_id', arenaId)

      setPool(computePool(arenaId, count || 0))
    } catch (err) {
      console.log('Leaderboard fetch failed:', err)
    } finally {
      setLoading(false)
    }
  }

  const meta = ARENA_META[activeArena]

  // Total weighted score across top 10 for proportional reward calculation
  const totalWeighted = players.reduce((sum, p) => sum + (p.weighted_score || 0), 0)

  function shortAddr(addr: string) {
    if (!addr || addr.startsWith('guest_')) return '—'
    return addr.slice(0, 6) + '...' + addr.slice(-4)
  }

  function rankColor(i: number) {
    if (i === 0) return '#FFD700'
    if (i === 1) return '#C0C0C0'
    if (i === 2) return '#cd7f32'
    return '#166534'
  }

  function rankLabel(i: number) {
    if (i === 0) return '🥇'
    if (i === 1) return '🥈'
    if (i === 2) return '🥉'
    return `#${i + 1}`
  }

  return (
    <main className="min-h-screen bg-black text-green-400 flex flex-col items-center p-6 font-mono">

      {/* Header */}
      <div className="mb-6 text-center w-full max-w-lg">
        <h1 className="text-3xl font-bold tracking-widest text-green-400">
          🏆 LEADERBOARD
        </h1>
        <p className="text-green-600 mt-1 text-xs tracking-widest">TOP 10 · MOST GAMES PLAYED</p>
        <div className="border border-green-800 mt-3 w-64 mx-auto" />
      </div>

      {/* Arena tabs */}
      <div className="flex gap-2 w-full max-w-lg mb-4">
        {([1, 2, 3] as const).map(id => {
          const m = ARENA_META[id]
          return (
            <button
              key={id}
              onClick={() => setActiveArena(id)}
              className={`flex-1 py-2 text-xs tracking-widest font-bold border transition-all ${
                activeArena === id
                  ? 'bg-black border-current'
                  : 'border-green-900 text-green-900 hover:border-green-700 hover:text-green-700'
              }`}
              style={activeArena === id ? { color: m.color, borderColor: m.color } : {}}
            >
              {m.name}
            </button>
          )
        })}
      </div>

      {/* Pool summary bar */}
      {pool && (
        <div className="w-full max-w-lg border border-green-900 mb-4 grid grid-cols-4 divide-x divide-green-900">
          {[
            { label: 'PLAYERS', value: pool.participants.toString() },
            { label: 'GROSS POOL', value: `${pool.gross} CRC` },
            { label: 'PLATFORM', value: `${pool.rake} CRC` },
            { label: 'TOP 10 POOL', value: `${pool.top10} CRC` },
          ].map(({ label, value }) => (
            <div key={label} className="px-3 py-2 text-center">
              <p className="text-green-900 text-xs tracking-widest">{label}</p>
              <p className="text-green-400 text-xs font-bold mt-1"
                style={label === 'TOP 10 POOL' ? { color: meta.color } : {}}>
                {value}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Multiplier note */}
      <div className="w-full max-w-lg mb-4 px-3 py-2 border border-green-900 flex justify-between items-center">
        <p className="text-green-900 text-xs tracking-widest">SCORE MULTIPLIER</p>
        <p className="text-xs font-bold" style={{ color: meta.color }}>
          ×{meta.scoreMultiplier} — {meta.name === 'BRONZE' ? 'LOWEST SHARE' : meta.name === 'SILVER' ? 'MID SHARE' : 'HIGHEST SHARE'}
        </p>
      </div>

      {/* Leaderboard table */}
      <div className="w-full max-w-lg border border-green-900 overflow-hidden mb-4">

        {/* Table header */}
        <div className="grid grid-cols-12 bg-green-950 px-3 py-2 border-b border-green-900 text-xs tracking-widest text-green-700">
          <div className="col-span-1">RK</div>
          <div className="col-span-3">PLAYER</div>
          <div className="col-span-2 text-center">GAMES</div>
          <div className="col-span-2 text-center">SCORE</div>
          <div className="col-span-2 text-center">WEIGHTED</div>
          <div className="col-span-2 text-right">REWARD</div>
        </div>

        {loading ? (
          <div className="px-3 py-8 text-center text-green-900 text-xs tracking-widest animate-pulse">
            LOADING...
          </div>
        ) : players.length === 0 ? (
          <div className="px-3 py-8 text-center text-green-900 text-xs tracking-widest">
            NO PLAYERS YET — BE THE FIRST!
          </div>
        ) : (
          players.map((p, i) => {
            const reward = pool ? calcReward(p.weighted_score || 0, totalWeighted, pool.top10) : 0
            const isMe = myWallet && p.wallet_address === myWallet

            return (
              <div
                key={p.wallet_address + i}
                className={`grid grid-cols-12 px-3 py-2 border-b border-green-900 last:border-0 items-center ${
                  isMe ? 'bg-green-950/60' : ''
                }`}
              >
                {/* Rank */}
                <div className="col-span-1 text-xs font-bold" style={{ color: rankColor(i) }}>
                  {rankLabel(i)}
                </div>

                {/* Player name */}
                <div className="col-span-3">
                  <p className="text-xs font-bold text-green-400 truncate">
                    {p.username}{isMe ? ' ★' : ''}
                  </p>
                  <p className="text-xs text-green-900 truncate">{shortAddr(p.wallet_address)}</p>
                </div>

                {/* Games */}
                <div className="col-span-2 text-center text-xs font-bold" style={{ color: meta.color }}>
                  {p.games_count || 1}
                </div>

                {/* Raw score */}
                <div className="col-span-2 text-center text-xs text-green-600">
                  {p.score}
                </div>

                {/* Weighted score */}
                <div className="col-span-2 text-center text-xs text-green-500">
                  {((p.weighted_score || 0)).toFixed(2)}
                </div>

                {/* Reward */}
                <div className="col-span-2 text-right text-xs font-bold text-green-400">
                  {reward > 0 ? `+${reward}` : '—'} CRC
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Legend */}
      <div className="w-full max-w-lg border border-green-900 p-3 mb-6 space-y-1">
        <p className="text-green-700 text-xs tracking-widest mb-2">◈ HOW RANKING WORKS</p>
        <p className="text-green-900 text-xs tracking-widest">→ TOP 10 BY MOST GAMES PLAYED</p>
        <p className="text-green-900 text-xs tracking-widest">→ TIEBREAK: HIGHEST WEIGHTED SCORE</p>
        <p className="text-green-900 text-xs tracking-widest">→ REWARD = YOUR WEIGHTED SCORE ÷ TOTAL × POOL</p>
        <p className="text-green-900 text-xs tracking-widest">→ GOLD SCORES COUNT 100× MORE THAN BRONZE</p>
        <p className="text-green-900 text-xs tracking-widest">→ EACH PLAYER APPEARS ONCE PER ARENA</p>
      </div>

      {/* Navigation */}
      <div className="flex gap-4">
        <button
          onClick={() => router.push('/')}
          className="border border-green-800 text-green-700 px-6 py-2 text-xs tracking-widest hover:border-green-400 hover:text-green-400 transition-all"
        >
          ← MENU
        </button>
        <button
          onClick={() => fetchLeaderboard(activeArena)}
          className="border border-green-800 text-green-700 px-6 py-2 text-xs tracking-widest hover:border-green-400 hover:text-green-400 transition-all"
        >
          ↻ REFRESH
        </button>
      </div>

      <p className="mt-6 text-green-900 text-xs tracking-widest">SNAKE XENZIA v1.0 © CIRCLES</p>
    </main>
  )
}