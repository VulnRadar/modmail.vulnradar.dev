// Discord OAuth2 configuration and helpers

const DISCORD_API_BASE = "https://discord.com/api/v10"
const DISCORD_CDN = "https://cdn.discordapp.com"

export interface DiscordUser {
  id: string
  username: string
  avatar: string | null
  global_name: string | null
  email?: string
}

export interface DiscordTokenResponse {
  access_token: string
  token_type: string
  expires_in: number
  refresh_token: string
  scope: string
}

export function getDiscordOAuthUrl(state?: string): string {
  const clientId = process.env.DISCORD_CLIENT_ID
  const redirectUri = process.env.DISCORD_REDIRECT_URI || `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/callback`
  
  if (!clientId) {
    throw new Error("DISCORD_CLIENT_ID is not configured")
  }
  
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify",
    ...(state && { state }),
  })
  
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`
}

export async function exchangeCode(code: string): Promise<DiscordTokenResponse> {
  const clientId = process.env.DISCORD_CLIENT_ID
  const clientSecret = process.env.DISCORD_CLIENT_SECRET
  const redirectUri = process.env.DISCORD_REDIRECT_URI || `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/callback`
  
  if (!clientId || !clientSecret) {
    throw new Error("Discord OAuth credentials not configured")
  }
  
  const response = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  })
  
  if (!response.ok) {
    const error = await response.text()
    console.error("Discord token exchange failed:", error)
    throw new Error("Failed to exchange code for token")
  }
  
  return response.json()
}

export async function getDiscordUser(accessToken: string): Promise<DiscordUser> {
  const response = await fetch(`${DISCORD_API_BASE}/users/@me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })
  
  if (!response.ok) {
    throw new Error("Failed to fetch Discord user")
  }
  
  return response.json()
}

export function getAvatarUrl(user: DiscordUser): string | null {
  if (!user.avatar) {
    // Default avatar based on user id (new Discord system)
    const defaultAvatarIndex = Number(BigInt(user.id) >> BigInt(22)) % 6
    return `${DISCORD_CDN}/embed/avatars/${defaultAvatarIndex}.png`
  }
  
  const extension = user.avatar.startsWith("a_") ? "gif" : "png"
  return `${DISCORD_CDN}/avatars/${user.id}/${user.avatar}.${extension}`
}

export async function refreshAccessToken(refreshToken: string): Promise<DiscordTokenResponse> {
  const clientId = process.env.DISCORD_CLIENT_ID
  const clientSecret = process.env.DISCORD_CLIENT_SECRET
  
  if (!clientId || !clientSecret) {
    throw new Error("Discord OAuth credentials not configured")
  }
  
  const response = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  })
  
  if (!response.ok) {
    throw new Error("Failed to refresh token")
  }
  
  return response.json()
}
