import { getServerSession } from "next-auth"
import { NextResponse } from "next/server"
import { NextRequest } from "next/server"
import { authOptions } from "@/lib/auth"
import { getValidTokenForUser } from "@/lib/spotify-token-manager"

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions)
  
  if (!session?.spotifyUserId) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const timeRange = searchParams.get("time_range") || "medium_term"
  const limit = searchParams.get("limit") || "20"

  try {
    // Get fresh token from database (maintained by cron job)
    const tokenData = await getValidTokenForUser(session.spotifyUserId)
    if (!tokenData) {
      return NextResponse.json({ 
        error: "Token not available", 
        details: "Please try again in a moment - tokens are being refreshed automatically" 
      }, { status: 503 })
    }

    const response = await fetch(
      `https://api.spotify.com/v1/me/top/tracks?time_range=${timeRange}&limit=${limit}`,
      {
        headers: {
          "Authorization": `Bearer ${tokenData.access_token}`
        }
      }
    )

    if (response.ok) {
      const data = await response.json()
      return NextResponse.json(data)
    }

    // Handle specific error types
    if (response.status === 401) {
      console.warn(`⚠️ 401 error for user ${session.spotifyUserId} - token may need refresh`)
      return NextResponse.json({ 
        error: "Authentication failed", 
        details: "Token may be invalid - will be refreshed automatically" 
      }, { status: 401 })
    }

    if (response.status === 403) {
      const errorData = await response.text()
      console.warn("Spotify API 403 (insufficient data or permissions):", errorData)
      return NextResponse.json({ 
        error: "Insufficient listening history or permissions", 
        details: "You may need more listening history for top tracks data" 
      }, { status: 403 })
    }

    // For other errors, just return them (cron job will handle token issues)
    const errorData = await response.text()
    console.error("Spotify API Error:", { status: response.status, body: errorData })
    
    return NextResponse.json({
      error: "Spotify API error",
      details: `Status ${response.status}: ${errorData}`,
      retryAdvice: response.status >= 500 ? "Please try again in a moment" : "Check your Spotify account status"
    }, { status: response.status >= 500 ? 503 : response.status })

  } catch (error) {
    console.error("Error fetching top tracks:", error)
    return NextResponse.json(
      { error: "Failed to fetch top tracks", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}