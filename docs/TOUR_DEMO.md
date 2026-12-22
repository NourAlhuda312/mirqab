# Campus corridor demo

From a clean download, launch as described in [DOWNLOAD.md](DOWNLOAD.md).
The eight fixtures in data/simulation/maintenance-tour-demo-v1.json use original OpenStreetMap vertices (© OpenStreetMap contributors, ODbL). All issue types, descriptions, scores and review decisions are synthetic. A–F are approved only for testing. G and H begin pending. There is no field survey, personal attribution or invented observation time.

In Map View turn off the 18 simulated observations, choose شارع رفيديا and ask about this area. D, an obstruction, leads A at 75 versus 27.5 points. G remains pending and cannot enter the ranking. This expectation is for an unchanged download.

Sign in as Municipality, open Maintenance Plans and click **Select demo stops A, B and C**. Select A, walking, no return. Recalculate after changing the objective.

| Goal | Stops | Network distance |
|---|---|---|
| Priority | A → B → C | 2,643 m |
| Minimum distance | A → C → B | 1,676 m |

A is a pothole on Rafidia, B is cracking on Academy Street, C is uneven paving near the water tower. B scores 85, C scores 52.5. The difference is 967 m (36.6%). These are sums of walking edges from the same pgRouting network. No guarantee of current access, turn restrictions, travel time or work costs.
