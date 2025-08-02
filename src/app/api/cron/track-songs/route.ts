import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export async function GET(request: NextRequest) {
  // Verify this is a legitimate cron request
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const startTime = Date.now()
  console.log('🎵 Starting song tracking cron job...')

  try {
    // Get all active users with valid tokens
    const { data: activeUsers, error } = await supabaseAdmin
      .from('spotify_active_tokens')
      .select(`
        spotify_user_id,
        access_token,
        expires_at,
        spotify_users!inner(
          display_name,
          is_tracking_enabled
        )
      `)
      .eq('spotify_users.is_tracking_enabled', true)
      .gt('expires_at', new Date().toISOString()) // Only users with valid tokens

    if (error) {
      console.error('❌ Error fetching active users:', error)
      return NextResponse.json({ error: 'Database error' }, { status: 500 })
    }

    if (!activeUsers || activeUsers.length === 0) {
      console.log('📭 No active users to track')
      return NextResponse.json({ 
        message: 'No active users to track',
        duration: Date.now() - startTime 
      })
    }

    console.log(`🎯 Tracking ${activeUsers.length} active users`)

    // Process users in smaller batches to respect Spotify rate limits
    const batchSize = 10 // Spotify allows ~100 requests per minute, so 10 every 10 seconds = 60/min
    const batches = []
    
    for (let i = 0; i < activeUsers.length; i += batchSize) {
      batches.push(activeUsers.slice(i, i + batchSize))
    }

    let totalTracked = 0
    let totalErrors = 0

    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex]
      console.log(`📦 Processing batch ${batchIndex + 1}/${batches.length} (${batch.length} users)`)

      const batchResults = await Promise.allSettled(
        batch.map(user => trackUserCurrentSong(user))
      )

      const batchTracked = batchResults.filter(r => r.status === 'fulfilled' && r.value).length
      const batchErrors = batchResults.filter(r => r.status === 'rejected').length

      totalTracked += batchTracked
      totalErrors += batchErrors

      // Add small delay between batches to spread out API calls
      if (batchIndex < batches.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 100))
      }
    }

    const duration = Date.now() - startTime
    console.log(`✅ Song tracking completed in ${duration}ms`)
    console.log(`📊 Results: ${totalTracked} tracked, ${totalErrors} errors`)

    return NextResponse.json({
      message: 'Song tracking completed',
      totalUsers: activeUsers.length,
      songsTracked: totalTracked,
      errors: totalErrors,
      duration
    })

  } catch (error) {
    console.error('❌ Song tracking cron job failed:', error)
    return NextResponse.json(
      { error: 'Cron job failed', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    )
  }
}

async function trackUserCurrentSong(userData: any) {
  const { spotify_user_id, access_token, spotify_users } = userData
  const displayName = spotify_users.display_name || spotify_user_id

  try {
    console.log(`🎧 Fetching current song for ${displayName} (${spotify_user_id})`)

    const response = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
      headers: {
        'Authorization': `Bearer ${access_token}`
      }
    })

    if (response.status === 204) {
      console.log(`⏸️  ${displayName}: No song currently playing`)
      return false // Not playing anything
    }

    if (response.status === 401) {
      console.warn(`🔑 ${displayName}: Token invalid (will be refreshed by token cron)`)
      return false
    }

    if (!response.ok) {
      console.error(`❌ ${displayName}: Spotify API error ${response.status}`)
      return false
    }

    const currentTrack = await response.json()

    if (!currentTrack || !currentTrack.item) {
      console.log(`📭 ${displayName}: No track data received`)
      return false
    }

    const track = currentTrack.item
    const trackInfo = {
      timestamp: new Date().toISOString(),
      user_id: spotify_user_id,
      user_name: displayName,
      track_id: track.id,
      track_name: track.name,
      artist_names: track.artists.map((a: any) => a.name),
      album_name: track.album.name,
      duration_ms: track.duration_ms,
      progress_ms: currentTrack.progress_ms,
      is_playing: currentTrack.is_playing,
      device_name: currentTrack.device?.name,
      device_type: currentTrack.device?.type,
      popularity: track.popularity,
      explicit: track.explicit
    }

    // TODO: Later this will write to ClickHouse
    // For now, just log the structured data
    console.log(`🎵 ${displayName}: "${track.name}" by ${track.artists.map((a: any) => a.name).join(', ')}`)
    console.log(`📊 Track Data:`, JSON.stringify(trackInfo, null, 2))

    // Update user tracking status
    await supabaseAdmin
      .from('user_tracking_status')
      .upsert({
        spotify_user_id,
        last_tracked_at: new Date().toISOString(),
        total_tracks_logged: supabaseAdmin.rpc('increment_tracks_logged'),
        consecutive_errors: 0,
        last_error: null
      }, {
        onConflict: 'spotify_user_id'
      })

    return true // Successfully tracked

  } catch (error) {
    console.error(`❌ Error tracking ${displayName}:`, error)
    
    // Update error count
    await supabaseAdmin
      .from('user_tracking_status')
      .upsert({
        spotify_user_id,
        last_error: error instanceof Error ? error.message : String(error),
        consecutive_errors: supabaseAdmin.rpc('increment_consecutive_errors')
      }, {
        onConflict: 'spotify_user_id'
      })

    throw error
  }
}

// Also allow POST for testing
export { GET as POST }