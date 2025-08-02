require('dotenv').config();
const express = require('express');
const axios = require('axios');
const https = require('https');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Spotify API credentials
const CLIENT_ID = process.env.SPOTIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SPOTIFY_CLIENT_SECRET;
const REDIRECT_URI = process.env.SPOTIFY_REDIRECT_URI;

// In-memory token storage
let accessToken = null;
let refreshToken = null;
let tokenExpiry = null;

// Spotify API scopes needed
const SCOPES = 'user-read-currently-playing user-read-playback-state';

// Generate Spotify authorization URL
function getAuthUrl() {
  console.log('🔍 Using redirect URI:', REDIRECT_URI);
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    scope: SCOPES,
    redirect_uri: REDIRECT_URI,
  });
  return `https://accounts.spotify.com/authorize?${params}`;
}

// Exchange authorization code for tokens
async function getTokens(code) {
  try {
    const response = await axios.post('https://accounts.spotify.com/api/token', 
      new URLSearchParams({
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: REDIRECT_URI,
      }), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')}`,
        }
      }
    );

    accessToken = response.data.access_token;
    refreshToken = response.data.refresh_token;
    tokenExpiry = Date.now() + (response.data.expires_in * 1000);
    
    console.log('✅ Tokens obtained successfully');
    return response.data;
  } catch (error) {
    console.error('❌ Error getting tokens:', error.response?.data || error.message);
    throw error;
  }
}

