import { getActiveToken } from './spotify-users'

export interface ValidToken {
  access_token: string
  expires_at: string
  spotify_user_id: string
}

// Simple in-memory cache to reduce database calls
const tokenCache = new Map<string, { token: ValidToken; cachedAt: number }>()

export async function getValidTokenForUser(spotifyUserId: string): Promise<ValidToken | null> {
  try {
    // Check in-memory cache first (valid for 30 seconds)
    const cached = tokenCache.get(spotifyUserId)
    if (cached && Date.now() - cached.cachedAt < 30 * 1000) {
      console.log(`🔄 Using cached token for user ${spotifyUserId}`)
      return cached.token
    }

    // Get token from database (cron job keeps these fresh)
    const activeToken = await getActiveToken(spotifyUserId)
    
    if (!activeToken) {
      console.error(`❌ No active token found for user ${spotifyUserId}`)
      return null
    }

    // Check if token is still valid (should be, thanks to cron job)
    if (new Date(activeToken.expires_at) <= new Date()) {
      console.warn(`⚠️ Token expired for user ${spotifyUserId} - cron job may be failing`)
      return null
    }

    const validToken = {
      access_token: activeToken.access_token,
      expires_at: activeToken.expires_at,
      spotify_user_id: spotifyUserId
    }
    
    // Cache the token
    tokenCache.set(spotifyUserId, { token: validToken, cachedAt: Date.now() })
    
    return validToken

  } catch (error) {
    console.error(`❌ Error getting token for user ${spotifyUserId}:`, error)
    return null
  }
}