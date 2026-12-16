# Groq configuration and remaining generation work

Create an account and an API key in the
[Groq console](https://console.groq.com/keys). Set `GROQ_API_KEY` and `GROQ_MODEL`
in an ignored server `.env`; choose a currently available model permitted by your
account and supporting tool calls. Do not use `VITE_` for credentials and never
paste the key in a chat, screenshot, issue or commit. The existing Python Groq SDK
is already included in the backend dependencies. Internet access and available
request/token quota are required; no free/unlimited quota is assumed.

```powershell
.\.venv312\Scripts\python -m scripts.run_project --runtime <runtime-directory> --chat-mode groq --env-file .env
```

The current provider loop proposes validated read-only tools and reconstructs a
grounded answer locally. Map-context answers deliberately use the deterministic
resolver, regardless of this global mode. Adding a key therefore does **not**
automatically produce free-form contextual chat.

The next generation change needs a scoped synthesis step: give Groq only the
allowed, cited result summary; preserve review/simulation/historical status and
computed numbers; retain independent citations/provenance; handle provider errors
and quota failures; and test Arabic/English output against known records. It must
not approve reports, alter scores, broaden the selected area or infer missing
field evidence. Live provider verification has not been performed without a key.

Official references, checked 2026-12-16:

- [Quickstart and API-key environment variable](https://console.groq.com/docs/quickstart)
- [Currently supported models](https://console.groq.com/docs/models)
- [Organization rate limits and account-specific limits](https://console.groq.com/docs/rate-limits)