// Refresh access token
async function refreshAccessToken() {
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  try {
    const response = await axios.post('https://accounts.spotify.com/api/token',
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString('base64')}`,
        }
      }
    );

    accessToken = response.data.access_token;
    tokenExpiry = Date.now() + (response.data.expires_in * 1000);
    
    if (response.data.refresh_token) {
      refreshToken = response.data.refresh_token;
    }

    console.log('✅ Token refreshed successfully');
  } catch (error) {
    console.error('❌ Error refreshing token:', error.response?.data || error.message);
    throw error;
  }
}

// Check if token needs refresh
async function ensureValidToken() {
  if (!accessToken || Date.now() >= tokenExpiry - 60000) {
    await refreshAccessToken();
  }
}

// Get currently playing track
async function getCurrentlyPlaying() {
  try {
    await ensureValidToken();
    
    const response = await axios.get('https://api.spotify.com/v1/me/player/currently-playing', {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      }
    });

    return response.data;
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('🔄 Token expired, attempting refresh...');
      await refreshAccessToken();
      return getCurrentlyPlaying();
    }
    throw error;
  }
}

// Format track data for display
function formatTrackData(trackData) {
  if (!trackData || !trackData.item) {
    return 'No track currently playing';
  }

  const track = trackData.item;
  const device = trackData.device;
  const progress = Math.floor(trackData.progress_ms / 1000);
  const duration = Math.floor(track.duration_ms / 1000);
  
  return {
    track: track.name,
    artist: track.artists.map(a => a.name).join(', '),
    album: track.album.name,
    isPlaying: trackData.is_playing,
    progress: `${Math.floor(progress / 60)}:${(progress % 60).toString().padStart(2, '0')}`,
    duration: `${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, '0')}`,
    device: device?.name || 'Unknown',
    deviceType: device?.type || 'Unknown'
  };
}

// Routes
app.get('/', (req, res) => {
  if (!accessToken) {
    const authUrl = getAuthUrl();
    res.send(`
      <h1>Spotify API Test</h1>
      <p>Please authorize the app to access your Spotify data:</p>
      <a href="${authUrl}" style="background: #1db954; color: white; padding: 10px 20px; text-decoration: none; border-radius: 25px;">Authorize with Spotify</a>
    `);
  } else {
    res.send(`
      <h1>Spotify API Test</h1>
      <p>✅ Authorized! You can now test the API.</p>
      <div style="margin: 20px 0;">
        <a href="/current" style="background: #1db954; color: white; padding: 10px 20px; text-decoration: none; border-radius: 25px; margin-right: 10px;">Get Current Song</a>
        <a href="/current-json" style="background: #333; color: white; padding: 10px 20px; text-decoration: none; border-radius: 25px;">Get JSON Data</a>
      </div>
      <p><a href="/test-loop">Start Test Loop (10 seconds)</a></p>
    `);
  }
});

app.get('/callback', async (req, res) => {
  const { code, error } = req.query;

  if (error) {
    res.send(`<h1>Authorization Error</h1><p>${error}</p>`);
    return;
  }

  try {
    await getTokens(code);
    res.redirect('/');
  } catch (error) {
    res.send(`<h1>Error</h1><p>${error.message}</p>`);
  }
});

app.get('/current', async (req, res) => {
  if (!accessToken) {
    res.send('<h1>Error</h1><p>Please authorize first</p><a href="/">Go back</a>');
    return;
  }

  try {
    const currentTrack = await getCurrentlyPlaying();
    const formatted = formatTrackData(currentTrack);
    
    if (typeof formatted === 'string') {
      res.send(`<h1>Current Track</h1><p>${formatted}</p><a href="/">Back</a>`);
    } else {
      res.send(`
        <h1>Currently ${formatted.isPlaying ? 'Playing' : 'Paused'}</h1>
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
          <h2 style="margin: 0; color: #1db954;">${formatted.track}</h2>
          <p style="margin: 5px 0; color: #666; font-size: 18px;">by ${formatted.artist}</p>
          <p style="margin: 5px 0; color: #888;">from "${formatted.album}"</p>
          <p style="margin: 10px 0;"><strong>Progress:</strong> ${formatted.progress} / ${formatted.duration}</p>
          <p style="margin: 5px 0;"><strong>Device:</strong> ${formatted.device} (${formatted.deviceType})</p>
          <p style="margin: 10px 0;"><strong>Status:</strong> ${formatted.isPlaying ? '▶️ Playing' : '⏸️ Paused'}</p>
        </div>
        <p><a href="/current">Refresh</a> | <a href="/">Back</a></p>
      `);
    }
  } catch (error) {
    res.send(`<h1>Error</h1><p>${error.message}</p><a href="/">Back</a>`);
  }
});

app.get('/current-json', async (req, res) => {
  if (!accessToken) {
    res.json({ error: 'Not authorized' });
    return;
  }

  try {
    const currentTrack = await getCurrentlyPlaying();
    const formatted = formatTrackData(currentTrack);
    
    res.json({
      success: true,
      timestamp: new Date().toISOString(),
      data: formatted,
      raw: currentTrack
    });
  } catch (error) {
    res.json({ 
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

app.get('/test-loop', async (req, res) => {
  if (!accessToken) {
    res.send('<h1>Error</h1><p>Please authorize first</p><a href="/">Go back</a>');
    return;
  }

  res.send(`
    <h1>Testing API Loop</h1>
    <p>Fetching current song every 2 seconds for 10 seconds...</p>
    <div id="results" style="font-family: monospace; background: #f5f5f5; padding: 20px; margin: 20px 0;"></div>
    <a href="/">Back</a>
    
    <script>
      const results = document.getElementById('results');
      let count = 0;
      const maxCount = 5;
      
      async function fetchCurrent() {
        try {
          const response = await fetch('/current-json');
          const data = await response.json();
          const timestamp = new Date().toLocaleTimeString();
          
          results.innerHTML += timestamp + ': ';
          if (data.success && typeof data.data === 'object') {
            results.innerHTML += data.data.artist + ' - ' + data.data.track + ' (' + (data.data.isPlaying ? 'Playing' : 'Paused') + ')\\n';
          } else {
            results.innerHTML += (data.data || 'No track playing') + '\\n';
          }
          
          count++;
          if (count < maxCount) {
            setTimeout(fetchCurrent, 2000);
          } else {
            results.innerHTML += '\\nTest completed!\\n';
          }
        } catch (error) {
          results.innerHTML += 'Error: ' + error.message + '\\n';
        }
      }
      
      fetchCurrent();
    </script>
  `);
});

app.listen(PORT, () => {
  console.log(`🚀 Spotify API Test Server running on http://localhost:${PORT}`);
  console.log('📝 This is a simple test version without ClickHouse');
  console.log('🎵 Visit the URL to authorize and test the Spotify API');
  console.log('⚠️  If you get redirect URI errors, use HTTPS or update your Spotify app settings');
});

// Alternative HTTPS server (uncomment if needed)
/*
const httpsOptions = {
  key: fs.readFileSync('key.pem'),
  cert: fs.readFileSync('cert.pem')
};

https.createServer(httpsOptions, app).listen(3001, () => {
  console.log('🔒 HTTPS Server running on https://localhost:3001');
});
*/

// Log current track to console every 3 seconds when running
if (process.argv.includes('--auto-log')) {
  setInterval(async () => {
    if (accessToken) {
      try {
        const currentTrack = await getCurrentlyPlaying();
        const formatted = formatTrackData(currentTrack);
        
        if (typeof formatted === 'object') {
          console.log(`🎵 ${formatted.artist} - ${formatted.track} (${formatted.isPlaying ? 'Playing' : 'Paused'})`);
        } else {
          console.log(`⏸️  ${formatted}`);
        }
      } catch (error) {
        console.error('❌ Error:', error.message);
      }
    }
  }, 3000);
}