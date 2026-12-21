# Interview Crew

A mock coding interview run by three AI agents.

Live: https://interview-crew.vercel.app

## The crew

| Agent | Model | Sees | Does |
| --- | --- | --- | --- |
| Interviewer | free model chain | the problem, your code, the chat, a short note from the runner | asks about your approach, gives hints in steps, never hands over the answer |
| Code runner | free model chain | your code and every test, hidden ones included | runs the code in a sandbox with the network off, explains what broke |
| Grader | free model chain | the full transcript and run history, after the interview | scores five areas from 1 to 4 with evidence from the record |

Each agent gets only the context its job needs. The interviewer never sees hidden test cases, so it can't leak them, and the grader never joins the conversation, so it can't be talked into a better score. A panel in the app shows what each agent saw and how long it took.

## How code runs

Every **Run tests** creates a fresh Vercel Sandbox microVM with `networkPolicy: "deny-all"`, writes a harness plus your code, runs each test with a 2-second limit, and deletes the sandbox. Python and JavaScript are supported. Expected outputs come from reference solutions in `scripts/gen_problems.py`, and hidden tests never reach the browser.

## Stack

Next.js 16, TypeScript, OpenRouter free models (Groq also works), `@vercel/sandbox`. Each model call sends at most 3 requests and the app stops for the day before the free limit. Eight problems: Two Sum, Valid Brackets, Merge Intervals, Longest Unique Substring, Group Anagrams, Top K Frequent, Product Except Self, Meeting Rooms.

## Run it

```bash
npm install
npm test     # reference solutions pass, buggy code is caught, timeouts stop, the crew routes correctly
npm run dev
```

Set `GROQ_API_KEY`. The API has a simple per-IP rate limit to protect the free tier.

Feedback is model-generated practice, not a hiring decision.
