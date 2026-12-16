# Grounded Groq explanations

The Groq integration for selected reports and map areas is implemented and tested
with the actual SDK over a mocked HTTP transport. The default local runtime still
works without a provider key. Real scoped Groq requests have now passed with locally configured credentials;
see [the live verification record](GROQ_LIVE_CHECK.md). Provider outages or invalid plans return a clearly
labelled local explanation from the same records rather than an invented answer.

## Whose API key?

Either teammate can own the Groq account/key. Use a dedicated project key owned by
the person responsible for operating the backend and its quota. One backend needs
one configured provider key; it is unrelated to who authored code or reviewed a
report. The Groq key and local **reviewer access key are different credentials**.
The provider key never belongs in the public reviewer form or browser settings.

## Create and configure it

1. Sign in to the [Groq console API Keys page](https://console.groq.com/keys) and
   create a key for this project. Follow the
   [official quickstart](https://console.groq.com/docs/quickstart).
2. In the root of this active checkout, copy `.env.example` to `.env` if `.env`
   does not already exist. Preserve existing private settings. Edit only locally:

   ```dotenv
   GROQ_API_KEY=PASTE_YOUR_KEY_LOCALLY
   GROQ_MODEL=openai/gpt-oss-20b
   ```

   This example model is in the currently supported production model list and
   supports JSON-object output. Model access and quota depend on the account;
   consult the [current model list](https://console.groq.com/docs/models). No
   unlimited/free quota is assumed. Keys stay in ignored server environment
   files, never `VITE_*`, GitHub, screenshots or chat messages.
3. From the active checkout, check the configuration, then optionally make one
   small synthetic live request:

   ```powershell
   .\.venv312\Scripts\python -m scripts.check_groq --env-file .env
   .\.venv312\Scripts\python -m scripts.check_groq --env-file .env --live
   ```

   The first command performs no network request. The live check prints only
   pass/fail, never the key or private provider error body. Inspect account model
   access, quota and internet connection locally if it fails.
4. Stop the existing API process before restarting it on the same port:

   ```powershell
   .\.venv312\Scripts\python -m scripts.run_project --runtime <runtime-directory> --chat-mode groq --env-file .env
   ```

   Existing process environment values take precedence over `.env`. The CLI flag
   explicitly selects Groq mode; adding a key does not silently start cloud calls.
   Python Groq SDK is already in backend dependencies. `readyz` reports credential
   presence only, not proof of a successful provider request.

## How claims are preserved

The server first resolves the exact selected report, street/category filters,
visible layers and extent, reads current review status, and computes scores in
the correct cohort. Groq gets the question, up to four earlier user questions,
language and a catalogue of available explanation **topics**, not raw report
descriptions, reviewer names, evidence references, database credentials or review
keys. Known server secrets are removed from question text before sending.

Groq returns a small JSON **explanation plan** (paragraph IDs and detail level).
The server validates it against the available claim IDs, supplies mandatory status
and comparison limits and renders the narrative from grounded bilingual blocks.
It does not display arbitrary model prose or accept replacement facts/numbers.
This is deliberately bounded explanation composition, not unrestricted free-form
LLM conversation. JSON mode alone is not schema enforcement; local validation is
required. See [Groq structured-output documentation](https://console.groq.com/docs/structured-outputs).

- Sources, located feature IDs and provenance are independent of the plan.
- `grounded_facts` keeps full factor arithmetic/status available even for a short
  explanation. The UI provides expandable **Grounded result details**.
- Pending reports cannot acquire a score, and administrative approval cannot be
  rewritten into field verification or completed repair.
- Reviewed and simulated factors remain separate. “1 of 1” explicitly means only
  one eligible record in the active scope, not highest urgency across the city.
- “Explain more” retains the previous question and expands the reason/arithmetic.
  Changing the map context clears the UI history. Earlier questions are untrusted
  conversational hints, never facts or permission to broaden scope.
- Reviewer factors are assessments. The assistant can quote recorded decision
  reasons/evidence references, but cannot invent why a value was assigned.
- Reviewer identity is the configured local key/name association, not independent
  verification of the human using that key. Separate user accounts remain future
  work if individual identity is required.
- No tools or review writes are given to this generation step. Existing read-only
  MCP subprocesses no longer inherit local reviewer credentials.

## Modes and validation

`answer_mode`: `local`, `groq` (validated Groq-assisted plan), or `local_fallback`.
The UI distinguishes these; `generation_model` is set only for a validated plan.
Context answers remain uncached because review data can change.

184 frontend tests, 169 normal Python tests (2 opt-in DB tests skipped) and 28 earlier real
HTTP/database integration checks passed; three additional tour integration checks
passed on the new graph. SDK transport tests cover valid/invalid
JSON and rate limits; other tests cover changed numbers/status, unknown claim IDs,
omitted mandatory caveats, pending scoring, source-envelope preservation, secret
redaction, follow-up expansion and scope reset. Build/schema/integrity checks and
actual Arabic/mobile browser checks passed. No current report was changed by the
browser check. Community raster tiles were blocked in automation.

The live provider check passed; see [GROQ_LIVE_CHECK.md](GROQ_LIVE_CHECK.md).
Docker and independent QGIS acceptance limits from the runbook remain unchanged.

[Visual answer cards and follow-up actions](ASSISTANT_PRESENTATION.md) are now implemented.
