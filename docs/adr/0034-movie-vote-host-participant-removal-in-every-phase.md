# Movie Vote: host participant removal in every phase

**Status:** Accepted — supersedes the suggest-only removal rule in [ADR 0023](./0023-movie-vote-quorum-controls-suggest-only.md) and the "Suggest-only removal" section of [ADR 0028](./0028-movie-vote-host-phase-and-participant-quorum.md).

## Context

ADR 0023 froze the voter set once **voting phase** started, and ADR 0028 offered **force-finish voting** as the escape hatch for a voter who disappears mid-ballot. On a real movie night (debug log `X3RXXS-2026-12-18T03-00-23-973Z`) a guest's phone went silent the moment the ballot arrived and never returned. The **host** could not remove the dead seat, waited, and finally forced results. Forcing works, but it is a blunt tool: it ends voting for everyone at once, instead of dropping one stale seat and letting the room finish on its own when the rest have voted.

## Decision

**Host participant removal** and **clear guests** are available in **suggest**, **voting** and **results phase**. The **quorum controls** list is shown in every phase.

- Removing a seat during **voting phase** drops it from the voter set (and discards any **ranking** it had submitted), then re-checks whether every remaining voter has voted; if so the **room** advances to **results phase** automatically.
- Removing during **results phase** does not recompute the **election outcome**; it matters if the **host** later moves back to **voting**.
- **Quorum requirement** toggles stay **suggest phase** only (they are inert since ADR 0028 anyway).
- **Force-finish voting** stays as it is.

## Consequences

The **host** can now change who must vote while rankings are in flight, which ADR 0023 deliberately avoided. We accept that: the **host** is a trusted person in the same room, removal needs confirmation, and a removed **guest** who comes back rejoins as a new seat (not a voter for the current ballot).
