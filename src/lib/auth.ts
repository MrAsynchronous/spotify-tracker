import { NextAuthOptions } from "next-auth"
import SpotifyProvider from "next-auth/providers/spotify"
import { upsertSpotifyUser, upsertActiveToken, initializeUserTracking } from "./spotify-users"

export const authOptions: NextAuthOptions = {
  providers: [
    SpotifyProvider({
      clientId: process.env.SPOTIFY_CLIENT_ID!,
      clientSecret: process.env.SPOTIFY_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: "user-read-currently-playing user-read-playback-state user-top-read"
        }
      }
    })
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider === "spotify" && account.refresh_token) {
        try {
          // Save user and refresh token to Supabase
          await upsertSpotifyUser({
            spotify_user_id: user.id!,
            email: user.email || undefined,
            display_name: user.name || undefined,
            spotify_refresh_token: account.refresh_token,
            is_tracking_enabled: true
          })

          // Save initial access token
          const expiresAt = new Date(Date.now() + (account.expires_in! * 1000)).toISOString()
          await upsertActiveToken({
            spotify_user_id: user.id!,
            access_token: account.access_token!,
            expires_at: expiresAt
          })

          // Initialize tracking status
          await initializeUserTracking(user.id!)

          console.log(`✅ Saved Spotify user ${user.id} to database`)
        } catch (error) {
          console.error("❌ Error saving Spotify user to database:", error)
          // Still allow sign in even if database save fails
        }
      }
      return true
    },
    async jwt({ token, account, user }) {
      if (account) {
        token.accessToken = account.access_token
        token.refreshToken = account.refresh_token
        token.expiresAt = account.expires_at
        token.spotifyUserId = user?.id
      }
      return token
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken as string
      session.refreshToken = token.refreshToken as string
      session.expiresAt = token.expiresAt as number
      session.spotifyUserId = token.spotifyUserId as string
      return session
    }
  },
  pages: {
    signIn: '/auth/signin'
  }
}