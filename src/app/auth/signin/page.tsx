'use client'

import { signIn, getSession } from 'next-auth/react'
import { useEffect, useState } from 'react'

export default function SignIn() {
  const [isLoading, setIsLoading] = useState(false)

  return (
    <div className="min-h-screen flex items-center justify-center bg-black">
      <div className="max-w-md w-full space-y-8 p-8">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-white mb-2">
            Spotify Tracker
          </h2>
          <p className="text-gray-400 mb-8">
            Connect your Spotify account to start tracking your listening history
          </p>
        </div>
        
        <button
          onClick={() => {
            setIsLoading(true)
            signIn('spotify', { callbackUrl: '/' })
          }}
          disabled={isLoading}
          className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? 'Connecting...' : 'Connect with Spotify'}
        </button>
      </div>
    </div>
  )
}