import { handle, type CrewRequest } from "@/lib/crew.ts";
import { groqChat, hasKey, selfCheck } from "@/lib/llm.ts";
import { probeFree } from "@/lib/probe.ts";
import { PROBLEMS, publicProblem } from "@/lib/problems.ts";
import { sandboxExec } from "@/lib/runner.ts";

export const runtime = "nodejs";
export const maxDuration = 120;

// Best-effort per-instance limit so one visitor can't use up the shared free model budget.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60 * 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20; // about two full interviews an hour per visitor
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  if (sp.get("probe")) {
    const p = await probeFree(sp.get("check"));
    if (p) return Response.json(p);
  }
  const check = await selfCheck(sp.get("check"));
  if (check) return Response.json(check);
  return Response.json({ live: hasKey(), problems: PROBLEMS.map(publicProblem) });
}

export async function POST(req: Request) {
  if (!hasKey()) return Response.json({ error: "The interview crew is offline on this deployment." }, { status: 503 });
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (limited(ip)) return Response.json({ error: "That's a lot of requests. Take a breath and try again in a few minutes." }, { status: 429 });
  const body = (await req.json().catch(() => null)) as CrewRequest | null;
  if (!body || !["start", "message", "run", "finish"].includes(body.action)) return Response.json({ error: "Bad request" }, { status: 400 });
  const p = PROBLEMS.find((x) => x.id === body.problemId);
  if (!p) return Response.json({ error: "Unknown problem" }, { status: 400 });
  if (body.lang !== "python" && body.lang !== "javascript") return Response.json({ error: "Pick Python or JavaScript" }, { status: 400 });
  const clean: CrewRequest = {
    action: body.action,
    problemId: p.id,
    lang: body.lang,
    code: String(body.code ?? "").slice(0, 8000),
    message: body.message ? String(body.message).slice(0, 1500) : undefined,
    transcript: (Array.isArray(body.transcript) ? body.transcript : [])
      .slice(-60)
      .map((t) => ({ who: t.who, text: String(t.text ?? "").slice(0, 1500) }))
      .filter((t) => ["candidate", "interviewer", "runner", "grader"].includes(t.who)),
    runs: Array.isArray(body.runs) ? body.runs.slice(-20) : [],
  };
  try {
    return Response.json(await handle(clean, p, { chat: groqChat, exec: sandboxExec }));
  } catch (e) {
    return Response.json({ error: (e as Error).message.slice(0, 300) }, { status: 502 });
  }
}
