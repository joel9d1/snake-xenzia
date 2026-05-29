'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

const mockScores = [
  { rank: 1, username: 'VIPER_X', score: 847, arena: 'GOLD', reward: '847 CRC' },
  { rank: 2, username: 'NEON_S', score: 612, arena: 'GOLD', reward: '612 CRC' },
  { rank: 3, username: 'BYTE_K', score: 589, arena: 'SILVER', reward: '58.9 CRC' },
  { rank: 4, username: 'GRID_M', score: 445, arena: 'SILVER', reward: '44.5 CRC' },
  { rank: 5, username: 'PIXEL_J', score: 398, arena: 'BRONZE', reward: '3.98 CRC' },
  { rank: 6, username: 'DARK_R', score: 301, arena: 'BRONZE', reward: '3.01 CRC' },
  { rank: 7, username: 'ZERO_T', score: 278, arena: 'GOLD', reward: '278 CRC' },
  { rank: 8, username: 'NOVA_P', score: 201, arena: 'SILVER', reward: '20.1 CRC' },
  { rank: 9, username: 'FLUX_W', score: 189, arena: 'BRONZE', reward: '1.89 CRC' },
  { rank: 10, username: 'ECHO_L', score: 145, arena: 'BRONZE', reward: '1.45 CRC' },
]

const arenaColors: Record<string, string> = {
  GOLD: '#FFD700',
  SILVER: '#C0C0C0',
  BRONZE: '#cd7f32',
}

const filters = ['ALL', 'GOLD', 'SILVER', 'BRONZE']

export default function Leaderboard() {
  const router = useRouter()
  const [filter, setFilter] = useState('ALL')
  const [timeframe, setTimeframe] = useState('DAILY')

  const filtered = filter === 'ALL'
    ? mockScores
    : mockScores.filter(s => s.arena === filter)

  return (
    <main className="min-h-screen bg-black text-green-400 font-mono p-6">

      {/* Header */}
      <div className="max-w-lg mx-auto">
        <button
          onClick={() => router.push('/')}
          className="text-green-700 text-xs tracking-widest hover:text-green-400 mb-6 block"
        >
          ← BACK TO MENU
        </button>

        <h1 className="text-2xl font-bold tracking-widest mb-1">LEADERBOARD</h1>
        <p className="text-green-700 text-xs tracking-widest mb-6">TOP PLAYERS TODAY</p>

        {/* Daily pool banner */}
        <div className="border border-green-800 bg-green-950 p-4 mb-6">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-xs text-green-600 tracking-widest">DAILY PRIZE POOL</p>
              <p className="text-xl font-bold text-green-300">24,000 CRC</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-green-600 tracking-widest">ENDS IN</p>
              <p className="text-lg font-bold text-yellow-400">4h 22m</p>
            </div>
          </div>
        </div>

        {/* Timeframe toggle */}
        <div className="flex gap-2 mb-4">
          {['DAILY', 'WEEKLY', 'ALL TIME'].map(t => (
            <button
              key={t}
              onClick={() => setTimeframe(t)}
              className={`text-xs px-3 py-1 tracking-widest border transition-all ${
                timeframe === t
                  ? 'border-green-400 text-green-400 bg-green-950'
                  : 'border-green-900 text-green-700 hover:border-green-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Arena filter */}
        <div className="flex gap-2 mb-6">
          {filters.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-xs px-3 py-1 tracking-widest border transition-all ${
                filter === f
                  ? 'border-green-400 text-green-400'
                  : 'border-green-900 text-green-800 hover:border-green-700'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Score rows */}
        <div className="flex flex-col gap-1">
          {filtered.map((entry) => (
            <div
              key={entry.rank}
              className={`flex items-center justify-between p-3 border ${
                entry.rank <= 3
                  ? 'border-green-700 bg-green-950'
                  : 'border-green-900 bg-black'
              }`}
            >
              {/* Rank */}
              <span className={`w-6 text-sm font-bold ${
                entry.rank === 1 ? 'text-yellow-400' :
                entry.rank === 2 ? 'text-gray-300' :
                entry.rank === 3 ? 'text-amber-600' : 'text-green-800'
              }`}>
                {entry.rank === 1 ? '👑' : `#${entry.rank}`}
              </span>

              {/* Username */}
              <span className="flex-1 ml-3 text-sm tracking-widest text-green-300">
                {entry.username}
              </span>

              {/* Arena badge */}
              <span
                className="text-xs tracking-widest mr-4"
                style={{ color: arenaColors[entry.arena] }}
              >
                {entry.arena}
              </span>

              {/* Score */}
              <span className="text-sm font-bold text-green-400 w-12 text-right">
                {entry.score}
              </span>
            </div>
          ))}
        </div>

        <p className="text-center text-green-900 text-xs tracking-widest mt-8">
          SCORES RESET DAILY AT 00:00 UTC
        </p>
      </div>
    </main>
  )
}