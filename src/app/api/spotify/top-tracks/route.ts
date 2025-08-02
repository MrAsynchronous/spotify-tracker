import { getServerSession } from "next-auth"
import { NextResponse } from "next/server"
import { NextRequest } from "next/server"
import { authOptions } from "@/lib/auth"

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions)
  
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const timeRange = searchParams.get("time_range") || "medium_term"
  const limit = searchParams.get("limit") || "20"

  try {
    const response = await fetch(
      `https://api.spotify.com/v1/me/top/tracks?time_range=${timeRange}&limit=${limit}`,
      {
        headers: {
          "Authorization": `Bearer ${session.accessToken}`
        }
      }
    )

    if (!response.ok) {
      const errorData = await response.text()
      console.error("Spotify API Error Details:", {
        status: response.status,
        statusText: response.statusText,
        body: errorData,
        url: response.url
      })
      throw new Error(`Spotify API error: ${response.status} - ${errorData}`)
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching top tracks:", error)
    return NextResponse.json(
      { error: "Failed to fetch top tracks", details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}