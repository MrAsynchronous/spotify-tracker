import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  // Verify this is a legitimate cron request
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const startTime = Date.now()
  console.log('🕐 Starting token refresh cron job...')

  try {
    // Find tokens that expire in the next 5 minutes
    const fiveMinutesFromNow = new Date(Date.now() + 5 * 60 * 1000).toISOString()
    
    const { data: expiringTokens, error } = await supabaseAdmin
      .from('spotify_active_tokens')
      .select(`
        spotify_user_id,
        access_token,
        expires_at,
        spotify_users!inner(
          spotify_refresh_token,
          is_tracking_enabled
        )
      `)
      .lt('expires_at', fiveMinutesFromNow)
      .eq('spotify_users.is_tracking_enabled', true)

    if (error) {
      console.error('❌ Error fetching expiring tokens:', error)
      return NextResponse.json({ error: 'Database error' }, { status: 500 })
    }

    if (!expiringTokens || expiringTokens.length === 0) {
      console.log('✅ No tokens need refreshing')
      return NextResponse.json({ 
        message: 'No tokens to refresh',
        duration: Date.now() - startTime 
      })
    }

    console.log(`🔄 Found ${expiringTokens.length} tokens to refresh`)

    const refreshResults = await Promise.allSettled(
      expiringTokens.map(tokenData => refreshUserToken(tokenData))
    )

    const successful = refreshResults.filter(r => r.status === 'fulfilled').length
    const failed = refreshResults.filter(r => r.status === 'rejected').length

    const duration = Date.now() - startTime
    console.log(`✅ Cron job completed in ${duration}ms - Success: ${successful}, Failed: ${failed}`)

    return NextResponse.json({
      message: 'Token refresh completed',
      total: expiringTokens.length,
      successful,
      failed,
      duration
    })

  } catch (error) {
    console.error('❌ Cron job failed:', error)
    return NextResponse.json(
      { error: 'Cron job failed', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}

async function refreshUserToken(tokenData: any) {
  const { spotify_user_id, spotify_users } = tokenData
  const refreshToken = spotify_users.spotify_refresh_token

  try {
    console.log(`🔄 Refreshing token for user ${spotify_user_id}`)

    // Call Spotify to refresh the token
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString('base64')}`
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken
      })
    })

    if (!response.ok) {
      const errorData = await response.text()
      throw new Error(`Spotify API error: ${response.status} - ${errorData}`)
    }

    const newTokenData = await response.json()

    // Update the database with new token
    const expiresAt = new Date(Date.now() + (newTokenData.expires_in * 1000)).toISOString()
    
    const { error: updateError } = await supabaseAdmin
      .from('spotify_active_tokens')
      .update({
        access_token: newTokenData.access_token,
        expires_at: expiresAt,
        last_refreshed_at: new Date().toISOString(),
        refresh_attempts: 0,
        last_error: null,
        updated_at: new Date().toISOString()
      })
      .eq('spotify_user_id', spotify_user_id)

    if (updateError) {
      throw new Error(`Database update error: ${updateError.message}`)
    }

    // If Spotify provided a new refresh token, update that too
    if (newTokenData.refresh_token && newTokenData.refresh_token !== refreshToken) {
      const { error: refreshUpdateError } = await supabaseAdmin
        .from('spotify_users')
        .update({
          spotify_refresh_token: newTokenData.refresh_token,
          updated_at: new Date().toISOString()
        })
        .eq('spotify_user_id', spotify_user_id)

      if (refreshUpdateError) {
        console.warn(`⚠️ Failed to update refresh token for user ${spotify_user_id}:`, refreshUpdateError)
      }
    }

    console.log(`✅ Successfully refreshed token for user ${spotify_user_id}`)
    return { spotify_user_id, success: true }

  } catch (error) {
    console.error(`❌ Failed to refresh token for user ${spotify_user_id}:`, error)
    
    // Update error count in database
    await supabaseAdmin
      .from('spotify_active_tokens')
      .update({
        refresh_attempts: supabaseAdmin.rpc('increment_refresh_attempts'),
        last_error: error instanceof Error ? error.message : String(error),
        updated_at: new Date().toISOString()
      })
      .eq('spotify_user_id', spotify_user_id)

    throw error
  }
}

// Also allow POST for testing
export { GET as POST }