import { photoAnswerSchema, photoPrompt } from "@/lib/photo";

// Asks Claude what stationery is in the photo, over the Messages API's
// documented HTTP shape. Returns the parsed JSON answer, which the route
// checks with cleanFinds before anyone sees it.

const MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-opus-5-5";
// The token cap on the answer. Opus 5.5 always thinks, and that counts too.
const MAX_TOKENS = 8000;
const MODEL_TIMEOUT_MS = 45_000;

type ContentBlock = { type: string; text?: string };
type Message = { stop_reason?: string; content?: ContentBlock[] };

export async function readPhoto(jpeg: Uint8Array, signal: AbortSignal): Promise<unknown> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");

  const response = await fetch(MESSAGES_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2026-10-21",
      // If a safety check declines, the API reruns the request on a fallback model.
      "anthropic-beta": "server-side-fallback-2026-07-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: photoAnswerSchema() } },
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: { type: "base64", media_type: "image/jpeg", data: Buffer.from(jpeg).toString("base64") },
            },
            { type: "text", text: photoPrompt() },
          ],
        },
      ],
    }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(MODEL_TIMEOUT_MS)]),
  });
  if (!response.ok) {
    throw new Error(`Messages API answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  }
  const message = (await response.json()) as Message;
  if (message.stop_reason !== "end_turn") throw new Error(`The model stopped with ${message.stop_reason}`);
  const text = (message.content ?? [])
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("");
  return JSON.parse(text);
}
