"use client";

import { useEffect, useRef, useState } from "react";
import type { Agent, CrewResponse, Scorecard, Trace, Turn } from "@/lib/crew.ts";
import type { PublicProblem } from "@/lib/problems.ts";
import type { Lang, RunReport } from "@/lib/runner.ts";

const NAMES: Record<Turn["who"], string> = { candidate: "You", interviewer: "Interviewer", runner: "Code runner", grader: "Grader" };
const INITIALS: Record<Turn["who"], string> = { candidate: "Y", interviewer: "I", runner: "R", grader: "G" };

/** A value written the way the chosen language writes it (True/False/None in Python). */
function literal(v: unknown, lang: Lang): string {
  if (lang !== "python") return JSON.stringify(v);
  if (v === null || v === undefined) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (Array.isArray(v)) return "[" + v.map((x) => literal(x, lang)).join(", ") + "]";
  if (typeof v === "object") return "{" + Object.entries(v as Record<string, unknown>).map(([k, x]) => `${JSON.stringify(k)}: ${literal(x, lang)}`).join(", ") + "}";
  return JSON.stringify(v);
}

export default function Page() {
  const [problems, setProblems] = useState<PublicProblem[]>([]);
  const [live, setLive] = useState<boolean | null>(null);
  const [pid, setPid] = useState("");
  const [lang, setLang] = useState<Lang>("python");
  const [started, setStarted] = useState(false);
  const [code, setCode] = useState("");
  const [transcript, setTranscript] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<Agent[] | null>(null);
  const [traces, setTraces] = useState<Trace[]>([]);
  const [runs, setRuns] = useState<RunReport[]>([]);
  const [score, setScore] = useState<Scorecard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/crew")
      .then((r) => r.json())
      .then((d) => {
        setProblems(d.problems);
        setLive(Boolean(d.live));
        setPid(d.problems[Math.floor(Math.random() * d.problems.length)]?.id ?? "");
      })
      .catch(() => setLive(false));
  }, []);

  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
  }, [transcript, busy]);

  const problem = problems.find((p) => p.id === pid);

  async function call(action: "start" | "message" | "run" | "finish", who: Agent[], extra: { message?: string; transcript?: Turn[] } = {}) {
    setError(null);
    setBusy(who);
    const t = extra.transcript ?? transcript;
    try {
      const res = await fetch("/api/crew", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, problemId: pid, lang, code, transcript: t, message: extra.message, runs: runs.map((r) => ({ passed: r.passed, total: r.total })) }),
      });
      const d = (await res.json()) as CrewResponse & { error?: string };
      if (!res.ok) throw new Error(d.error ?? `Request failed (${res.status})`);
      setTranscript([...t, ...d.turns]);
      setTraces((prev) => [...d.trace, ...prev].slice(0, 12));
      if (d.run) setRuns((prev) => [...prev, d.run!]);
      if (d.scorecard) setScore(d.scorecard);
    } catch (e) {
      setError((e as Error).message);
      setTranscript(t);
    } finally {
      setBusy(null);
    }
  }

  function begin() {
    if (!problem) return;
    setStarted(true);
    setCode(problem.starter[lang]);
    setTranscript([]);
    setRuns([]);
    setScore(null);
    setTraces([]);
    setTimeout(() => call("start", ["interviewer"], { transcript: [] }), 0);
  }

  function send() {
    const msg = draft.trim();
    if (!msg || busy) return;
    const t = [...transcript, { who: "candidate" as const, text: msg }];
    setTranscript(t);
    setDraft("");
    call("message", ["interviewer"], { message: msg, transcript: t });
  }

  function onTab(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const el = e.currentTarget;
    const pad = lang === "python" ? "    " : "  ";
    const { selectionStart: s, selectionEnd: end } = el;
    const next = code.slice(0, s) + pad + code.slice(end);
    setCode(next);
    requestAnimationFrame(() => el.setSelectionRange(s + pad.length, s + pad.length));
  }

  const last = runs[runs.length - 1];

  return (
    <main>
      <h1>Interview Crew</h1>
      <p className="lede">
        A mock coding interview run by three AI agents. The interviewer talks with you, the code runner tests your code against hidden cases in a
        locked sandbox, and the grader, who never joined the conversation, scores you from the record.
      </p>
      <div className="crew">
        {(["interviewer", "runner", "grader"] as Agent[]).map((a) => (
          <span key={a} className={`agent c-${a} ${busy?.includes(a) ? "busy" : ""}`}>
            <i className={`b-${a}`}>{INITIALS[a]}</i>
            {NAMES[a]}
            {busy?.includes(a) ? " · working" : ""}
          </span>
        ))}
      </div>

      {!started && (
        <div className="card setup">
          <label>
            Problem
            <select value={pid} onChange={(e) => setPid(e.target.value)}>
              {problems.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.difficulty})
                </option>
              ))}
            </select>
          </label>
          <label>
            Language
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
              <option value="python">Python</option>
              <option value="javascript">JavaScript</option>
            </select>
          </label>
          <button onClick={begin} disabled={!live || !problem}>
            Start interview
          </button>
          {live === false && <div className="err">The interview crew is offline right now.</div>}
        </div>
      )}

      {started && problem && (
        <div className="grid">
          <div>
            <div className="card problem">
              <h2>{problem.title}</h2>
              <div className="tag">
                {problem.difficulty} · {lang === "python" ? "Python" : "JavaScript"} · {problem.examples.length} examples shown, {problem.hiddenCount} hidden tests
              </div>
              <p>{problem.prompt}</p>
              {problem.examples.map((ex, i) => (
                <div key={i} className="example">
                  input: {ex.args.map((a) => literal(a, lang)).join(", ").slice(0, 200)}
                  <br />
                  output: {literal(ex.expected, lang)}
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12 }}>
              <textarea className="editor" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={onTab} disabled={!!score} />
              <div className="bar">
                <button className="run" disabled={!!busy || !!score} onClick={() => call("run", ["runner", "interviewer"])}>
                  Run tests
                </button>
                <button className="grade" disabled={!!busy || !!score || transcript.length < 2} onClick={() => call("finish", ["grader"])}>
                  Finish and get graded
                </button>
                <button className="alt" disabled={!!busy} onClick={() => setStarted(false)}>
                  New interview
                </button>
                {last && (
                  <span className="result">
                    Last run: {last.passed}/{last.total} passed{last.passed === last.total ? `, slowest test ${last.slowestMs} ms` : ""}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="card chat">
            <div className="log" ref={logRef}>
              {transcript.map((t, i) => (
                <div key={i} className={`msg ${t.who}`}>
                  <i className={`b-${t.who}`}>{INITIALS[t.who]}</i>
                  <div>
                    <div className="who">{NAMES[t.who]}</div>
                    <div className="text">{t.text}</div>
                  </div>
                </div>
              ))}
              {busy && <div className="thinking">{busy.map((b) => NAMES[b]).join(", then ")} working…</div>}
            </div>
            {error && <div className="err">{error}</div>}
            <div className="compose">
              <textarea
                placeholder="Talk through your approach, ask a question…"
                value={draft}
                disabled={!!score}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
              />
              <button onClick={send} disabled={!!busy || !draft.trim() || !!score}>
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {score && (
        <div className="card score">
          <h3>Grader's scorecard</h3>
          <p className="overall">{score.overall}</p>
          <div className="rows">
            {(score.scores ?? []).map((s) => (
              <div key={s.area} className="row">
                <b>{s.area}</b>
                <span className="pips">{"●".repeat(Math.max(0, Math.min(4, s.score)))}{"○".repeat(4 - Math.max(0, Math.min(4, s.score)))}</span>
                <span>{s.evidence}</span>
              </div>
            ))}
          </div>
          <div className="cols">
            <div>
              <h3>Strengths</h3>
              <ul>{(score.strengths ?? []).map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
            <div>
              <h3>Next time</h3>
              <ul>{(score.improvements ?? []).map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          </div>
          <p className="tag">A strong solution runs in {score.bestComplexity}.</p>
        </div>
      )}

      {traces.length > 0 && (
        <div className="card trace">
          <h3>What each agent did and saw</h3>
          <ul>
            {traces.map((t, i) => (
              <li key={i}>
                <b className={`c-${t.agent}`}>{NAMES[t.agent]}</b>: {t.did}. Saw {t.saw.join(", ")}. {t.chars.toLocaleString()} characters of context, {(t.ms / 1000).toFixed(1)}s.
              </li>
            ))}
          </ul>
        </div>
      )}

      <footer>
        Built by Nadipalli Chanukya. Agents run on free open models through OpenRouter. Code runs in a fresh Vercel Sandbox microVM with the network turned off, and the sandbox is
        deleted after each run. The interviewer never sees the hidden tests. Feedback is model-generated practice, not a hiring decision.
      </footer>
    </main>
  );
}
