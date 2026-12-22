# Live Groq verification — 2026-12-16

The configured local runtime was activated in Groq mode with
`openai/gpt-oss-20b`. A small synthetic connection check succeeded, followed by
real application queries on one administratively approved report.

The tested sequence was “ليش هاي الأولوية؟” followed by “فسّر أكثر”, with
the first question supplied as conversational context. Both API responses
reported `answer_mode=groq`, the configured model and a completed
`groq_grounded_explanation` trace. These were actual provider calls, not mocked
responses or local fallbacks.

Before/after comparisons confirmed identical source citations, authoritative
grounded facts and calculations, report features/classification, dataset/AOI/
method/network versions, and stored original report plus review decision. The
follow-up explanation changed and included the detailed arithmetic. Request IDs
and computation times are expected to change between requests.

The existing in-app browser was reloaded, the same report was selected, and both
questions were submitted through the interface. Each visibly showed the
Groq-assisted explanation label, with the recorded administrative review status
and unchanged score. No report, review decision or source was edited.

The detailed proof and record fingerprint are private runtime artifacts, outside
Git. No API key, report ID, coordinates, street name or reviewer identity is
included in this public record. The local `.env` remains ignored; provider mode
is set to Groq. Restart the prepared runtime with the explicit `--chat-mode groq`
and `--env-file .env` arguments described in [GROQ_SETUP.md](GROQ_SETUP.md).

This verifies the scoped map explanation path on the tested model and account.
Bounded claim rendering and labelled fallback behavior remain intentional. It
does not certify unrestricted conversation, all model capabilities, individual
reviewer authentication, field conditions, Docker or independent QGIS review.
