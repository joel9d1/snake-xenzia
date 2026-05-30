'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

const arenas = [
  { id: 1, name: 'BRONZE', fee: 1, multiplier: '0.01x', color: '#cd7f32', description: 'Beginner — Slow & Simple' },
  { id: 2, name: 'SILVER', fee: 1, multiplier: '0.1x', color: '#C0C0C0', description: 'Intermediate — Moving Obstacles' },
  { id: 3, name: 'GOLD', fee: 1, multiplier: '1.0x', color: '#FFD700', description: 'Pro — Fast & Chaotic' },
]

export default function Home() {
  const router = useRouter()
  const [selected, setSelected] = useState<number | null>(null)
  const [username, setUsername] = useState('')
  const [step, setStep] = useState<'arena' | 'username'>('arena')
  const [walletAddress, setWalletAddress] = useState<string | null>(null)
  const [inputAddr, setInputAddr] = useState('')
  const [addrError, setAddrError] = useState('')

  useEffect(() => {
    const saved = localStorage.getItem('circlesAddress')
    if (saved) setWalletAddress(saved)
    const params = new URLSearchParams(window.location.search)
    const addr = params.get('address')
    if (addr && addr.startsWith('0x') && addr.length === 42) {
      localStorage.setItem('circlesAddress', addr)
      setWalletAddress(addr)
    }
  }, [])

  function handleAddressInput(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value.trim()
    setInputAddr(val)
    setAddrError('')
  }

  function confirmAddress() {
    if (!inputAddr.startsWith('0x') || inputAddr.length !== 42) {
      setAddrError('INVALID ADDRESS — MUST START WITH 0x AND BE 42 CHARACTERS')
      return
    }
    localStorage.setItem('circlesAddress', inputAddr)
    setWalletAddress(inputAddr)
    setAddrError('')
  }

  function disconnectWallet() {
    localStorage.removeItem('circlesAddress')
    setWalletAddress(null)
    setInputAddr('')
  }

  function handleEnter() {
    if (!selected) return
    setStep('username')
  }

  function handlePlay() {
    if (!username.trim()) return
    localStorage.setItem('snakeUsername', username.trim().toUpperCase())
    router.push(`/game?arena=${selected}`)
  }

  const shortAddr = (a: string) => a.slice(0, 6) + '...' + a.slice(-4)

  return (
    <main className="min-h-screen bg-black text-green-400 flex flex-col items-center justify-center p-6 font-mono">

      {/* Header */}
      <div className="mb-8 text-center w-full max-w-sm">
        <h1 className="text-4xl font-bold tracking-widest text-green-400 animate-pulse">
          🐍 SNAKE XENZIA
        </h1>
        <p className="text-green-600 mt-2 text-sm tracking-widest">POWERED BY CIRCLES</p>
        <div className="border border-green-800 mt-4 w-full" />

        {/* Wallet section */}
        <div className="mt-4">
          {walletAddress ? (
            /* Connected state */
            <div className="border border-green-800 p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="w-2 h-2 rounded-full bg-green-400 shrink-0"
                  style={{ boxShadow: '0 0 6px #00ff41' }}
                />
                <span className="text-green-400 text-xs tracking-widest">
                  ⬡ {shortAddr(walletAddress)}
                </span>
              </div>
              <button
                onClick={disconnectWallet}
                className="text-red-900 text-xs tracking-widest hover:text-red-500 transition-all"
              >
                ✕ DISCONNECT
              </button>
            </div>
          ) : (
            /* Not connected — paste address */
            <div className="flex flex-col gap-2">
              <p className="text-green-700 text-xs tracking-widest">
                ⬡ CONNECT YOUR CIRCLES WALLET
              </p>
              <p className="text-green-900 text-xs tracking-widest leading-relaxed">
                OPEN YOUR CIRCLES OR GNOSIS SAFE APP → TAP YOUR AVATAR → COPY ADDRESS → PASTE BELOW
              </p>
              <input
                type="text"
                value={inputAddr}
                onChange={handleAddressInput}
                onKeyDown={(e) => e.key === 'Enter' && confirmAddress()}
                placeholder="0x..."
                maxLength={42}
                className="w-full bg-black border border-green-700 text-green-400 px-3 py-2 text-sm tracking-widest font-mono focus:outline-none focus:border-green-400 placeholder-green-900"
              />
              {addrError && (
                <p className="text-red-500 text-xs tracking-widest">{addrError}</p>
              )}
              <button
                onClick={confirmAddress}
                disabled={inputAddr.length < 10}
                className={`w-full py-2 text-xs tracking-widest border transition-all ${
                  inputAddr.length >= 10
                    ? 'border-green-600 text-green-500 hover:border-green-400 hover:text-green-400'
                    : 'border-green-900 text-green-900 cursor-not-allowed'
                }`}
              >
                ✓ CONFIRM ADDRESS
              </button>
              <button
                onClick={() => window.open('https://circles.gnosis.io', '_blank')}
                className="text-green-900 text-xs tracking-widest hover:text-green-700 transition-all"
              >
                → DON'T HAVE CIRCLES? SIGN UP HERE
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Arena select */}
      {step === 'arena' ? (
        <>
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

          <button
            onClick={handleEnter}
            disabled={!selected}
            className={`mt-8 w-full max-w-sm py-4 font-bold tracking-widest text-lg border transition-all duration-200 ${
              selected
                ? 'border-green-400 text-green-400 hover:bg-green-400 hover:text-black cursor-pointer'
                : 'border-green-900 text-green-900 cursor-not-allowed'
            }`}
          >
            {selected ? '▶ ENTER ARENA' : 'SELECT AN ARENA'}
          </button>
        </>
      ) : (
        /* Username step */
        <div className="w-full max-w-sm">
          <p className="text-center text-green-600 text-xs tracking-widest mb-8">— ENTER YOUR NAME —</p>
          <div className="border border-green-800 p-6 bg-black">
            <p className="text-green-700 text-xs tracking-widest mb-3">PLAYER NAME</p>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value.slice(0, 12))}
              onKeyDown={(e) => e.key === 'Enter' && handlePlay()}
              placeholder="ENTER NAME..."
              maxLength={12}
              autoFocus
              className="w-full bg-black border border-green-700 text-green-400 px-3 py-3 text-lg tracking-widest font-mono focus:outline-none focus:border-green-400 placeholder-green-900 uppercase"
            />
            <p className="text-green-900 text-xs mt-2 tracking-widest">MAX 12 CHARACTERS</p>
          </div>

          <div className="border border-green-900 p-3 mt-4 flex justify-between">
            <span className="text-green-700 text-xs tracking-widest">ARENA</span>
            <span className="text-green-400 text-xs tracking-widest font-bold">
              {arenas.find(a => a.id === selected)?.name} — {arenas.find(a => a.id === selected)?.fee} CRC
            </span>
          </div>

          <button
            onClick={handlePlay}
            disabled={!username.trim()}
            className={`mt-6 w-full py-4 font-bold tracking-widest text-lg border transition-all duration-200 ${
              username.trim()
                ? 'border-green-400 text-green-400 hover:bg-green-400 hover:text-black cursor-pointer'
                : 'border-green-900 text-green-900 cursor-not-allowed'
            }`}
          >
            {username.trim() ? '▶ START GAME' : 'ENTER YOUR NAME'}
          </button>

          <button
            onClick={() => setStep('arena')}
            className="mt-3 w-full py-2 text-green-800 text-xs tracking-widest hover:text-green-600 transition-all"
          >
            ← BACK TO ARENA SELECT
          </button>
        </div>
      )}

      {/* Footer */}
      <div className="mt-8 text-center">
        <button
          onClick={() => router.push('/leaderboard')}
          className="text-green-700 text-xs hover:text-green-400 tracking-widest"
        >
          VIEW LEADERBOARD →
        </button>
      </div>
      <p className="mt-4 text-green-900 text-xs tracking-widest">SNAKE XENZIA v1.0 © CIRCLES</p>
    </main>
  )
}