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
  duration_ms: number
}

interface CurrentPlayingData {
  is_playing: boolean
  progress_ms: number
  item: Track | null
}

export default function CurrentPlaying() {
  const [currentTrack, setCurrentTrack] = useState<CurrentPlayingData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCurrentPlaying = async () => {
    try {
      const response = await fetch('/api/spotify/current-playing')
      if (!response.ok) {
        throw new Error('Failed to fetch current playing track')
      }
      const data = await response.json()
      setCurrentTrack(data)
      setError(null)
    } catch (err) {
      setError('Failed to load current track')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCurrentPlaying()
    const interval = setInterval(fetchCurrentPlaying, 5000)
    return () => clearInterval(interval)
  }, [])

  const formatDuration = (ms: number) => {
    const minutes = Math.floor(ms / 60000)
    const seconds = Math.floor((ms % 60000) / 1000)
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="bg-gray-900 rounded-lg p-6 animate-pulse">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 bg-gray-700 rounded-lg"></div>
          <div className="flex-1">
            <div className="h-4 bg-gray-700 rounded w-3/4 mb-2"></div>
            <div className="h-3 bg-gray-700 rounded w-1/2"></div>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-gray-900 rounded-lg p-6">
        <p className="text-red-400">⚠️ {error}</p>
      </div>
    )
  }

  if (!currentTrack?.item) {
    return (
      <div className="bg-gray-900 rounded-lg p-6">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 bg-gray-700 rounded-lg flex items-center justify-center">
            <span className="text-2xl">⏸️</span>
          </div>
          <div>
            <p className="text-gray-400">No track currently playing</p>
          </div>
        </div>
      </div>
    )
  }

  const track = currentTrack.item
  const albumImage = track.album.images[0]?.url

  return (
    <div className="bg-gray-900 rounded-lg p-6">
      <h2 className="text-xl font-semibold mb-4 flex items-center">
        {currentTrack.is_playing ? '🎵 Now Playing' : '⏸️ Paused'}
      </h2>
      <div className="flex items-center space-x-4">
        {albumImage && (
          <img
            src={albumImage}
            alt={track.album.name}
            className="w-16 h-16 rounded-lg object-cover"
          />
        )}
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-lg truncate">{track.name}</h3>
          <p className="text-gray-400 truncate">
            {track.artists.map(artist => artist.name).join(', ')}
          </p>
          <p className="text-gray-500 text-sm truncate">{track.album.name}</p>
          {currentTrack.is_playing && (
            <div className="mt-2">
              <div className="flex justify-between text-xs text-gray-400 mb-1">
                <span>{formatDuration(currentTrack.progress_ms)}</span>
                <span>{formatDuration(track.duration_ms)}</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-1">
                <div
                  className="bg-green-500 h-1 rounded-full transition-all duration-1000"
                  style={{
                    width: `${(currentTrack.progress_ms / track.duration_ms) * 100}%`
                  }}
                ></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}