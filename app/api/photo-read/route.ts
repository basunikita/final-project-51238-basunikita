import { auth } from "@clerk/nextjs/server";
import {
  cleanFinds,
  FAKE_DAILY_LIMIT,
  type Find,
  fakeFinds,
  limitReached,
  PHOTO_DAILY_LIMIT,
  PHOTO_MAX_BYTES,
  type ReadAnswer,
  type ReadProblem,
  sameOrigin,
} from "@/lib/photo";
import { createServerSupabase } from "@/lib/supabase-server";
import { readPhoto } from "./reader";

// "Add from photo" reads the photo here, not in a server action: Next.js
// sends a tab's server actions one at a time, so a read that takes tens of
// seconds would hold up every other save. A route handler doesn't get the
// actions' origin check for free, so it does its own.

// The model can take tens of seconds.
export const maxDuration = 60;

const STATUS: Record<ReadProblem, number> = {
  session: 401,
  origin: 403,
  too_big: 413,
  limit: 429,
  unreadable: 502,
};
const DAY_MS = 86_400_000;
// The multipart wrapping around the photo is small.
const MAX_BODY_BYTES = PHOTO_MAX_BYTES + 64 * 1024;

// Playwright runs set E2E_FAKE_PHOTO_READER, so no model is called and reads
// are counted here instead of in photo_reads. Vercel never sets it.
function fakeMode(): boolean {
  return process.env.E2E_FAKE_PHOTO_READER === "1";
}
const fakeCounts = new Map<string, number>();

function answer(body: ReadAnswer, status = 200): Response {
  return Response.json(body, { status });
}

function problem(which: ReadProblem): Response {
  return answer({ ok: false, problem: which }, STATUS[which]);
}

// Counts the person's reads in the last 24 hours and records this one.
// Two reads at the same moment could both get through at 49; the spending
// limit set with Anthropic is the backstop.
async function recordRead(userId: string): Promise<"ok" | "limit" | "error"> {
  if (fakeMode()) {
    const count = fakeCounts.get(userId) ?? 0;
    if (limitReached(count, FAKE_DAILY_LIMIT)) return "limit";
    fakeCounts.set(userId, count + 1);
    return "ok";
  }
  const supabase = await createServerSupabase();
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const { count, error } = await supabase
    .from("photo_reads")
    .select("id", { count: "exact", head: true })
    .gte("created_at", since);
  if (error || count === null) {
    console.error("photo_reads count failed:", error?.code, error?.message);
    return "error";
  }
  if (limitReached(count, PHOTO_DAILY_LIMIT)) return "limit";
  const { error: insertError } = await supabase.from("photo_reads").insert({ created_at: new Date().toISOString() });
  if (insertError) {
    console.error("photo_reads insert failed:", insertError.code, insertError.message);
    return "error";
  }
  return "ok";
}

export async function POST(request: Request): Promise<Response> {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!sameOrigin(request.headers.get("origin"), host)) return problem("origin");

  const { userId } = await auth();
  if (!userId) return problem("session");

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return problem("too_big");
  let photo: FormDataEntryValue | null;
  try {
    photo = (await request.formData()).get("photo");
  } catch {
    return problem("unreadable");
  }
  if (!(photo instanceof Blob) || !photo.type.startsWith("image/") || photo.size === 0) {
    return problem("unreadable");
  }
  if (photo.size > PHOTO_MAX_BYTES) return problem("too_big");

  const recorded = await recordRead(userId);
  if (recorded === "limit") return problem("limit");
  if (recorded === "error") return problem("unreadable");

  let finds: Find[];
  try {
    if (fakeMode()) {
      const fake = fakeFinds(photo instanceof File ? photo.name : "");
      if (fake === "unreadable") return problem("unreadable");
      finds = fake;
    } else {
      finds = cleanFinds(await readPhoto(new Uint8Array(await photo.arrayBuffer()), request.signal));
    }
  } catch (error) {
    console.error("photo read failed:", error instanceof Error ? error.message : error);
    return problem("unreadable");
  }
  return answer({ ok: true, finds });
}
