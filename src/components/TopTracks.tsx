'use client'

import { useState, useEffect } from 'react'

interface Track {
  id: string
  name: string
  artists: { name: string }[]
  album: {
    name: string
    images: { url: string }[]
  }
  popularity: number
}

interface TopTracksData {
  items: Track[]
}

interface TopTracksProps {
  timeRange: 'short_term' | 'medium_term' | 'long_term'
  title: string
}

export default function TopTracks({ timeRange, title }: TopTracksProps) {
  const [tracks, setTracks] = useState<Track[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchTopTracks = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/spotify/top-tracks?time_range=${timeRange}&limit=20`)
        if (!response.ok) {
          throw new Error('Failed to fetch top tracks')
        }
        const data: TopTracksData = await response.json()
        setTracks(data.items)
        setError(null)
      } catch (err) {
        setError('Failed to load top tracks')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    fetchTopTracks()
  }, [timeRange])

  if (loading) {
    return (
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">{title}</h2>
        <div className="flex space-x-4 overflow-x-auto pb-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex-shrink-0 w-48 bg-gray-900 rounded-lg p-4 animate-pulse">
              <div className="w-full h-32 bg-gray-700 rounded-lg mb-3"></div>
              <div className="h-4 bg-gray-700 rounded mb-2"></div>
              <div className="h-3 bg-gray-700 rounded w-3/4"></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mb-8">
        <h2 className="text-xl font-semibold mb-4">{title}</h2>
        <div className="bg-gray-900 rounded-lg p-6">
          <p className="text-red-400">⚠️ {error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mb-8">
      <div className="flex items-center gap-2 mb-4">
        <h2 className="text-xl font-semibold">{title}</h2>
        <div className="group relative">
          <div className="w-4 h-4 bg-gray-600 hover:bg-gray-500 rounded-full flex items-center justify-center cursor-help transition-colors">
            <span className="text-xs text-white font-bold">i</span>
          </div>
          <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-gray-800 text-white text-sm rounded-lg shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
            <div className="text-center">
              <div className="font-semibold">Popularity Score</div>
              <div className="text-xs text-gray-300 mt-1">
                0-100% based on recent play counts<br/>
                Higher = more popular globally
              </div>
            </div>
            <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-gray-800"></div>
          </div>
        </div>
      </div>
      <div className="flex space-x-4 overflow-x-auto pb-4 scrollbar-hide">
        {tracks.slice(0, 20).map((track, index) => {
          const albumImage = track.album.images[1]?.url || track.album.images[0]?.url
          
          return (
            <div
              key={track.id}
              className="flex-shrink-0 w-48 bg-gray-900 rounded-lg p-4 hover:bg-gray-800 transition-colors cursor-pointer group"
            >
              <div className="relative mb-3">
                {albumImage && (
                  <img
                    src={albumImage}
                    alt={track.album.name}
                    className="w-full h-32 object-cover rounded-lg"
                  />
                )}
                <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">
                  #{index + 1}
                </div>
                <div className="absolute bottom-2 right-2 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">
                  {track.popularity}%
                </div>
              </div>
              <h3 className="font-semibold text-sm mb-1 truncate group-hover:text-green-400 transition-colors">
                {track.name}
              </h3>
              <p className="text-gray-400 text-xs truncate">
                {track.artists.map(artist => artist.name).join(', ')}
              </p>
              <p className="text-gray-500 text-xs truncate mt-1">
                {track.album.name}
              </p>
            </div>
          )
        })}
      </div>
      
      <style jsx>{`
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </div>
  )
}