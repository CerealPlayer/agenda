import { execSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  HandoffStatus,
  IdeaStatus,
  StreamKind,
  StreamStatus,
} from "../../app/lib/database.types";

export interface LocalSupabaseConfig {
  apiUrl: string;
  serviceRoleKey: string;
}

export interface EnsureTestUserInput {
  email: string;
  password: string;
}

export interface ResetTestUserDataInput {
  email: string;
}

export interface SeedStreamInput {
  key?: string;
  name: string;
  kind: StreamKind;
  color?: string;
  status?: StreamStatus;
  description?: string | null;
  sort_order?: number;
}

export interface SeedHandoffInput {
  streamKey?: string;
  stream_id?: string | null;
  content: string;
  status?: HandoffStatus;
  origin_date: string;
  resolved_at?: string | null;
  resolved_date?: string | null;
  sort_order?: number;
}

export interface SeedIdeaInput {
  streamKey?: string;
  stream_id?: string | null;
  content: string;
  status?: IdeaStatus;
}

export interface SeedDiaryEntryInput {
  streamKey?: string;
  stream_id?: string | null;
  entry_date: string;
  content: string;
}

export interface SeedCalendarEventInput {
  streamKey?: string;
  stream_id?: string | null;
  title: string;
  notes?: string | null;
  event_date: string;
  all_day?: boolean;
  start_time?: string | null;
  end_time?: string | null;
}

export interface SeedTestDataInput {
  email: string;
  streams?: SeedStreamInput[];
  handoffs?: SeedHandoffInput[];
  ideas?: SeedIdeaInput[];
  diaryEntries?: SeedDiaryEntryInput[];
  calendarEvents?: SeedCalendarEventInput[];
}

export interface SeedTestDataResult {
  streams: Record<string, string>;
  handoffIds: string[];
  ideaIds: string[];
  diaryEntryIds: string[];
  calendarEventIds: string[];
}

const ALLOWED_LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost"]);
const START_SUPABASE_HINT =
  'Local Supabase is not running or unreachable. Start it with "npx supabase start" and re-run the E2E suite.';

let cachedConfig: LocalSupabaseConfig | null = null;

/**
 * Throws unless the provided Supabase URL strictly targets localhost or 127.0.0.1.
 */
export function assertLocalSupabaseUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(
      `Invalid Supabase URL "${rawUrl}". Refusing to run destructive E2E tasks.`,
    );
  }

  if (!ALLOWED_LOCAL_HOSTNAMES.has(parsed.hostname)) {
    throw new Error(
      `Refusing to run destructive E2E tasks against non-local host "${parsed.hostname}". Only 127.0.0.1 and localhost are permitted.`,
    );
  }

  return parsed;
}

function parseSupabaseStatusJson(output: string): LocalSupabaseConfig {
  const start = output.indexOf("{");
  const end = output.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(
      `Could not parse JSON output from "supabase status". ${START_SUPABASE_HINT}`,
    );
  }

  const parsed = JSON.parse(output.slice(start, end + 1)) as Record<
    string,
    unknown
  >;
  const apiUrl = String(parsed.API_URL ?? parsed.api_url ?? "").trim();
  const serviceRoleKey = String(
    parsed.SERVICE_ROLE_KEY ?? parsed.service_role_key ?? "",
  ).trim();

  if (!apiUrl || !serviceRoleKey) {
    throw new Error(
      `Local Supabase status is missing API_URL or SERVICE_ROLE_KEY. ${START_SUPABASE_HINT}`,
    );
  }

  assertLocalSupabaseUrl(apiUrl);
  return { apiUrl, serviceRoleKey };
}

/**
 * Resolves local Supabase credentials from env overrides or cached `npx supabase status -o json`.
 */
