// Runs candidate code against a problem's tests inside an isolated box.
// Production: a fresh Vercel Sandbox microVM with all network blocked, deleted after each run.
import type { Problem } from "./problems.ts";

export type Lang = "python" | "javascript";
export type CaseResult = { i: number; ok: boolean; got?: unknown; error?: string; ms: number };
export type RunReport = {
  passed: number;
  total: number;
  timedOut: boolean;
  compileError?: string;
  firstFailure?: { input: unknown[]; expected: unknown; got?: unknown; error?: string; hidden: boolean };
  slowestMs: number;
  stdout: string;
};

export interface Exec {
  run(files: Record<string, string>, cmd: string[], timeoutMs: number): Promise<{ exitCode: number; output: string }>;
}

const MARK = "__CREW_RESULTS__";

function pyHarness(code: string, p: Problem) {
  return `${code}

import json as __json, sys as __sys, copy as __copy, time as __time, signal as __signal
def __norm(x):
    if isinstance(x, tuple): return [__norm(v) for v in x]
    if isinstance(x, list): return [__norm(v) for v in x]
    return x
def __canon(x, mode):
    x = __norm(x)
    if mode == "sorted" and isinstance(x, list): return sorted(x, key=lambda v: __json.dumps(v))
    if mode == "groups" and isinstance(x, list): return sorted([sorted(g) if isinstance(g, list) else g for g in x], key=lambda v: __json.dumps(v))
    return x
def __alarm(*_): raise TimeoutError("took longer than 2 seconds")
__signal.signal(__signal.SIGALRM, __alarm)
__tests = __json.loads(open("tests.json").read())
__out = []
for __i, __t in enumerate(__tests["cases"]):
    __start = __time.perf_counter()
    try:
        __signal.alarm(2)
        __got = ${p.py}(*__copy.deepcopy(__t["args"]))
        __signal.alarm(0)
        __ok = __canon(__got, __tests["mode"]) == __canon(__t["expected"], __tests["mode"])
        try: __json.dumps(__got); __g = __got
        except Exception: __g = repr(__got)
        __out.append({"i": __i, "ok": __ok, "got": __g, "ms": round((__time.perf_counter()-__start)*1000, 2)})
    except BaseException as __e:
        __signal.alarm(0)
        __out.append({"i": __i, "ok": False, "error": type(__e).__name__ + ": " + str(__e)[:200], "ms": round((__time.perf_counter()-__start)*1000, 2)})
        if isinstance(__e, TimeoutError):
            for __j in range(__i + 1, len(__tests["cases"])):
                __out.append({"i": __j, "ok": False, "error": "Skipped after an earlier test timed out", "ms": 0})
            break
print("${MARK}" + __json.dumps(__out))
`;
}

function jsHarness(code: string, p: Problem) {
  return `${code}

;(() => {
  const fs = require("fs");
  const tests = JSON.parse(fs.readFileSync("tests.json", "utf8"));
  const key = (v) => JSON.stringify(v);
  const canon = (x, mode) => {
    if (mode === "sorted" && Array.isArray(x)) return [...x].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    if (mode === "groups" && Array.isArray(x)) return x.map((g) => (Array.isArray(g) ? [...g].sort() : g)).sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
    return x;
  };
  const out = [];
  tests.cases.forEach((t, i) => {
    const start = performance.now();
    try {
      const got = ${p.js}(...structuredClone(t.args));
      const ok = key(canon(got, tests.mode)) === key(canon(t.expected, tests.mode));
      out.push({ i, ok, got: got === undefined ? null : got, ms: Math.round((performance.now() - start) * 100) / 100 });
    } catch (e) {
      out.push({ i, ok: false, error: String((e && e.name) || "Error") + ": " + String((e && e.message) || e).slice(0, 200), ms: Math.round((performance.now() - start) * 100) / 100 });
    }
  });
  console.log(${JSON.stringify(MARK)} + JSON.stringify(out));
})();
`;
}

export async function runCode(exec: Exec, p: Problem, lang: Lang, code: string): Promise<RunReport> {
  const tests = JSON.stringify({ mode: p.compare, cases: p.tests });
  const files: Record<string, string> =
    lang === "python" ? { "main.py": pyHarness(code, p), "tests.json": tests } : { "main.cjs": jsHarness(code, p), "tests.json": tests };
  const cmd = lang === "python" ? ["python3", "main.py"] : ["node", "main.cjs"];
  const r = await exec.run(files, cmd, 12_000);
  const idx = r.output.lastIndexOf(MARK);
  const stdout = (idx >= 0 ? r.output.slice(0, idx) : r.output).slice(-1500);
  if (idx < 0) {
    const timedOut = r.exitCode === 124;
    return { passed: 0, total: p.tests.length, timedOut, compileError: timedOut ? undefined : r.output.slice(-1500), slowestMs: 0, stdout: "" };
  }
  const line = r.output.slice(idx + MARK.length).split("\n")[0];
  const results = JSON.parse(line) as CaseResult[];
  const passed = results.filter((c) => c.ok).length;
  const bad = results.find((c) => !c.ok);
  return {
    passed,
    total: p.tests.length,
    timedOut: false,
    slowestMs: Math.max(0, ...results.map((c) => c.ms)),
    stdout,
    firstFailure: bad
      ? {
          input: p.tests[bad.i].args,
          expected: p.tests[bad.i].expected,
          got: bad.got,
          error: bad.error,
          hidden: bad.i >= 2,
        }
      : undefined,
  };
}

export const sandboxExec: Exec = {
  async run(files, cmd, timeoutMs) {
    const { Sandbox } = await import("@vercel/sandbox");
    const sandbox = await Sandbox.create({
      resources: { vcpus: 1 },
      timeout: 2 * 60 * 1000,
      persistent: false,
      networkPolicy: "deny-all",
      tags: { app: "interview-crew" },
    });
    try {
      await sandbox.writeFiles(Object.entries(files).map(([path, content]) => ({ path: `${sandbox.cwd}/${path}`, content: Buffer.from(content) })));
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const done = await sandbox.runCommand({ cmd: cmd[0], args: cmd.slice(1), cwd: sandbox.cwd, signal: ctrl.signal });
        return { exitCode: done.exitCode, output: (await done.output("both")).slice(-200_000) };
      } catch (e) {
        if (ctrl.signal.aborted) return { exitCode: 124, output: "Timed out" };
        throw e;
      } finally {
        clearTimeout(timer);
      }
    } finally {
      await sandbox.delete({ deleteOrphanSnapshots: true }).catch(() => sandbox.stop().catch(() => {}));
    }
  },
};

/** Compact, display-safe form of a value. */
export function short(v: unknown, n = 160) {
  const s = JSON.stringify(v);
  return s === undefined ? "undefined" : s.length > n ? s.slice(0, n) + "…" : s;
}
