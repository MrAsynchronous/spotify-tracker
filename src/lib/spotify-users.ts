import { supabaseAdmin } from './supabase'

export interface SpotifyUser {
  id?: string
  spotify_user_id: string
  email?: string
  display_name?: string
  spotify_refresh_token: string
  is_tracking_enabled?: boolean
  created_at?: string
  updated_at?: string
}

export interface SpotifyActiveToken {
  spotify_user_id: string
  access_token: string
  expires_at: string
  last_refreshed_at?: string
  refresh_attempts?: number
  last_error?: string
}

export async function upsertSpotifyUser(userData: SpotifyUser) {
  console.log('🔍 Attempting to upsert Spotify user:', userData.spotify_user_id)
  
  const { data, error } = await supabaseAdmin
    .from('spotify_users')
    .upsert({
      spotify_user_id: userData.spotify_user_id,
      email: userData.email,
      display_name: userData.display_name,
      spotify_refresh_token: userData.spotify_refresh_token,
      is_tracking_enabled: userData.is_tracking_enabled ?? true,
      updated_at: new Date().toISOString()
    }, {
      onConflict: 'spotify_user_id'
    })
    .select()
    .single()

  if (error) {
    console.error('❌ Error upserting Spotify user:', {
      error,
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint
    })
    throw error
  }

  console.log('✅ Successfully upserted Spotify user:', data?.id)
  return data
}

export async function getSpotifyUser(spotifyUserId: string) {
  const { data, error } = await supabaseAdmin
    .from('spotify_users')
    .select('*')
    .eq('spotify_user_id', spotifyUserId)
    .single()

  if (error && error.code !== 'PGRST116') { // PGRST116 = not found
    console.error('Error fetching Spotify user:', error)
    throw error
  }

  return data
}

export async function upsertActiveToken(tokenData: SpotifyActiveToken) {
  const { data, error } = await supabaseAdmin
    .from('spotify_active_tokens')
    .upsert({
      spotify_user_id: tokenData.spotify_user_id,
      access_token: tokenData.access_token,
      expires_at: tokenData.expires_at,
      last_refreshed_at: new Date().toISOString(),
      refresh_attempts: 0,
      last_error: null,
      updated_at: new Date().toISOString()
    }, {
      onConflict: 'spotify_user_id'
    })
    .select()
    .single()

  if (error) {
    console.error('Error upserting active token:', error)
    throw error
  }

  return data
}

export async function getActiveToken(spotifyUserId: string) {
  const { data, error } = await supabaseAdmin
    .from('spotify_active_tokens')
    .select('*')
    .eq('spotify_user_id', spotifyUserId)
    .single()

  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching active token:', error)
    throw error
  }

  return data
}

export async function initializeUserTracking(spotifyUserId: string) {
  const { data, error } = await supabaseAdmin
    .from('user_tracking_status')
    .upsert({
      spotify_user_id: spotifyUserId,
      total_tracks_logged: 0,
      consecutive_errors: 0,
      created_at: new Date().toISOString()
    }, {
      onConflict: 'spotify_user_id'
    })
    .select()
    .single()

  if (error) {
    console.error('Error initializing user tracking:', error)
    throw error
  }

  return data
}