export interface LlmJsonResult<T> {
  data: T;
  model: string;
}

export function isLlmConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}

/**
 * Calls Gemini or OpenAI with a strict 15-second timeout and JSON output mode.
 * Returns null when unconfigured, timed out, or malformed so callers can fall back cleanly.
 */
export async function callLlmJson<T>(
  systemPrompt: string,
  userPayload: unknown,
  opts: { temperature?: number; maxTokens?: number } = {}
): Promise<LlmJsonResult<T> | null> {
  const temperature = opts.temperature ?? 0.1;
  const maxTokens = opts.maxTokens ?? 600;
  const userText =
    typeof userPayload === "string" ? userPayload : JSON.stringify(userPayload);

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const model = "gemini-3.5-flash-lite";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userText }] }],
            generationConfig: {
              temperature,
              maxOutputTokens: maxTokens,
              responseMimeType: "application/json",
            },
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof rawText === "string" && rawText.trim()) {
          const cleaned = rawText
            .trim()
            .replace(/^```(?:json)?\s*/i, "")
            .replace(/\s*```$/i, "")
            .trim();
          return { data: JSON.parse(cleaned) as T, model };
        }
      }
    } catch {
      // Fall through to OpenAI or caller fallback
    }
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const model = "gpt-4o-mini";
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model,
          temperature,
          max_tokens: maxTokens,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userText },
          ],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const rawText = json?.choices?.[0]?.message?.content;
        if (typeof rawText === "string" && rawText.trim()) {
          return { data: JSON.parse(rawText) as T, model };
        }
      }
    } catch {
      // Return null for deterministic fallback
    }
  }

  return null;
}