export function resolveLocalSupabaseConfig(
  options: { bypassCache?: boolean } = {},
): LocalSupabaseConfig {
  const envUrl = (
    process.env.E2E_SUPABASE_URL ??
    process.env.VITE_SUPABASE_URL ??
    ""
  ).trim();
  const envKey = (
    process.env.E2E_SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    ""
  ).trim();

  // Fail immediately on non-local env URL even if service key is omitted.
  if (envUrl) {
    assertLocalSupabaseUrl(envUrl);
  }

  if (envUrl && envKey) {
    return { apiUrl: envUrl, serviceRoleKey: envKey };
  }

  if (!options.bypassCache && cachedConfig) {
    return cachedConfig;
  }

  let output: string;
  try {
    output = execSync("npx supabase status -o json", {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    try {
      output = execSync("npx supabase status", {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      throw new Error(`${START_SUPABASE_HINT} (${detail})`);
    }
  }

  const resolved = parseSupabaseStatusJson(output);
  cachedConfig = resolved;
  return resolved;
}

export function clearCachedSupabaseConfig(): void {
  cachedConfig = null;
}

export function getAdminClient(): SupabaseClient<Database> {
  const { apiUrl, serviceRoleKey } = resolveLocalSupabaseConfig();
  assertLocalSupabaseUrl(apiUrl);
  return createClient<Database>(apiUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

function wrapUnreachableError(action: string, error: unknown): Error {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error);

  if (/fetch failed|ECONNREFUSED|ETIMEDOUT|ENOTFOUND/i.test(message)) {
    return new Error(`${action} failed: ${START_SUPABASE_HINT} (${message})`);
  }
  return new Error(`${action} failed: ${message}`);
}

async function findUserByEmail(
  admin: SupabaseClient<Database>,
  email: string,
) {
  const normalized = email.trim().toLowerCase();
  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (error) {
    throw wrapUnreachableError("listUsers", error);
  }
  return (
    data.users.find((u) => (u.email ?? "").toLowerCase() === normalized) ?? null
  );
}

export async function ensureTestUser(
  input: EnsureTestUserInput,
): Promise<{ id: string; email: string }> {
  const admin = getAdminClient();
  const existing = await findUserByEmail(admin, input.email);

  if (existing) {
    const { data, error } = await admin.auth.admin.updateUserById(existing.id, {
      password: input.password,
      email_confirm: true,
    });
    if (error) {
      throw wrapUnreachableError("updateUserById", error);
    }
    return { id: data.user.id, email: data.user.email ?? input.email };
  }

  const { data, error } = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
  });
  if (error) {
    throw wrapUnreachableError("createUser", error);
  }
  return { id: data.user.id, email: data.user.email ?? input.email };
}

/**
 * Deletes only the specified test user's rows in FK-safe order.
 * Other local accounts and their records are never touched.
 */
export async function resetTestUserData(
  input: ResetTestUserDataInput,
): Promise<{ userId: string | null; deleted: true }> {
  const admin = getAdminClient();
  const user = await findUserByEmail(admin, input.email);
  if (!user) {
    return { userId: null, deleted: true };
  }

  const tables = [
    "calendar_events",
    "diary_entries",
    "ideas",
    "handoff_items",
    "streams",
  ] as const;

  for (const table of tables) {
    const { error } = await admin.from(table).delete().eq("user_id", user.id);
    if (error) {
      throw wrapUnreachableError(`delete from ${table}`, error);
    }
  }

  return { userId: user.id, deleted: true };
}

export async function seedTestData(
  input: SeedTestDataInput,
): Promise<SeedTestDataResult> {
  const admin = getAdminClient();
  const user = await findUserByEmail(admin, input.email);
  if (!user) {
    throw new Error(
      `Test user "${input.email}" does not exist. Call ensureTestUser first.`,
    );
  }

  const streamMap: Record<string, string> = {};
  const result: SeedTestDataResult = {
    streams: streamMap,
    handoffIds: [],
    ideaIds: [],
    diaryEntryIds: [],
    calendarEventIds: [],
  };

  if (input.streams && input.streams.length > 0) {
    const { data, error } = await admin
      .from("streams")
      .insert(
        input.streams.map((s, idx) => ({
          user_id: user.id,
          name: s.name,
          kind: s.kind,
          color: s.color ?? "#4F46E5",
          status: s.status ?? "active",
          description: s.description ?? null,
          sort_order: s.sort_order ?? idx,
        })),
      )
      .select("id, name");
    if (error) {
      throw wrapUnreachableError("seed streams", error);
    }
    input.streams.forEach((s, idx) => {
      const created = data[idx];
      if (!created) return;
      if (s.key) streamMap[s.key] = created.id;
      streamMap[s.name] = created.id;
    });
  }

  const resolveStreamId = (
    streamKey?: string,
    explicitId?: string | null,
  ): string | null => {
    if (explicitId !== undefined) return explicitId;
    if (!streamKey) return null;
    const mapped = streamMap[streamKey];
    if (!mapped) {
      throw new Error(`Unknown seed streamKey "${streamKey}".`);
    }
    return mapped;
  };

  if (input.handoffs && input.handoffs.length > 0) {
    const { data, error } = await admin
      .from("handoff_items")
      .insert(
        input.handoffs.map((h, idx) => {
          const status = h.status ?? "open";
          return {
            user_id: user.id,
            stream_id: resolveStreamId(h.streamKey, h.stream_id),
            content: h.content,
            status,
            origin_date: h.origin_date,
            resolved_at:
              h.resolved_at ?? (status === "done" ? new Date().toISOString() : null),
            resolved_date:
              h.resolved_date ?? (status === "done" ? h.origin_date : null),
            sort_order: h.sort_order ?? idx,
          };
        }),
      )
      .select("id");
    if (error) {
      throw wrapUnreachableError("seed handoff_items", error);
    }
    result.handoffIds = data.map((row) => row.id);
  }

  if (input.ideas && input.ideas.length > 0) {
    const { data, error } = await admin
      .from("ideas")
      .insert(
        input.ideas.map((idea) => ({
          user_id: user.id,
          stream_id: resolveStreamId(idea.streamKey, idea.stream_id),
          content: idea.content,
          status: idea.status ?? "inbox",
        })),
      )
      .select("id");
    if (error) {
      throw wrapUnreachableError("seed ideas", error);
    }
    result.ideaIds = data.map((row) => row.id);
  }

  if (input.diaryEntries && input.diaryEntries.length > 0) {
    const { data, error } = await admin
      .from("diary_entries")
      .insert(
        input.diaryEntries.map((entry) => ({
          user_id: user.id,
          stream_id: resolveStreamId(entry.streamKey, entry.stream_id),
          entry_date: entry.entry_date,
          content: entry.content,
        })),
      )
      .select("id");
    if (error) {
      throw wrapUnreachableError("seed diary_entries", error);
    }
    result.diaryEntryIds = data.map((row) => row.id);
  }

  if (input.calendarEvents && input.calendarEvents.length > 0) {
    const { data, error } = await admin
      .from("calendar_events")
      .insert(
        input.calendarEvents.map((ev) => ({
          user_id: user.id,
          stream_id: resolveStreamId(ev.streamKey, ev.stream_id),
          title: ev.title,
          notes: ev.notes ?? null,
          event_date: ev.event_date,
          all_day: ev.all_day ?? true,
          start_time: ev.all_day === false ? ev.start_time ?? "09:00" : null,
          end_time: ev.all_day === false ? ev.end_time ?? null : null,
        })),
      )
      .select("id");
    if (error) {
      throw wrapUnreachableError("seed calendar_events", error);
    }
    result.calendarEventIds = data.map((row) => row.id);
  }

  return result;
}
