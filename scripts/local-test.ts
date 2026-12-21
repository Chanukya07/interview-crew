// Checks the test harness on real Python and Node, and the crew routing with a stand-in model.
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handle } from "../lib/crew.ts";
import type { ChatFn } from "../lib/llm.ts";
import { PROBLEMS } from "../lib/problems.ts";
import { type Exec, runCode } from "../lib/runner.ts";

const localExec: Exec = {
  run: (files, cmd, timeoutMs) =>
    new Promise((resolve) => {
      const dir = mkdtempSync(join(tmpdir(), "crew-"));
      for (const [k, v] of Object.entries(files)) writeFileSync(join(dir, k), v);
      execFile(cmd[0], cmd.slice(1), { cwd: dir, timeout: timeoutMs, maxBuffer: 1 << 24 }, (err, so, se) => {
        rmSync(dir, { recursive: true, force: true });
        const killed = err && (err as { killed?: boolean }).killed;
        resolve({ exitCode: killed ? 124 : err ? 1 : 0, output: so + se });
      });
    }),
};

const PY_REF: Record<string, string> = {
  "two-sum": "def two_sum(nums, target):\n    seen = {}\n    for i, x in enumerate(nums):\n        if target - x in seen: return [i, seen[target - x]]\n        seen[x] = i\n",
  "valid-brackets": "def is_valid(s):\n    st=[]; m={')':'(',']':'[','}':'{'}\n    for c in s:\n        if c in '([{': st.append(c)\n        elif not st or st.pop()!=m[c]: return False\n    return not st\n",
  "merge-intervals": "def merge_intervals(iv):\n    out=[]\n    for a,b in sorted(iv):\n        if out and a<=out[-1][1]: out[-1][1]=max(out[-1][1],b)\n        else: out.append([a,b])\n    return out\n",
  "longest-unique": "def longest_unique(s):\n    last={}; st=b=0\n    for i,c in enumerate(s):\n        if c in last and last[c]>=st: st=last[c]+1\n        last[c]=i; b=max(b,i-st+1)\n    return b\n",
  "group-anagrams": "def group_anagrams(words):\n    g={}\n    for w in words: g.setdefault(''.join(sorted(w)),[]).append(w)\n    return list(reversed(list(g.values())))\n",
  "top-k": "from collections import Counter\ndef top_k_frequent(nums, k):\n    return [x for x,_ in Counter(nums).most_common(k)][::-1]\n",
  "product-except-self": "def product_except_self(nums):\n    n=len(nums); o=[1]*n; p=1\n    for i in range(n): o[i]=p; p*=nums[i]\n    p=1\n    for i in range(n-1,-1,-1): o[i]*=p; p*=nums[i]\n    return o\n",
  "meeting-rooms": "import heapq\ndef min_rooms(iv):\n    h=[]\n    for a,b in sorted(iv):\n        if h and h[0]<=a: heapq.heapreplace(h,b)\n        else: heapq.heappush(h,b)\n    return len(h)\n",
};

function assert(c: unknown, msg: string) {
  if (!c) throw new Error("FAIL: " + msg);
}

for (const p of PROBLEMS) {
  const r = await runCode(localExec, p, "python", PY_REF[p.id]);
  assert(r.passed === r.total, `${p.id} python reference passed ${r.passed}/${r.total} ${JSON.stringify(r).slice(0, 400)}`);
  console.log(`PASS python reference ${p.id} ${r.passed}/${r.total}`);
}

const twoSum = PROBLEMS.find((p) => p.id === "two-sum")!;
const js = await runCode(localExec, twoSum, "javascript", "function twoSum(nums, target) {\n  const m = new Map();\n  for (let i = 0; i < nums.length; i++) { if (m.has(target - nums[i])) return [m.get(target - nums[i]), i]; m.set(nums[i], i); }\n}\n");
assert(js.passed === js.total, "js two-sum reference " + JSON.stringify(js));
console.log(`PASS javascript reference two-sum ${js.passed}/${js.total}`);

const groups = PROBLEMS.find((p) => p.id === "group-anagrams")!;
const jsg = await runCode(localExec, groups, "javascript", "function groupAnagrams(words){const g=new Map();for(const w of words){const k=[...w].sort().join('');if(!g.has(k))g.set(k,[]);g.get(k).push(w)}return [...g.values()].reverse()}");
assert(jsg.passed === jsg.total, "js groups " + JSON.stringify(jsg));
console.log(`PASS javascript reference group-anagrams ${jsg.passed}/${jsg.total}`);

const brackets = PROBLEMS.find((p) => p.id === "valid-brackets")!;
const buggy = await runCode(localExec, brackets, "python", "def is_valid(s):\n    return s.count('(') == s.count(')')\n");
assert(buggy.passed < buggy.total && buggy.firstFailure, "buggy code should fail");
console.log(`PASS buggy code caught: ${buggy.passed}/${buggy.total}, first failure hidden=${buggy.firstFailure!.hidden}`);

const crash = await runCode(localExec, brackets, "python", "def is_valid(s):\n    return s[100] == 'x'\n");
assert(crash.firstFailure?.error?.startsWith("IndexError"), "crash reported " + JSON.stringify(crash.firstFailure));
console.log("PASS runtime error reported:", crash.firstFailure!.error);

const syntax = await runCode(localExec, brackets, "javascript", "function isValid(s) { return (; }");
assert(syntax.compileError && syntax.passed === 0, "syntax error " + JSON.stringify(syntax));
console.log("PASS syntax error reported");

const slow = await runCode(localExec, brackets, "python", "def is_valid(s):\n    while True: pass\n");
assert(slow.firstFailure?.error?.startsWith("TimeoutError"), "per-test timeout " + JSON.stringify(slow).slice(0, 300));
console.log("PASS infinite loop stopped per test");

// Crew routing with a stand-in model.
const seen: string[] = [];
const fake: ChatFn = async ({ messages }) => {
  const sys = messages[0].content;
  const user = messages[1].content;
  if (sys.includes("code-runner agent")) { seen.push("runner"); return JSON.stringify({ cause: "The function only counts parentheses." }); }
  if (sys.includes("grader")) {
    seen.push("grader");
    return JSON.stringify({ overall: "Lean no", scores: [{ area: "Correctness", score: 2, evidence: "4/9" }], strengths: ["clear"], improvements: ["a", "b", "c"], bestComplexity: "O(n) time, O(n) space" });
  }
  seen.push("interviewer");
  assert(!user.includes(JSON.stringify(brackets.tests[5].args)), "interviewer must not see hidden tests");
  return JSON.stringify({ say: "Walk me through your approach." });
};
const base = { problemId: brackets.id, lang: "python" as const, code: "def is_valid(s):\n    return s.count('(') == s.count(')')\n", transcript: [] };
const a = await handle({ ...base, action: "start" }, brackets, { chat: fake, exec: localExec });
assert(a.turns[0].who === "interviewer", "start goes to interviewer");
const b = await handle({ ...base, action: "run" }, brackets, { chat: fake, exec: localExec });
assert(b.turns.map((t) => t.who).join() === "runner,interviewer" && b.run, "run goes runner then interviewer");
console.log("  runner said:", b.turns[0].text);
const c = await handle({ ...base, action: "finish", runs: [{ passed: 4, total: 9 }] }, brackets, { chat: fake, exec: localExec });
assert(c.scorecard?.overall === "Lean no", "grader scorecard");
console.log("PASS crew routing:", seen.join(" → "));
console.log("  trace:", JSON.stringify(b.trace));
