'use client'

import { useSession, signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import CurrentPlaying from '@/components/CurrentPlaying'
import TopTracks from '@/components/TopTracks'

export default function Home() {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth/signin')
    }
  }, [status, router])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <div className="text-white">Loading...</div>
      </div>
    )
  }

  if (!session) {
    return null
  }

  return (
    <div className="min-h-screen bg-black text-white p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold">Spotify Tracker</h1>
          <button
            onClick={() => signOut({ callbackUrl: '/auth/signin' })}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
          >
            Sign Out
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-8 mb-8">
          <div className="bg-gray-900 rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Connected Account</h2>
            <div className="flex items-center space-x-4">
              {session.user?.image && (
                <img
                  src={session.user.image}
                  alt="Profile"
                  className="w-12 h-12 rounded-full"
                />
              )}
              <div>
                <p className="font-medium">{session.user?.name}</p>
                <p className="text-gray-400">{session.user?.email}</p>
              </div>
            </div>
          </div>

          <CurrentPlaying />
        </div>

        <TopTracks 
          timeRange="short_term" 
          title="🔥 Your Top Tracks - Last 4 Weeks" 
        />
        
        <TopTracks 
          timeRange="medium_term" 
          title="📈 Your Top Tracks - Last 6 Months" 
        />
        
        <TopTracks 
          timeRange="long_term" 
          title="🏆 Your Top Tracks - All Time" 
        />
      </div>
    </div>
  )
}
