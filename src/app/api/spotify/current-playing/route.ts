import { getServerSession } from "next-auth"
import { NextResponse } from "next/server"
import { authOptions } from "@/lib/auth"
import { getValidTokenForUser } from "@/lib/spotify-token-manager"

export async function GET() {
  const session = await getServerSession(authOptions)
  
  if (!session?.spotifyUserId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  try {
    // Get fresh token from database (maintained by cron job)
    const tokenData = await getValidTokenForUser(session.spotifyUserId)
    if (!tokenData) {
      return NextResponse.json({ 
        error: "Token not available", 
        details: "Please try again in a moment - tokens are being refreshed automatically" 
      }, { status: 503 })
    }

    const response = await fetch("https://api.spotify.com/v1/me/player/currently-playing", {
      headers: {
        "Authorization": `Bearer ${tokenData.access_token}`
      }
    })

    if (response.status === 204) {
      return NextResponse.json({ isPlaying: false, item: null })
    }

    if (!response.ok) {
      if (response.status === 401) {
        console.warn(`⚠️ 401 error for user ${session.spotifyUserId} - token may need refresh`)
      }
      throw new Error(`Spotify API error: ${response.status}`)
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching current playing:", error)
    return NextResponse.json(
      { error: "Failed to fetch current playing track" },
      { status: 500 }
    )
  }
}