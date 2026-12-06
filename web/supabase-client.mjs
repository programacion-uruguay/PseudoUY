function translateSupabaseError(message, status = 0) {
  const raw = String(message || "").trim();
  const lower = raw.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Correo o contraseña incorrectos.";
  }
  if (lower.includes("user already registered") || lower.includes("already been registered")) {
    return "Ese correo electrónico ya está registrado.";
  }
  if (lower.includes("email not confirmed")) {
    return "Tu cuenta requiere confirmar el correo electrónico antes de ingresar.";
  }
  if (lower.includes("password should be at least")) {
    return "La contraseña debe tener al menos 6 caracteres.";
  }
  if (lower.includes("invalid format") || lower.includes("unable to validate email")) {
    return "Ingresa un correo electrónico válido.";
  }
  if (lower.includes("row-level security") || status === 403) {
    return "No tienes permisos para realizar esta acción en Supabase.";
  }
  if (status === 404 || lower.includes("could not find the table") || lower.includes("does not exist")) {
    return "Las tablas de PseudoUY aún no existen en ese proyecto Supabase (ejecuta supabase/schema.sql).";
  }
  return raw || `Error de conexión con Supabase (${status || "red"}).`;
}

async function parseResponsePayload(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function normalizeSessionPayload(raw) {
  if (!raw || typeof raw !== "object" || !raw.access_token) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = Number(raw.expires_at) || (nowSec + (Number(raw.expires_in) || 3600));
  return {
    access_token: String(raw.access_token),
    refresh_token: String(raw.refresh_token || ""),
    expires_at: expiresAt,
    token_type: String(raw.token_type || "bearer"),
    user: raw.user || null
  };
}

export function createSupabaseClient({
  url,
  anonKey,
  fetchImpl = globalThis.fetch,
  storage = globalThis.localStorage,
  sessionKey = "pseint-web-supabase-session"
} = {}) {
  const baseUrl = String(url || "").trim().replace(/\/+$/g, "");
  const apiKey = String(anonKey || "").trim();
  let session = null;
  let refreshPromise = null;

  try {
    const saved = storage?.getItem?.(sessionKey);
    if (saved) session = normalizeSessionPayload(JSON.parse(saved));
  } catch {
    session = null;
  }

  function persistSession(next) {
    session = normalizeSessionPayload(next);
    try {
      if (session) storage?.setItem?.(sessionKey, JSON.stringify(session));
      else storage?.removeItem?.(sessionKey);
    } catch {
      // Ignorar fallo de cuota en localStorage
    }
    return session;
  }

  async function authRequest(path, { method = "POST", body, token = "" } = {}) {
    if (!baseUrl || !apiKey) {
      throw new Error("Supabase no está configurado.");
    }
    if (typeof fetchImpl !== "function") {
      throw new Error("El entorno no soporta peticiones de red.");
    }
    const headers = {
      apikey: apiKey,
      Authorization: `Bearer ${token || apiKey}`
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }
    const response = await fetchImpl(`${baseUrl}/auth/v1/${path.replace(/^\/+/, "")}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const payload = await parseResponsePayload(response);
    if (!response.ok) {
      const msg = payload?.msg || payload?.error_description || payload?.message || payload?.error || "";
      throw new Error(translateSupabaseError(msg, response.status));
    }
    return payload;
  }

  async function refreshSession() {
    if (!session?.refresh_token) return null;
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      try {
        const payload = await authRequest("token?grant_type=refresh_token", {
          method: "POST",
          body: { refresh_token: session.refresh_token }
        });
        return persistSession(payload);
      } catch {
        persistSession(null);
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
    return refreshPromise;
  }

  async function getAccessToken({ forceRefresh = false } = {}) {
    if (!session) return "";
    const nowSec = Math.floor(Date.now() / 1000);
    if (forceRefresh || (session.expires_at && session.expires_at - nowSec < 60)) {
      const refreshed = await refreshSession();
      return refreshed?.access_token || "";
    }
    return session.access_token;
  }

  async function signUp({ email, password, displayName = "", groupName = "" }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const payload = await authRequest("signup", {
      method: "POST",
      body: {
        email: cleanEmail,
        password: String(password || ""),
        data: {
          display_name: String(displayName || "").trim(),
          group_name: String(groupName || "").trim()
        }
      }
    });
    const nextSession = normalizeSessionPayload(payload);
    if (nextSession) {
      persistSession(nextSession);
      return {
        user: nextSession.user || payload.user || null,
        session: nextSession,
        needsEmailConfirmation: false
      };
    }
    return {
      user: payload?.user || payload || null,
      session: null,
      needsEmailConfirmation: true
    };
  }

  async function signIn({ email, password }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const payload = await authRequest("token?grant_type=password", {
      method: "POST",
      body: {
        email: cleanEmail,
        password: String(password || "")
      }
    });
    const nextSession = persistSession(payload);
    if (!nextSession) {
      throw new Error("No se recibió una sesión válida desde Supabase.");
    }
    return { user: nextSession.user, session: nextSession };
  }

  async function signOut() {
    const token = session?.access_token;
    persistSession(null);
    if (token) {
      try {
        await authRequest("logout", { method: "POST", token });
      } catch {
        // Sesión local ya cerrada
      }
    }
  }

  async function fetchCurrentUser() {
    const token = await getAccessToken();
    if (!token) return null;
    try {
      const user = await authRequest("user", { method: "GET", token });
      if (session && user) {
        persistSession({ ...session, user });
      }
      return user;
    } catch {
      persistSession(null);
      return null;
    }
  }

  async function rest(pathWithQuery, { method = "GET", body, headers = {}, authRequired = false } = {}) {
    if (!baseUrl || !apiKey) {
      throw new Error("Supabase no está configurado.");
    }
    if (typeof fetchImpl !== "function") {
      throw new Error("El entorno no soporta peticiones de red.");
    }

    let token = await getAccessToken();
    if (authRequired && !token) {
      throw new Error("Debes iniciar sesión para completar esta acción.");
    }

    const cleanPath = String(pathWithQuery || "").replace(/^\/+/, "");
    const requestOnce = async (bearerToken) => {
      const reqHeaders = {
        apikey: apiKey,
        Authorization: `Bearer ${bearerToken || apiKey}`,
        ...headers
      };
      if (body !== undefined) {
        reqHeaders["Content-Type"] = "application/json";
      }
      return fetchImpl(`${baseUrl}/rest/v1/${cleanPath}`, {
        method,
        headers: reqHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined
      });
    };

    let response = await requestOnce(token);
    if (response.status === 401 && session?.refresh_token) {
      const refreshedToken = await getAccessToken({ forceRefresh: true });
      if (refreshedToken) {
        response = await requestOnce(refreshedToken);
      }
    }

    const payload = await parseResponsePayload(response);
    if (!response.ok) {
      const msg = payload?.message || payload?.hint || payload?.details || payload?.error || "";
      throw new Error(translateSupabaseError(msg, response.status));
    }
    return payload;
  }

  async function ping() {
    await rest("exercises?select=id&limit=1", { method: "GET", authRequired: false });
    return true;
  }

  return {
    get url() {
      return baseUrl;
    },
    getSession() {
      return session;
    },
    getAccessToken,
    signUp,
    signIn,
    signOut,
    refreshSession,
    fetchCurrentUser,
    rest,
    ping
  };
}
