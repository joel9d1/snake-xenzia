'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import SnakeGame from '@/components/SnakeGame'

function GameContent() {
  const searchParams = useSearchParams()
  const arenaId = searchParams.get('arena') || '1'

  const arenaNames: Record<string, string> = {
    '1': 'BRONZE — 1 CRC',
    '2': 'SILVER — 10 CRC',
    '3': 'GOLD — 100 CRC',
  }

  return (
    <main className="min-h-screen bg-black text-green-400 flex flex-col items-center justify-center font-mono">
      <div className="mb-4 text-center">
        <p className="text-xs tracking-widest text-green-600">ARENA</p>
        <h2 className="text-xl font-bold tracking-widest">{arenaNames[arenaId]}</h2>
      </div>
      <SnakeGame arenaId={arenaId} />
    </main>
  )
}

export default function GamePage() {
  return (
    <Suspense fallback={
      <main className="min-h-screen bg-black text-green-400 flex items-center justify-center font-mono">
        <p className="animate-pulse tracking-widest">LOADING ARENA...</p>
      </main>
    }>
      <GameContent />
    </Suspense>
  )
}