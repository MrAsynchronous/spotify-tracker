import { getServerSession } from "next-auth"
import { NextResponse } from "next/server"
import { authOptions } from "@/lib/auth"

export async function GET() {
  const session = await getServerSession(authOptions)
  
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  try {
    // Check user profile to see what scopes we have
    const response = await fetch("https://api.spotify.com/v1/me", {
      headers: {
        "Authorization": `Bearer ${session.accessToken}`
      }
    })

    if (!response.ok) {
      const errorData = await response.text()
      return NextResponse.json({
        error: "Failed to fetch user profile",
        status: response.status,
        details: errorData
      })
    }

    const userData = await response.json()
    
    return NextResponse.json({
      session: {
        user: session.user,
        hasAccessToken: !!session.accessToken,
        hasRefreshToken: !!session.refreshToken,
        expiresAt: session.expiresAt
      },
      spotifyUser: userData,
      tokenLength: session.accessToken?.length || 0
    })
  } catch (error) {
    console.error("Debug error:", error)
    return NextResponse.json({
      error: "Debug failed",
      details: error instanceof Error ? error.message : String(error)
    })
  }
}