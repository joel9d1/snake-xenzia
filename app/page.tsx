'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const arenas = [
  { id: 1, name: 'BRONZE', fee: 1, multiplier: '0.01x', color: '#cd7f32', description: 'Beginner Arena' },
  { id: 2, name: 'SILVER', fee: 10, multiplier: '0.1x', color: '#C0C0C0', description: 'Intermediate Arena' },
  { id: 3, name: 'GOLD', fee: 100, multiplier: '1.0x', color: '#FFD700', description: 'Pro Arena' },
]

export default function Home() {
  const router = useRouter()
  const [selected, setSelected] = useState<number | null>(null)

  return (
    <main className="min-h-screen bg-black text-green-400 flex flex-col items-center justify-center p-6 font-mono">
      
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-bold tracking-widest text-green-400 animate-pulse">
          🐍 SNAKE XENZIA
        </h1>
        <p className="text-green-600 mt-2 text-sm tracking-widest">POWERED BY CIRCLES</p>
        <div className="border border-green-800 mt-4 w-64 mx-auto" />
      </div>

      {/* Arena Cards */}
      <div className="flex flex-col gap-4 w-full max-w-sm">
        <p className="text-center text-green-600 text-xs tracking-widest mb-2">— SELECT ARENA —</p>
        
        {arenas.map((arena) => (
          <button
            key={arena.id}
            onClick={() => setSelected(arena.id)}
            className={`border p-4 text-left transition-all duration-200 ${
              selected === arena.id
                ? 'border-green-400 bg-green-950 shadow-lg shadow-green-900'
                : 'border-green-900 hover:border-green-600 bg-black'
            }`}
          >
            <div className="flex justify-between items-center">
              <div>
                <p className="text-lg font-bold tracking-widest" style={{ color: arena.color }}>
                  {arena.name}
                </p>
                <p className="text-green-700 text-xs mt-1">{arena.description}</p>
              </div>
              <div className="text-right">
                <p className="text-green-400 font-bold">{arena.fee} CRC</p>
                <p className="text-green-700 text-xs">{arena.multiplier} score</p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Enter Button */}
      <button
        onClick={() => selected && router.push(`/game?arena=${selected}`)}
        disabled={!selected}
        className={`mt-8 w-full max-w-sm py-4 font-bold tracking-widest text-lg border transition-all duration-200 ${
          selected
            ? 'border-green-400 text-green-400 hover:bg-green-400 hover:text-black cursor-pointer'
            : 'border-green-900 text-green-900 cursor-not-allowed'
        }`}
      >
        {selected ? '▶ ENTER ARENA' : 'SELECT AN ARENA'}
      </button>

      {/* Footer */}
      <div className="mt-8 text-center">
        <button onClick={() => router.push('/leaderboard')} className="text-green-700 text-xs hover:text-green-400 tracking-widest">
          VIEW LEADERBOARD →
        </button>
      </div>

      <p className="mt-12 text-green-900 text-xs tracking-widest">SNAKE XENZIA v1.0 © CIRCLES</p>
    </main>
  )
}