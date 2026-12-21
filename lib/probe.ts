// Diagnostic for the OpenRouter free models. Guarded by CHECK_CODE.
/** Diagnostic: list OpenRouter's current free models and try each once. Guarded by CHECK_CODE. */
export async function probeFree(code: string | null) {
  if (!process.env.CHECK_CODE || code !== process.env.CHECK_CODE || !process.env.OPENROUTER_API_KEY) return null;
  const key = process.env.OPENROUTER_API_KEY;
  let ids: string[] = [];
  try {
    const r = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(15_000) });
    const j = (await r.json()) as { data?: { id: string }[] };
    ids = (j.data ?? []).map((m) => m.id).filter((id) => id.endsWith(":free") || id === "openrouter/free");
  } catch (e) {
    return { error: "model list: " + (e as Error).message };
  }
  const skip = /rerank|embed/i;
  const tryIds = ids.filter((id) => !skip.test(id)).slice(0, 24);
  const results = await Promise.all(
    tryIds.map(async (id) => {
      const t0 = Date.now();
      try {
        const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
          body: JSON.stringify({ model: id, max_tokens: 200, messages: [{ role: "user", content: "Say OK." }] }),
          signal: AbortSignal.timeout(40_000),
        });
        const body = await r.text();
        let note = "";
        try {
          const j = JSON.parse(body);
          note = r.ok ? String(j.choices?.[0]?.message?.content ?? "").slice(0, 30) : String(j.error?.metadata?.raw || j.error?.message || "").slice(0, 110);
        } catch {
          note = body.slice(0, 80);
        }
        return { id, status: r.status, ms: Date.now() - t0, note };
      } catch (e) {
        return { id, status: 0, ms: Date.now() - t0, note: (e as Error).message.slice(0, 80) };
      }
    }),
  );
  return { free_listed: ids.length, tried: results.length, working: results.filter((x) => x.status === 200).map((x) => x.id), results };
}
