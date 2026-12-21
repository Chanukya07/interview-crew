// The crew: a coordinator routes each event to one of three subagents. Each subagent gets
// only the context it needs, so the interviewer never sees hidden tests and the grader only
// sees the finished record.
import { type ChatFn, chatJson } from "./llm.ts";
import type { Problem } from "./problems.ts";
import { type Exec, type Lang, type RunReport, runCode, short } from "./runner.ts";

export type Turn = { who: "candidate" | "interviewer" | "runner" | "grader"; text: string };
export type Agent = "interviewer" | "runner" | "grader";
export type Trace = { agent: Agent; did: string; saw: string[]; chars: number; ms: number };

export type Scorecard = {
  overall: "Strong hire" | "Hire" | "Lean no" | "No hire";
  scores: { area: string; score: number; evidence: string }[];
  strengths: string[];
  improvements: string[];
  bestComplexity: string;
};

export type CrewRequest = {
  action: "start" | "message" | "run" | "finish";
  problemId: string;
  lang: Lang;
  code: string;
  transcript: Turn[];
  message?: string;
  runs?: { passed: number; total: number }[];
};

export type CrewResponse = { turns: Turn[]; trace: Trace[]; run?: RunReport; scorecard?: Scorecard };

export const CREW_MODELS = {
  interviewer: process.env.INTERVIEWER_MODEL || "openai/gpt-oss-120b",
  runner: process.env.RUNNER_MODEL || "openai/gpt-oss-20b",
  grader: process.env.GRADER_MODEL || "openai/gpt-oss-120b",
};

const lastTurns = (t: Turn[], n: number) =>
  t
    .slice(-n)
    .map((x) => `${x.who.toUpperCase()}: ${x.text}`)
    .join("\n");

async function interviewer(chat: ChatFn, p: Problem, req: CrewRequest, note: string | null, trace: Trace[]): Promise<string> {
  const t0 = Date.now();
  const system =
    "You are a friendly senior engineer running a 30-minute live coding interview. You speak in short, natural turns (under 70 words). " +
    "Never write the solution or full code. Give hints only when the candidate asks or is clearly stuck, and make each hint smaller than a solution: a question, then a nudge, then a concrete idea. " +
    "Ask the candidate to explain their approach before coding, and ask about time and space complexity once the code works. " +
    "Push back politely on vague answers. If a code-runner note is given, react to it like a real interviewer would. " +
    'Reply as JSON: {"say":"your next turn"}';
  const parts = [
    `Problem: ${p.title}\n${p.prompt}`,
    `Language: ${req.lang}`,
    `Candidate's current code:\n${req.code.slice(0, 3000)}`,
    `Conversation so far:\n${lastTurns(req.transcript, 14) || "(not started)"}`,
  ];
  if (note) parts.push(`Code runner note (just now): ${note}`);
  if (req.action === "start") parts.push("Open the interview: greet briefly, present the problem in your own words, and ask how they'd approach it.");
  if (req.action === "message") parts.push(`Candidate just said: ${req.message}`);
  const user = parts.join("\n\n");
  const out = await chatJson<{ say: string }>(chat, {
    model: CREW_MODELS.interviewer,
    maxTokens: 700,
    temperature: 0.5,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });
  trace.push({
    agent: "interviewer",
    did: req.action === "start" ? "Opened the interview" : note ? "Reacted to the test run" : "Replied to the candidate",
    saw: ["problem", "your code", "last 14 turns", ...(note ? ["runner's short note"] : [])],
    chars: user.length,
    ms: Date.now() - t0,
  });
  return String(out.say ?? "").trim();
}

