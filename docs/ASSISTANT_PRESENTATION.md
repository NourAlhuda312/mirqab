# Visual grounded answers

Map-context answers now start with a compact bilingual status/summary card.
Priority answers display the computed score, rank within the evidence cohort,
and three weighted contribution bars. Pending reports display no score. Region
answers show pending/approved/simulation counts. A short visible caveat preserves
the limits of administrative review, simulation and a one-of-one comparison.

Full explanation, grounded details, citations, warnings and provenance remain
expandable. Up to three contextual follow-up buttons send a real new question
through the same selected map scope, using the existing user-question history.
Exact questions already asked are omitted. Calculation follow-ups show the sum
visually; evidence questions quote only the recorded evidence reference, never
invent supporting observations. Changing map scope clears conversation history.

The `presentation` payload is server-authored from the same resolved rows and
arithmetic as the answer. Groq may choose a bounded explanation plan; it cannot
replace card numbers, review state, factors, citations or sources. Local fallback
retains the same card and labels its mode. This is bounded grounded composition,
not unrestricted generated prose. Read-only assistant calls do not review reports.

Verification: 169 normal Python tests passed (2 opt-in DB checks skipped), 184
frontend tests passed, and frontend schemas/production build passed. Four new
backend checks cover Arabic/English arithmetic, follow-up changes, pending-score
exclusion and source/provider independence. Browser Groq checks on the existing
approved obstruction retained 76.8/100, rank 1/1, review class and source; following
the calculation button submitted a new question. Three temporary routing fixtures
were removed and a before/after hash confirmed existing reports/reviews unchanged.
The build retains a non-blocking main-bundle-size warning. Independent QGIS and
Docker execution remain unverified as recorded in the runbook.
