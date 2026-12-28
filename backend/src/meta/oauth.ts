const META_GRAPH_VERSION = "v21.0";

export interface ConnectedInstagramAccount {
  externalAccountId: string;
  username: string | null;
  displayName: string | null;
  accessToken: string;
  tokenExpiresAt: Date | null;
}

export interface ConnectedFacebookPage {
  externalAccountId: string;
  displayName: string | null;
  accessToken: string;
  tokenExpiresAt: Date | null;
}

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getOAuthCallbackBaseUrl(): string {
  const url =
    process.env.OAUTH_REDIRECT_BASE_URL?.trim() ||
    process.env.FRONTEND_ORIGIN?.split(",")[0]?.trim() ||
    "http://localhost:5173";
  return url.replace(/\/+$/, "");
}

// ============================================================================
// 1. INSTAGRAM BUSINESS LOGIN (Direct IG OAuth — no Facebook Page required)
// ============================================================================

export function buildInstagramAuthUrl(state: string): string {
  const clientId = requireEnv("META_INSTAGRAM_APP_ID");
  const redirectUri = `${getOAuthCallbackBaseUrl()}/api/channels/instagram/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "instagram_business_basic,instagram_business_manage_messages",
    state,
  });

  return `https://www.instagram.com/oauth/authorize?${params.toString()}`;
}

export async function exchangeInstagramCode(
  code: string,
): Promise<ConnectedInstagramAccount> {
  const clientId = requireEnv("META_INSTAGRAM_APP_ID");
  const clientSecret = requireEnv("META_INSTAGRAM_APP_SECRET");
  const redirectUri = `${getOAuthCallbackBaseUrl()}/api/channels/instagram/callback`;

  // Step 1: Exchange authorization code for short-lived IG user token (~1 hour)
  const form = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
    code,
  });

  const shortRes = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });

  const shortData = (await shortRes.json()) as {
    access_token?: string;
    user_id?: string | number;
    error_message?: string;
    error?: { message?: string };
  };

  if (!shortRes.ok || !shortData.access_token) {
    throw new Error(
      shortData.error_message ||
        shortData.error?.message ||
        "Failed to exchange Instagram authorization code.",
    );
  }

  // Step 2: Upgrade short-lived token to 60-day long-lived IG token
  const longParams = new URLSearchParams({
    grant_type: "ig_exchange_token",
    client_secret: clientSecret,
    access_token: shortData.access_token,
  });

  const longRes = await fetch(
    `https://graph.instagram.com/access_token?${longParams.toString()}`,
  );
  const longData = (await longRes.json()) as {
    access_token?: string;
    expires_in?: number;
    error?: { message?: string };
  };

  const finalToken =
    longRes.ok && longData.access_token
      ? longData.access_token
      : shortData.access_token;

  const expiresInSec =
    longRes.ok && typeof longData.expires_in === "number"
      ? longData.expires_in
      : 3600;
  const tokenExpiresAt = new Date(Date.now() + expiresInSec * 1000);

  // Step 3: Fetch IG Professional Account ID (user_id matches webhook recipient.id)
  const profileParams = new URLSearchParams({
    fields: "user_id,username,name",
    access_token: finalToken,
  });
  const profileRes = await fetch(
    `https://graph.instagram.com/${META_GRAPH_VERSION}/me?${profileParams.toString()}`,
  );
  const profile = (await profileRes.json()) as {
    id?: string;
    user_id?: string;
    username?: string;
    name?: string;
    error?: { message?: string };
  };

  if (!profileRes.ok || (!profile.user_id && !profile.id)) {
    throw new Error(
      profile.error?.message || "Failed to fetch Instagram account profile.",
    );
  }

  const externalAccountId = String(
    profile.user_id || profile.id || shortData.user_id,
  );

  // Step 4: Best-effort subscribe this IG account to inbound message webhooks
  try {
    const subParams = new URLSearchParams({
      subscribed_fields: "messages",
      access_token: finalToken,
    });
    await fetch(
      `https://graph.instagram.com/${META_GRAPH_VERSION}/me/subscribed_apps?${subParams.toString()}`,
      { method: "POST" },
    );
  } catch (err) {
    console.warn("Instagram webhook subscription warning:", err);
  }

  return {
    externalAccountId,
    username: profile.username ?? null,
    displayName: profile.name || profile.username || null,
    accessToken: finalToken,
    tokenExpiresAt,
  };
}

// ============================================================================
// 2. FACEBOOK PAGE LOGIN (Messenger DMs via Facebook Graph API)
// ============================================================================

export function buildFacebookAuthUrl(state: string): string {
  const clientId = requireEnv("META_APP_ID");
  const redirectUri = `${getOAuthCallbackBaseUrl()}/api/channels/facebook/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "pages_show_list,pages_messaging,pages_manage_metadata",
    state,
  });
  return `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth?${params.toString()}`;
}

export async function exchangeFacebookCodeForUserToken(
  code: string,
): Promise<string> {
  const clientId = requireEnv("META_APP_ID");
  const clientSecret = requireEnv("META_APP_SECRET");
  const redirectUri = `${getOAuthCallbackBaseUrl()}/api/channels/facebook/callback`;

  // Step 1: Exchange code for short-lived Facebook User Access Token
  const shortParams = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    code,
  });

  const shortRes = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token?${shortParams.toString()}`,
  );
  const shortData = (await shortRes.json()) as {
    access_token?: string;
    error?: { message?: string };
  };
  if (!shortRes.ok || !shortData.access_token) {
    throw new Error(
      shortData.error?.message ||
        "Failed to exchange Facebook authorization code.",
    );
  }

  // Step 2: Upgrade to Long-Lived User Token (Page tokens derived from this don't expire!)
  const longParams = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: clientId,
    client_secret: clientSecret,
    fb_exchange_token: shortData.access_token,
  });

  const longRes = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token?${longParams.toString()}`,
  );
  const longData = (await longRes.json()) as {
    access_token?: string;
    error?: { message?: string };
  };

  return longRes.ok && longData.access_token
    ? longData.access_token
    : shortData.access_token;
}

export async function fetchFacebookPages(
  userToken: string,
): Promise<ConnectedFacebookPage[]> {
  const pagesParams = new URLSearchParams({
    fields: "id,name,access_token",
    access_token: userToken,
  });

  const pagesRes = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/me/accounts?${pagesParams.toString()}`,
  );
  const pagesData = (await pagesRes.json()) as {
    data?: Array<{ id?: string; name?: string; access_token?: string }>;
    error?: { message?: string };
  };
  if (!pagesRes.ok || !Array.isArray(pagesData.data)) {
    throw new Error(
      pagesData.error?.message || "Failed to list Facebook Pages.",
    );
  }

  return pagesData.data
    .filter((p): p is { id: string; name?: string; access_token: string } =>
      Boolean(p.id && p.access_token),
    )
    .map((p) => ({
      externalAccountId: p.id,
      displayName: p.name ?? null,
      accessToken: p.access_token,
      tokenExpiresAt: null, // Page tokens derived from long-lived user tokens do not expire
    }));
}

export async function subscribeFacebookPage(
  pageId: string,
  pageAccessToken: string,
): Promise<void> {
  try {
    const subParams = new URLSearchParams({
      subscribed_fields: "messages,messaging_postbacks",
      access_token: pageAccessToken,
    });
    await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${pageId}/subscribed_apps?${subParams.toString()}`,
      { method: "POST" },
    );
  } catch (err) {
    console.warn(`Facebook Page ${pageId} webhook subscribe warning:`, err);
  }
}