async function runner(chat: ChatFn, exec: Exec, p: Problem, req: CrewRequest, trace: Trace[]) {
  const t0 = Date.now();
  const report = await runCode(exec, p, req.lang, req.code);
  const ran = Date.now() - t0;
  let summary: string;
  if (report.compileError) summary = `Your code didn't run: ${report.compileError.split("\n").filter(Boolean).slice(-2).join(" ").slice(0, 240)}`;
  else if (report.timedOut) summary = "The run took longer than 12 seconds and was stopped. Look for an infinite loop or a very slow approach.";
  else summary = `${report.passed} of ${report.total} tests passed.`;

  let diagnosis = "";
  if (report.firstFailure || report.compileError) {
    const t1 = Date.now();
    const f = report.firstFailure;
    const user =
      `Problem: ${p.prompt}\n\nCode:\n${req.code.slice(0, 3000)}\n\n` +
      (report.compileError
        ? `Error output:\n${report.compileError.slice(-1200)}`
        : `Failing test input: ${short(f!.input, 300)}\nExpected: ${short(f!.expected)}\nGot: ${f!.error ?? short(f!.got)}`);
    const out = await chatJson<{ cause: string }>(chat, {
      model: CREW_MODELS.runner,
      maxTokens: 500,
      messages: [
        {
          role: "system",
          content:
            "You are the code-runner agent in a mock interview. Explain in one or two sentences what most likely went wrong, the way a helpful compiler message would. " +
            'Point at the line or idea, but never write the fix or a full solution. Reply as JSON: {"cause":"..."}',
        },
        { role: "user", content: user },
      ],
    });
    diagnosis = String(out.cause ?? "").trim();
    trace.push({ agent: "runner", did: "Diagnosed the first failure", saw: ["your code", "one failing case"], chars: user.length, ms: Date.now() - t1 });
  }
  trace.unshift({ agent: "runner", did: `Ran ${report.total} tests in a fresh sandbox, network off`, saw: ["your code", "all tests, including hidden ones"], chars: req.code.length, ms: ran });

  const f = report.firstFailure;
  const failLine = f
    ? f.hidden
      ? ` A hidden test failed${f.error ? ` with ${f.error.split(":")[0]}` : ""}.`
      : ` Failing example: input ${short(f.input, 200)}, expected ${short(f.expected)}, got ${f.error ?? short(f.got)}.`
    : "";
  const text = `${summary}${failLine}${diagnosis ? " " + diagnosis : ""}`;
  // The interviewer gets this short note only, not the hidden tests.
  const note = `${summary}${f ? (f.hidden ? " A hidden edge case failed." : " A visible example failed.") : ""}${diagnosis ? " Likely cause: " + diagnosis : ""}`;
  return { report, text, note };
}

async function grader(chat: ChatFn, p: Problem, req: CrewRequest, trace: Trace[]): Promise<Scorecard> {
  const t0 = Date.now();
  const runs = (req.runs ?? []).map((r, i) => `run ${i + 1}: ${r.passed}/${r.total}`).join(", ") || "never ran the tests";
  const user =
    `Problem: ${p.title} (${p.difficulty})\n${p.prompt}\n\nLanguage: ${req.lang}\nTest runs: ${runs}\n\nFinal code:\n${req.code.slice(0, 4000)}\n\n` +
    `Transcript:\n${lastTurns(req.transcript, 40)}`;
  const card = await chatJson<Scorecard>(chat, {
    model: CREW_MODELS.grader,
    maxTokens: 1400,
    messages: [
      {
        role: "system",
        content:
          "You are the grader on an interview panel. You did not run the interview; judge only from the record. Be fair and specific, and quote the transcript or code as evidence. " +
          "Score 1 to 4 (1 poor, 4 excellent) in exactly these areas: Problem solving, Correctness, Code quality, Complexity, Communication. " +
          "A candidate who never explained their approach cannot score above 2 in Communication. Correctness must match the test runs. " +
          'Reply as JSON: {"overall":"Strong hire|Hire|Lean no|No hire","scores":[{"area":"...","score":1,"evidence":"..."}],"strengths":["..."],"improvements":["three concrete tips"],"bestComplexity":"time and space of a strong solution"}',
      },
      { role: "user", content: user },
    ],
  });
  trace.push({ agent: "grader", did: "Scored the interview", saw: ["full transcript", "final code", "test pass counts"], chars: user.length, ms: Date.now() - t0 });
  return card;
}

export async function handle(req: CrewRequest, p: Problem, deps: { chat: ChatFn; exec: Exec }): Promise<CrewResponse> {
  const trace: Trace[] = [];
  const turns: Turn[] = [];
  if (req.action === "start" || req.action === "message") {
    turns.push({ who: "interviewer", text: await interviewer(deps.chat, p, req, null, trace) });
    return { turns, trace };
  }
  if (req.action === "run") {
    const r = await runner(deps.chat, deps.exec, p, req, trace);
    turns.push({ who: "runner", text: r.text });
    const withRun = { ...req, transcript: [...req.transcript, ...turns] };
    turns.push({ who: "interviewer", text: await interviewer(deps.chat, p, withRun, r.note, trace) });
    return { turns, trace, run: r.report };
  }
  const scorecard = await grader(deps.chat, p, req, trace);
  turns.push({ who: "grader", text: `Overall: ${scorecard.overall}.` });
  return { turns, trace, scorecard };
}
