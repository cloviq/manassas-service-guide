# Testing

## Technical checks observed December 8, 2026

Checked the code at `7ca6bbc` on an isolated local checkout. All browser interactions used fixtures. No public post was created and no official comment was submitted.

- **Homepage to decision.** The production frontend built successfully. The [Chromium smoke test](../../frontend/scripts/check-public-meetings.py) passed at 320, 390 and 1280 CSS pixels. It followed the homepage meeting link, filtered to Planning Commission, opened Center Street, moved focus into the comments and back to the passage, and checked the current official-options link. It also checked the visible Community forum entry in signed-out and signed-in fixture states.
- **A posting interaction.** All 74 frontend tests passed. The [forum tests](../../frontend/src/Forum.test.tsx) use mocked responses to exercise choosing a name, publishing, replying, resolving, reopening and removing a root while preserving replies. The [reader tests](../../frontend/src/Meetings.test.tsx) cover saved and overlapping quotes. These checks exercise the interface without establishing a live database round trip.
- **Failure and recovery.** The browser test deliberately blocked the signed-in Guide bundle. A recovery screen appeared and reloading after the bundle became available restored the signed-in view. The local preview had no API server; topic-list proxy requests outside its fixtures could not connect.
- **Access at the server.** The [focused Rust test](../../backend/tests/forum_http.rs) passed. With the database intentionally unavailable, anonymous reads reached the database path (503), while anonymous publish, delete and resolution requests received 401. The three tests requiring disposable PostgreSQL were outside this run. Persistence and moderation are also documented in the implementation and migrations.

To reproduce, run `npm ci`, `npm test`, `npm run build` and `npm run preview` in `frontend/`. With Playwright and Chromium available, run `python frontend/scripts/check-public-meetings.py` from the repository root against that preview. From `backend/`, the access check is `cargo test --locked --test forum_http signed_out_visitors_can_read_but_cannot_publish_or_delete`.

## Two technical revisions and their retests

- **Finding the right comment route.** The original directory gave generic hearing guidance. A [revision to meeting participation guidance](https://github.com/cloviq/manassas-service-guide/commit/a7139ba95be8960daffa34927185f65462cda184) identified comment options by body and distinguished the joint work session, whose agenda listed no comment period. On the current build, the browser check opened the joint meeting’s participation panel and checked that the remote-options heading received focus and its next Tab reached the Council agenda link. This tests navigation. Whether a resident chooses the right channel is still open. [Joint agenda](evidence-library.md#res-0004)
- **Reopening a saved quotation.** The first passage reader let a pointer user select an existing highlight. A [keyboard-access revision](https://github.com/cloviq/manassas-service-guide/commit/58fcc7fe61c39dfeddcaa5c9537930e45998f5fd) added a list of saved quotations for each passage. The current reader test opened that list and selected a repeated quotation using Enter. The corresponding marks were selected and focus moved to the discussion. A screen-reader session remains outstanding. [Reader regression tests](../../frontend/src/Meetings.test.tsx)

## Resident test to run

No consented participant observations or independent peer critique for this meeting workflow were available for publication. The following prompts are proposed. Use an isolated class instance, invented messages and test accounts. Observe what people do before explaining the interface.

1. **Find the decision.** “You heard Center Street was approved. Find what the Commission actually did and show where you would check Council’s action.” Record whether the reader finds the minutes and distinguishes a recommendation from a final vote.
2. **Choose where to speak.** “You want your concerns in the public record for a current hearing. Where would you check the deadline? Where would a comment you post in the Guide appear?” Stop before submission. Record any mistaken expectation that a forum post reaches the clerk.
3. **Return to a passage.** On a narrow screen and with keyboard alone, ask the reader to open a discussion, reply with a preset question in the test instance and return to the sentence. Record a focus trap, an inaccessible highlight or a point at which help was needed. Ask the reader what they would change. [RES-0008](evidence-library.md#res-0008)

Invite people whose routines differ, including someone who usually cannot attend in person. Offer large text, a preferred language or an assisted session. For each task, publish only an agreed anonymous finding, whether help was needed, and the limitation of that observation. A classroom peer can separately challenge the interpretation.

## Two revision candidates

- **If readers mistake a recommendation for approval**, revise the actor and action in the passage heading. Retest task 1 with the revised and previous versions; record which source the reader uses and whether the error recurs.
- **If readers expect their forum post to reach the clerk**, label the destination beside the post button and show the official route before drafting. Retest task 2 without prompting; record where the reader would send each kind of input.

Neither candidate has a participant outcome yet. Also outstanding are screen-reader use, enlarged text, real-device text selection and a database-backed run with a disposable test account. Do not present the browser widths as participant testing or a WCAG assessment.

[Start here](README.md) · [Stewardship & handoff](stewardship-and-handoff.md)
