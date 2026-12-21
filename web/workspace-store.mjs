import { DEFAULT_EXERCISES } from "./exercises-catalog.mjs";
import { createSupabaseClient } from "./supabase-client.mjs";
import { isSupabaseConfigured, normalizeSupabaseConfig } from "./supabase-config.mjs";

export const LOCAL_CLOUD_STORAGE_KEY = "pseint-web-cloud-local-v1";

const VALID_KINDS = new Set(["run", "grader", "submission"]);
const VALID_STATUSES = new Set(["completed", "passed", "failed", "error"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value) {
  return UUID_RE.test(String(value || "").trim());
}

function cloneExercise(ex) {
  return {
    id: String(ex.id),
    slug: String(ex.slug || ""),
    title: String(ex.title || "Ejercicio"),
    level: String(ex.level || "Nivel 1 · Básico"),
    description: String(ex.description || ""),
    starter_code: String(ex.starter_code || ""),
    profile_name: String(ex.profile_name || "Flexible"),
    ignore_case: Boolean(ex.ignore_case),
    published: ex.published !== false,
    sort_order: Number.isFinite(Number(ex.sort_order)) ? Number(ex.sort_order) : 100,
    test_cases: Array.isArray(ex.test_cases)
      ? ex.test_cases.map((tc, index) => ({
          name: String(tc?.name || `Caso ${index + 1}`),
          input: String(tc?.input ?? ""),
          expected: String(tc?.expected ?? "")
        }))
      : []
  };
}

export function normalizeExerciseInput(raw = {}) {
  const title = String(raw?.title || "").trim();
  if (!title) {
    throw new Error("El título del ejercicio es obligatorio.");
  }
  const casesRaw = Array.isArray(raw?.test_cases) ? raw.test_cases : [];
  const testCases = casesRaw.map((tc, idx) => ({
    name: String(tc?.name || `Caso ${idx + 1}`).trim() || `Caso ${idx + 1}`,
    input: String(tc?.input ?? ""),
    expected: String(tc?.expected ?? "")
  }));

  const slugBase = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return {
    id: raw?.id ? String(raw.id) : "",
    slug: String(raw?.slug || slugBase || `ejercicio-${Date.now()}`),
    title,
    level: String(raw?.level || "Nivel 1 · Básico").trim() || "Nivel 1 · Básico",
    description: String(raw?.description || "").trim(),
    starter_code: String(raw?.starter_code ?? ""),
    profile_name: String(raw?.profile_name || "Flexible").trim() || "Flexible",
    ignore_case: Boolean(raw?.ignore_case),
    published: raw?.published !== false,
    sort_order: Number.isFinite(Number(raw?.sort_order)) ? Math.round(Number(raw.sort_order)) : 100,
    test_cases: testCases
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildAttemptsCsv(attempts = []) {
  const headers = [
    "Fecha",
    "Estudiante",
    "Correo",
    "Grupo",
    "Ejercicio",
    "Archivo",
    "Tipo",
    "Estado",
    "Casos Aprobados",
    "Total Casos",
    "Puntaje %",
    "Perfil",
    "Error"
  ];
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const item of attempts || []) {
    const row = [
      item?.created_at || "",
      item?.student_name || item?.display_name || "",
      item?.student_email || "",
      item?.student_group || "",
      item?.exercise_title || "",
      item?.work_title || "",
      item?.kind || "",
      item?.status || "",
      item?.passed_cases ?? 0,
      item?.total_cases ?? 0,
      item?.score_percent ?? 0,
      item?.profile_name || "",
      item?.error_message || ""
    ];
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return `\uFEFF${lines.join("\n")}\n`;
}

function generateLocalId(prefix = "id") {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

async function hashLocalPassword(password, salt) {
  const raw = `pseudoUy:${salt}:${String(password ?? "")}`;
  if (globalThis.crypto?.subtle && typeof TextEncoder !== "undefined") {
    const bytes = new TextEncoder().encode(raw);
    const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Fallback determinístico sin WebCrypto (por ej. contexto HTTP no seguro)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (code + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

function normalizeAttemptRecord(raw, studentInfo = null) {
  const kind = VALID_KINDS.has(raw?.kind) ? raw.kind : "run";
  const status = VALID_STATUSES.has(raw?.status) ? raw.status : "completed";
  const passed = Math.max(0, Math.round(Number(raw?.passedCases ?? raw?.passed_cases ?? 0) || 0));
  const total = Math.max(0, Math.round(Number(raw?.totalCases ?? raw?.total_cases ?? 0) || 0));
  const score = Math.max(
    0,
    Math.min(100, Math.round(Number(raw?.scorePercent ?? raw?.score_percent ?? (total > 0 ? (passed / total) * 100 : 0)) || 0))
  );
  const profileObj = raw?.profiles || raw?.student || studentInfo || null;
  return {
    id: String(raw?.id || ""),
    user_id: String(raw?.user_id || ""),
    exercise_id: raw?.exerciseId ?? raw?.exercise_id ?? null,
    exercise_title: String(raw?.exerciseTitle ?? raw?.exercise_title ?? "").trim(),
    work_title: String(raw?.workTitle ?? raw?.work_title ?? "sin_titulo.psc").trim() || "sin_titulo.psc",
    code: String(raw?.code ?? ""),
    kind,
    status,
    passed_cases: passed,
    total_cases: total,
    score_percent: score,
    output_preview: String(raw?.outputPreview ?? raw?.output_preview ?? "").slice(0, 2000),
    error_message: String(raw?.errorMessage ?? raw?.error_message ?? "").slice(0, 1000),
    profile_name: String(raw?.profileName ?? raw?.profile_name ?? "Flexible"),
    details: Array.isArray(raw?.details) ? raw.details : [],
    created_at: String(raw?.created_at || new Date().toISOString()),
    student_name: String(raw?.student_name || profileObj?.display_name || "Estudiante"),
    student_email: String(raw?.student_email || profileObj?.email || ""),
    student_group: String(raw?.student_group || profileObj?.group_name || "")
  };
}

function normalizeWorkRecord(raw, studentInfo = null) {
  const profileObj = raw?.profiles || raw?.student || studentInfo || null;
  return {
    id: String(raw?.id || ""),
    user_id: String(raw?.user_id || ""),
    title: String(raw?.title || "sin_titulo.psc").trim() || "sin_titulo.psc",
    code: String(raw?.code ?? ""),
    profile_name: String(raw?.profileName ?? raw?.profile_name ?? "Flexible"),
    notes: String(raw?.notes ?? ""),
    created_at: String(raw?.created_at || new Date().toISOString()),
    updated_at: String(raw?.updated_at || raw?.created_at || new Date().toISOString()),
    student_name: String(raw?.student_name || profileObj?.display_name || "Estudiante"),
    student_email: String(raw?.student_email || profileObj?.email || ""),
    student_group: String(raw?.student_group || profileObj?.group_name || "")
  };
}

function createLocalWorkspaceStore({ storage = globalThis.localStorage } = {}) {
  let memoryFallback = null;

  function readDb() {
    let parsed = null;
    try {
      const raw = storage?.getItem?.(LOCAL_CLOUD_STORAGE_KEY);
      if (raw) parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (!parsed && memoryFallback) parsed = memoryFallback;
    if (!parsed || typeof parsed !== "object") {
      parsed = {
        users: [],
        sessionUserId: null,
        works: [],
        exercises: DEFAULT_EXERCISES.map(cloneExercise),
        attempts: []
      };
      writeDb(parsed);
    }
    if (!Array.isArray(parsed.users)) parsed.users = [];
    if (!Array.isArray(parsed.works)) parsed.works = [];
    if (!Array.isArray(parsed.exercises) || parsed.exercises.length === 0) {
      parsed.exercises = DEFAULT_EXERCISES.map(cloneExercise);
    }
    if (!Array.isArray(parsed.attempts)) parsed.attempts = [];
    return parsed;
  }

  function writeDb(db) {
    memoryFallback = db;
    try {
      storage?.setItem?.(LOCAL_CLOUD_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Fallback en memoria ya actualizado
    }
  }

  function sanitizeProfile(userRow) {
    if (!userRow) return null;
    return {
      id: userRow.id,
      email: userRow.email,
      display_name: userRow.display_name,
      group_name: userRow.group_name || "",
      role: userRow.role === "teacher" ? "teacher" : "student",
      created_at: userRow.created_at
    };
  }

  function getActiveUser(db) {
    if (!db.sessionUserId) return null;
    return db.users.find((u) => u.id === db.sessionUserId) || null;
  }

  function requireUser(db) {
    const user = getActiveUser(db);
    if (!user) throw new Error("Debes iniciar sesión para realizar esta acción.");
    return user;
  }

  return {
    mode: "local",
    isCloud: false,

    async restoreSession() {
      const db = readDb();
      const user = getActiveUser(db);
      if (!user) return null;
      const profile = sanitizeProfile(user);
      return { user: { id: profile.id, email: profile.email }, profile };
    },

    async signUp({ email, password, displayName = "", groupName = "", role = "student" }) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) {
        throw new Error("Ingresa un correo electrónico válido.");
      }
      if (String(password || "").length < 6) {
        throw new Error("La contraseña debe tener al menos 6 caracteres.");
      }
      const cleanName = String(displayName || "").trim() || cleanEmail.split("@")[0];
      const db = readDb();
      if (db.users.some((u) => u.email === cleanEmail)) {
        throw new Error("Ese correo electrónico ya está registrado.");
      }
      const salt = generateLocalId("salt");
      const passwordHash = await hashLocalPassword(password, salt);
      const userRow = {
        id: generateLocalId("usr"),
        email: cleanEmail,
        display_name: cleanName,
        group_name: String(groupName || "").trim(),
        role: role === "teacher" ? "teacher" : "student",
        salt,
        passwordHash,
        created_at: new Date().toISOString()
      };
      db.users.push(userRow);
      db.sessionUserId = userRow.id;
      writeDb(db);
      const profile = sanitizeProfile(userRow);
      return {
        user: { id: profile.id, email: profile.email },
        profile,
        needsEmailConfirmation: false
      };
    },

    async signIn({ email, password }) {
      const cleanEmail = String(email || "").trim().toLowerCase();
      const db = readDb();
      const user = db.users.find((u) => u.email === cleanEmail);
      if (!user) {
        throw new Error("Correo o contraseña incorrectos.");
      }
      const computed = await hashLocalPassword(password, user.salt);
      if (computed !== user.passwordHash) {
        throw new Error("Correo o contraseña incorrectos.");
      }
      db.sessionUserId = user.id;
      writeDb(db);
      const profile = sanitizeProfile(user);
      return { user: { id: profile.id, email: profile.email }, profile };
    },

    async signOut() {
      const db = readDb();
      db.sessionUserId = null;
      writeDb(db);
    },

    async getOAuthUrl() {
      throw new Error("El inicio de sesión con Google requiere conectar un proyecto de Supabase (pestaña Nube).");
    },

    async handleOAuthCallback() {
      return { handled: false, user: null, profile: null };
    },

    async updateProfile({ displayName, groupName }) {
      const db = readDb();
      const user = requireUser(db);
      const nextName = String(displayName || "").trim();
      if (!nextName) throw new Error("El nombre visible no puede quedar vacío.");
      user.display_name = nextName;
      user.group_name = String(groupName || "").trim();
      writeDb(db);
      return sanitizeProfile(user);
    },

    async testConnection() {
      return true;
    },

    async listMyWorks() {
      const db = readDb();
      const user = requireUser(db);
      const profile = sanitizeProfile(user);
      return db.works
        .filter((w) => w.user_id === user.id)
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
        .map((w) => normalizeWorkRecord(w, profile));
    },

    async saveWork({ id = null, title, code, profileName = "Flexible", notes = "" }) {
      const db = readDb();
      const user = requireUser(db);
      const profile = sanitizeProfile(user);
      const now = new Date().toISOString();
      const cleanTitle = String(title || "sin_titulo.psc").trim() || "sin_titulo.psc";
      if (id) {
        const existing = db.works.find((w) => w.id === id && w.user_id === user.id);
        if (existing) {
          existing.title = cleanTitle;
          existing.code = String(code ?? "");
          existing.profile_name = String(profileName || "Flexible");
          existing.notes = String(notes ?? "");
          existing.updated_at = now;
          writeDb(db);
          return normalizeWorkRecord(existing, profile);
        }
      }
      const created = {
        id: generateLocalId("work"),
        user_id: user.id,
        title: cleanTitle,
        code: String(code ?? ""),
        profile_name: String(profileName || "Flexible"),
        notes: String(notes ?? ""),
        created_at: now,
        updated_at: now
      };
      db.works.unshift(created);
      writeDb(db);
      return normalizeWorkRecord(created, profile);
    },

    async deleteWork(id) {
      const db = readDb();
      const user = requireUser(db);
      db.works = db.works.filter((w) => !(w.id === id && w.user_id === user.id));
      writeDb(db);
    },

    async listExercises({ includeUnpublished = false } = {}) {
      const db = readDb();
      const active = getActiveUser(db);
      const canSeeUnpublished = includeUnpublished && active?.role === "teacher";
      const items = db.exercises
        .filter((ex) => canSeeUnpublished || ex.published !== false)
        .map(cloneExercise)
        .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title, "es"));
      return { items, fromFallback: false };
    },

    async saveExercise(rawExercise) {
      const db = readDb();
      const user = requireUser(db);
      if (user.role !== "teacher") {
        throw new Error("Solo las cuentas docentes pueden crear o editar ejercicios.");
      }
      const normalized = normalizeExerciseInput(rawExercise);
      if (normalized.id) {
        const idx = db.exercises.findIndex((ex) => ex.id === normalized.id);
        if (idx !== -1) {
          db.exercises[idx] = { ...normalized };
          writeDb(db);
          return cloneExercise(db.exercises[idx]);
        }
      }
      const created = {
        ...normalized,
        id: generateLocalId("ex")
      };
      db.exercises.push(created);
      writeDb(db);
      return cloneExercise(created);
    },

    async deleteExercise(id) {
      const db = readDb();
      const user = requireUser(db);
      if (user.role !== "teacher") {
        throw new Error("Solo las cuentas docentes pueden eliminar ejercicios.");
      }
      db.exercises = db.exercises.filter((ex) => ex.id !== id);
      writeDb(db);
    },

    async recordAttempt(payload) {
      const db = readDb();
      const user = requireUser(db);
      const profile = sanitizeProfile(user);
      const item = normalizeAttemptRecord(
        {
          ...payload,
          id: generateLocalId("att"),
          user_id: user.id,
          created_at: new Date().toISOString()
        },
        profile
      );
      db.attempts.unshift(item);
      if (db.attempts.length > 500) {
        db.attempts = db.attempts.slice(0, 500);
      }
      writeDb(db);
      return item;
    },

    async saveAttempt(payload) {
      return this.recordAttempt(payload);
    },

    async listMyAttempts({ limit = 100 } = {}) {
      const db = readDb();
      const user = requireUser(db);
      const profile = sanitizeProfile(user);
      return db.attempts
        .filter((a) => a.user_id === user.id)
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, limit)
        .map((a) => normalizeAttemptRecord(a, profile));
    },

    async listAllAttempts({ exerciseId = "", studentId = "", status = "", kind = "", limit = 300 } = {}) {
      const db = readDb();
      const user = requireUser(db);
      if (user.role !== "teacher") {
        throw new Error("Solo el docente puede consultar intentos de todos los estudiantes.");
      }
      const userMap = new Map(db.users.map((u) => [u.id, sanitizeProfile(u)]));
      return db.attempts
        .filter((a) => {
          if (exerciseId && a.exercise_id !== exerciseId) return false;
          if (studentId && a.user_id !== studentId) return false;
          if (status && a.status !== status) return false;
          if (kind && a.kind !== kind) return false;
          return true;
        })
        .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
        .slice(0, limit)
        .map((a) => normalizeAttemptRecord(a, userMap.get(a.user_id)));
    },

    async listAllWorks({ studentId = "", limit = 200 } = {}) {
      const db = readDb();
      const user = requireUser(db);
      if (user.role !== "teacher") {
        throw new Error("Solo el docente puede consultar los trabajos de todos los estudiantes.");
      }
      const userMap = new Map(db.users.map((u) => [u.id, sanitizeProfile(u)]));
      return db.works
        .filter((w) => !studentId || w.user_id === studentId)
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))
        .slice(0, limit)
        .map((w) => normalizeWorkRecord(w, userMap.get(w.user_id)));
    },

    async listStudents() {
      const db = readDb();
      const user = requireUser(db);
      if (user.role !== "teacher") {
        throw new Error("Solo el docente puede listar estudiantes.");
      }
      return db.users
        .map(sanitizeProfile)
        .sort((a, b) => a.display_name.localeCompare(b.display_name, "es"));
    }
  };
}

function createSupabaseWorkspaceStore({ config, fetchImpl, storage }) {
  const client = createSupabaseClient({
    url: config.url,
    anonKey: config.anonKey,
    fetchImpl,
    storage
  });
  let currentProfile = null;

  async function loadOwnProfile(user) {
    if (!user?.id) return null;
    const rows = await client.rest(
      `profiles?id=eq.${encodeURIComponent(user.id)}&select=id,email,display_name,group_name,role,created_at&limit=1`,
      { method: "GET", authRequired: true }
    );
    if (Array.isArray(rows) && rows[0]) {
      currentProfile = rows[0];
      return currentProfile;
    }
    const meta = user.user_metadata || {};
    const fallbackProfile = {
      id: user.id,
      email: user.email || "",
      display_name: meta.display_name || meta.full_name || meta.name || String(user.email || "").split("@")[0] || "Estudiante",
      group_name: meta.group_name || "",
      role: "student"
    };
    try {
      const inserted = await client.rest("profiles", {
        method: "POST",
        authRequired: true,
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: fallbackProfile
      });
      if (Array.isArray(inserted) && inserted[0]) {
        currentProfile = inserted[0];
        return currentProfile;
      }
    } catch {
      // Si el proyecto aún no tiene la política profiles_insert_own, usar fallback en memoria
    }
    currentProfile = {
      ...fallbackProfile,
      created_at: user.created_at || new Date().toISOString()
    };
    return currentProfile;
  }

  function requireCurrentUserId() {
    const uid = client.getSession()?.user?.id || currentProfile?.id;
    if (!uid) throw new Error("Debes iniciar sesión para realizar esta acción.");
    return uid;
  }

  return {
    mode: "supabase",
    isCloud: true,

    async restoreSession() {
      const existing = client.getSession();
      if (!existing?.access_token) {
        currentProfile = null;
        return null;
      }
      const user = await client.fetchCurrentUser();
      if (!user) {
        currentProfile = null;
        return null;
      }
      const profile = await loadOwnProfile(user);
      return { user, profile };
    },

    async signUp({ email, password, displayName = "", groupName = "" }) {
      const res = await client.signUp({ email, password, displayName, groupName });
      if (res.needsEmailConfirmation || !res.session) {
        currentProfile = null;
        return {
          user: res.user,
          profile: null,
          needsEmailConfirmation: true
        };
      }
      const profile = await loadOwnProfile(res.user);
      return {
        user: res.user,
        profile,
        needsEmailConfirmation: false
      };
    },

    async signIn({ email, password }) {
      const res = await client.signIn({ email, password });
      const profile = await loadOwnProfile(res.user);
      return { user: res.user, profile };
    },

    async getOAuthUrl({ provider = "google", redirectTo = "" } = {}) {
      return client.buildOAuthUrl({ provider, redirectTo });
    },

    async handleOAuthCallback({ search = "", hash = "" } = {}) {
      const res = await client.handleOAuthCallback({ search, hash });
      if (!res.handled || !res.user) {
        return { handled: false, user: null, profile: null };
      }
      const profile = await loadOwnProfile(res.user);
      return { handled: true, user: res.user, profile };
    },

    async signOut() {
      currentProfile = null;
      await client.signOut();
    },

    async updateProfile({ displayName, groupName }) {
      const uid = requireCurrentUserId();
      const cleanName = String(displayName || "").trim();
      if (!cleanName) throw new Error("El nombre visible no puede quedar vacío.");
      const rows = await client.rest(`profiles?id=eq.${encodeURIComponent(uid)}`, {
        method: "PATCH",
        authRequired: true,
        headers: { Prefer: "return=representation" },
        body: {
          display_name: cleanName,
          group_name: String(groupName || "").trim()
        }
      });
      if (Array.isArray(rows) && rows[0]) {
        currentProfile = rows[0];
      } else if (currentProfile) {
        currentProfile = {
          ...currentProfile,
          display_name: cleanName,
          group_name: String(groupName || "").trim()
        };
      }
      return currentProfile;
    },

    async testConnection() {
      return client.ping();
    },

    async listMyWorks() {
      const uid = requireCurrentUserId();
      const rows = await client.rest(
        `works?user_id=eq.${encodeURIComponent(uid)}&select=id,user_id,title,code,profile_name,notes,created_at,updated_at&order=updated_at.desc`,
        { method: "GET", authRequired: true }
      );
      return (Array.isArray(rows) ? rows : []).map((r) => normalizeWorkRecord(r, currentProfile));
    },

    async saveWork({ id = null, title, code, profileName = "Flexible", notes = "" }) {
      const uid = requireCurrentUserId();
      const cleanTitle = String(title || "sin_titulo.psc").trim() || "sin_titulo.psc";
      const payload = {
        title: cleanTitle,
        code: String(code ?? ""),
        profile_name: String(profileName || "Flexible"),
        notes: String(notes ?? "")
      };
      let rows;
      if (id) {
        rows = await client.rest(
          `works?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(uid)}`,
          {
            method: "PATCH",
            authRequired: true,
            headers: { Prefer: "return=representation" },
            body: payload
          }
        );
      } else {
        rows = await client.rest("works", {
          method: "POST",
          authRequired: true,
          headers: { Prefer: "return=representation" },
          body: { user_id: uid, ...payload }
        });
      }
      const saved = Array.isArray(rows) && rows[0] ? rows[0] : { id: id || "", user_id: uid, ...payload };
      return normalizeWorkRecord(saved, currentProfile);
    },

    async deleteWork(id) {
      const uid = requireCurrentUserId();
      await client.rest(`works?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(uid)}`, {
        method: "DELETE",
        authRequired: true
      });
    },

    async listExercises({ includeUnpublished = false } = {}) {
      try {
        const filter = includeUnpublished ? "" : "published=eq.true&";
        const rows = await client.rest(
          `exercises?${filter}select=id,slug,title,level,description,starter_code,profile_name,test_cases,ignore_case,published,sort_order&order=sort_order.asc,created_at.asc`,
          { method: "GET", authRequired: false }
        );
        return {
          items: (Array.isArray(rows) ? rows : []).map(cloneExercise),
          fromFallback: false
        };
      } catch (error) {
        return {
          items: DEFAULT_EXERCISES.map(cloneExercise),
          fromFallback: true,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    },

    async saveExercise(rawExercise) {
      const uid = requireCurrentUserId();
      const normalized = normalizeExerciseInput(rawExercise);
      const body = {
        slug: normalized.slug,
        title: normalized.title,
        level: normalized.level,
        description: normalized.description,
        starter_code: normalized.starter_code,
        profile_name: normalized.profile_name,
        test_cases: normalized.test_cases,
        ignore_case: normalized.ignore_case,
        published: normalized.published,
        sort_order: normalized.sort_order
      };
      let rows;
      if (normalized.id) {
        rows = await client.rest(`exercises?id=eq.${encodeURIComponent(normalized.id)}`, {
          method: "PATCH",
          authRequired: true,
          headers: { Prefer: "return=representation" },
          body
        });
      } else {
        rows = await client.rest("exercises", {
          method: "POST",
          authRequired: true,
          headers: { Prefer: "return=representation" },
          body: { ...body, created_by: uid }
        });
      }
      const saved = Array.isArray(rows) && rows[0] ? rows[0] : { id: normalized.id || "", ...body };
      return cloneExercise(saved);
    },

    async deleteExercise(id) {
      requireCurrentUserId();
      await client.rest(`exercises?id=eq.${encodeURIComponent(id)}`, {
        method: "DELETE",
        authRequired: true
      });
    },

    async recordAttempt(payload) {
      const uid = requireCurrentUserId();
      const normalized = normalizeAttemptRecord(payload, currentProfile);
      const validExerciseId = isUuid(normalized.exercise_id) ? normalized.exercise_id : null;
      const body = {
        user_id: uid,
        exercise_id: validExerciseId,
        exercise_title: normalized.exercise_title,
        work_title: normalized.work_title,
        code: normalized.code,
        kind: normalized.kind,
        status: normalized.status,
        passed_cases: normalized.passed_cases,
        total_cases: normalized.total_cases,
        score_percent: normalized.score_percent,
        output_preview: normalized.output_preview,
        error_message: normalized.error_message,
        profile_name: normalized.profile_name,
        details: normalized.details
      };
      let rows;
      try {
        rows = await client.rest("attempts", {
          method: "POST",
          authRequired: true,
          headers: { Prefer: "return=representation" },
          body
        });
      } catch (error) {
        if (body.exercise_id !== null) {
          rows = await client.rest("attempts", {
            method: "POST",
            authRequired: true,
            headers: { Prefer: "return=representation" },
            body: { ...body, exercise_id: null }
          });
        } else {
          throw error;
        }
      }
      const saved = Array.isArray(rows) && rows[0] ? rows[0] : { ...body, created_at: new Date().toISOString() };
      return normalizeAttemptRecord(saved, currentProfile);
    },

    async saveAttempt(payload) {
      return this.recordAttempt(payload);
    },

    async listMyAttempts({ limit = 100 } = {}) {
      const uid = requireCurrentUserId();
      const rows = await client.rest(
        `attempts?user_id=eq.${encodeURIComponent(uid)}&select=id,user_id,exercise_id,exercise_title,work_title,code,kind,status,passed_cases,total_cases,score_percent,output_preview,error_message,profile_name,details,created_at&order=created_at.desc&limit=${limit}`,
        { method: "GET", authRequired: true }
      );
      return (Array.isArray(rows) ? rows : []).map((r) => normalizeAttemptRecord(r, currentProfile));
    },

    async listAllAttempts({ exerciseId = "", studentId = "", status = "", kind = "", limit = 300 } = {}) {
      requireCurrentUserId();
      const filters = [];
      if (exerciseId) filters.push(`exercise_id=eq.${encodeURIComponent(exerciseId)}`);
      if (studentId) filters.push(`user_id=eq.${encodeURIComponent(studentId)}`);
      if (status) filters.push(`status=eq.${encodeURIComponent(status)}`);
      if (kind) filters.push(`kind=eq.${encodeURIComponent(kind)}`);
      const filterStr = filters.length ? `${filters.join("&")}&` : "";
      const rows = await client.rest(
        `attempts?${filterStr}select=id,user_id,exercise_id,exercise_title,work_title,code,kind,status,passed_cases,total_cases,score_percent,output_preview,error_message,profile_name,details,created_at,profiles(display_name,email,group_name)&order=created_at.desc&limit=${limit}`,
        { method: "GET", authRequired: true }
      );
      return (Array.isArray(rows) ? rows : []).map((r) => normalizeAttemptRecord(r));
    },

    async listAllWorks({ studentId = "", limit = 200 } = {}) {
      requireCurrentUserId();
      const filterStr = studentId ? `user_id=eq.${encodeURIComponent(studentId)}&` : "";
      const rows = await client.rest(
        `works?${filterStr}select=id,user_id,title,code,profile_name,notes,created_at,updated_at,profiles(display_name,email,group_name)&order=updated_at.desc&limit=${limit}`,
        { method: "GET", authRequired: true }
      );
      return (Array.isArray(rows) ? rows : []).map((r) => normalizeWorkRecord(r));
    },

    async listStudents() {
      requireCurrentUserId();
      const rows = await client.rest(
        "profiles?select=id,email,display_name,group_name,role,created_at&order=display_name.asc",
        { method: "GET", authRequired: true }
      );
      return Array.isArray(rows) ? rows : [];
    }
  };
}

export function createWorkspaceStore({ config, fetchImpl = globalThis.fetch, storage = globalThis.localStorage } = {}) {
  const normalized = normalizeSupabaseConfig(config);
  if (isSupabaseConfigured(normalized)) {
    return createSupabaseWorkspaceStore({ config: normalized, fetchImpl, storage });
  }
  return createLocalWorkspaceStore({ storage });
}
