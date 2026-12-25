# 0006. A vendor-neutral LLM judge

- Status: Accepted
- Date: 2026-12-25

## Context

Some qualities, such as tone, helpfulness or "does not give legal advice", cannot be checked by rules. Teams use a second model as a judge. Cainary must stay free of model SDKs and API keys, and a judge adds its own noise and its own failure modes.

## Decision

1. **Bring your own model.** `judge(output, { ask, criteria })` takes an `ask(prompt, { signal })` function. Cainary builds the prompt and parses the reply; the caller decides which model, client and key to use. Unit tests use fake models only.
2. **One verdict per criterion.** Criteria are numbered and judged separately, and the reply must be JSON with one entry per criterion in order. A failure names each failed criterion with the judge's reason.
3. **Output is data.** The output under test is fenced in `<output>` tags and the judge is told to ignore instructions inside it, which limits prompt injection from the system under test.
4. **Judge failures are not test failures.** An unusable reply throws `JudgeError`, not `CheckFailure`, so `classifyError` can count it as an errored run and keep it out of the pass rate.
5. **Repetition handles judge noise.** `judge` asks once per call. Inside `reliably`, each run asks again, so the pass rate and its interval cover the judge's variability too. There is no built-in majority vote.
6. **The prompt is public.** `judgePrompt()` is exported, so teams can review, log or adapt it.

## Consequences

- A judge must be calibrated: the README tells users to compare it with human labels on a sample before trusting it.
- Changing the prompt changes results, so prompt changes are listed in the changelog.
