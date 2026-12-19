// Configuración opcional de Supabase para PseudoUY.
// Para dejar tu instancia conectada por defecto para todo el grupo, completa url y anonKey aquí
// o configúrala directo desde el navegador en "Aula -> Configurar Nube (Supabase)...".

export const DEFAULT_SUPABASE_CONFIG = Object.freeze({
  url: "https://oeqcrgifczaegyrlkggc.supabase.co",
  anonKey: "sb_publishable_VYU2cfEO0cW_V8azLsrDCA_1q8Nvvq0"
});

export const SUPABASE_OVERRIDE_KEY = "pseint-web-supabase-config";

export function isValidSupabaseUrl(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") return Boolean(parsed.hostname);
    if (parsed.protocol === "http:" && (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function normalizeSupabaseConfig(raw = {}) {
  const urlRaw = String(raw?.url || "").trim().replace(/\/+$/g, "");
  const anonKey = String(raw?.anonKey || "").trim();
  if (!isValidSupabaseUrl(urlRaw) || !anonKey) {
    return { url: "", anonKey: "" };
  }
  return { url: urlRaw, anonKey };
}

export function isSupabaseConfigured(config = DEFAULT_SUPABASE_CONFIG) {
  const normalized = normalizeSupabaseConfig(config);
  return Boolean(normalized.url && normalized.anonKey);
}

export function getSupabaseConfig(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem?.(SUPABASE_OVERRIDE_KEY);
    if (raw) {
      const parsed = normalizeSupabaseConfig(JSON.parse(raw));
      if (isSupabaseConfigured(parsed)) {
        return { ...parsed, source: "localStorage" };
      }
    }
  } catch {
    // Ignorar configuración local corrupta
  }
  const fallback = normalizeSupabaseConfig(DEFAULT_SUPABASE_CONFIG);
  return { ...fallback, source: isSupabaseConfigured(fallback) ? "default" : "none" };
}

export function saveSupabaseConfig(raw, storage = globalThis.localStorage) {
  const normalized = normalizeSupabaseConfig(raw);
  if (!isSupabaseConfigured(normalized)) {
    throw new Error("Ingresa una Project URL válida (https://...) y una Anon Key de Supabase.");
  }
  storage?.setItem?.(SUPABASE_OVERRIDE_KEY, JSON.stringify(normalized));
  return { ...normalized, source: "localStorage" };
}

export function clearSupabaseConfig(storage = globalThis.localStorage) {
  storage?.removeItem?.(SUPABASE_OVERRIDE_KEY);
  const fallback = normalizeSupabaseConfig(DEFAULT_SUPABASE_CONFIG);
  return { ...fallback, source: isSupabaseConfigured(fallback) ? "default" : "none" };
}
