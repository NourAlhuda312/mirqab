# Persistent test-only maintenance tour

The user explicitly requested three approved synthetic reports to remain available
for comparison in the prepared local runtime. They are not a field survey. Real
public OSM node locations anchor the example; damage categories and assessment
values are generated. No field observation date, photo or inspection was invented.

The street filter is **اختبار جولة الصيانة فقط**. Source `TEST-TOUR-DEMO-V1` is
registered as a course demonstration with explicit synthetic/no-field-survey
metadata. Each popup description, landmark, source locator, evidence reference
and approval reason states that it is a technical test. The original payload
keeps `verification_status=synthetic_test_only`. Administrative approval means
the example is admitted for testing, not that a real defect has been verified.

| Stop | Synthetic type | Condition | Exposure | Access | Score /100 |
|---|---|---:|---:|---:|---:|
| A | Pothole | 0.20 | 0.30 | 0.40 | 27.5 |
| B | Cracking | 0.90 | 0.80 | 0.80 | 85.0 |
| C | Uneven paving | 0.60 | 0.50 | 0.40 | 52.5 |

Use all three stops, start at **A (Pothole)**, select **Walking**, and leave return
to start off. Priority-first visits **A → B → C**, displayed as **1,424 m**.
Shortest distance visits **A → C → B**, displayed as **925 m**. The unrounded
network-distance reduction is about **498 m (35%)**; independently rounded totals
can differ by a metre when subtracted. These are example network costs, not a
municipal repair plan, vehicle-navigation certification or an accessibility survey.

The assistant still classifies these technically approved examples as synthetic,
so their generated factors never enter the real-report priority cohort. A tour
mixing these examples with an ordinary user report is rejected. The existing
OSM-derived access caveats and unverified connector rules remain unchanged.

Two additional read-only integration checks verify the synthetic chat cohort,
separate real-report ranking, labelled route sources/warnings, different visit
orders/distances and mixed-selection rejection. All five current tour/demo HTTP
checks and 169 normal Python tests passed (2 opt-in checks skipped). A before/after
hash of every pre-existing report and review confirmed no changes to those rows.
Both objectives and visible test labels were verified in the Arabic interface.

The public [fixture description](../data/simulation/maintenance-tour-demo-v1.json)
contains only the three synthetic examples and their public OSM provenance.
It contains no original user report, reviewer key or private runtime state.
It documents this snapshot; it is not automatically imported on startup, and
loading the code archive on another computer does not clone the local database
or approve records. Private approval receipts remain in the prepared local DB.
