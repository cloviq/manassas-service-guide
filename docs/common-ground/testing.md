# Testing
## December 15 revision · Where does a reply go?

**Decision.** On [the original build](https://github.com/cloviq/manassas-service-guide/tree/4f6dc8b), opening the Commission recommendation discussion moved focus past the official instructions. The empty panel offered sign-in without explaining who gets a reply. The official link was visible above it at 390 px. That distinction matters when a neighbor wants to address the City.

**Build.** [The reader](../../frontend/src/MeetingReader.tsx) now explains the public audience and lack of City delivery inside the discussion. “How to comment officially” leads to the existing participation section. A separate destination chooser would add a step and could disrupt selected text. The Guide maintainer should review the link whenever the directory or delivery model changes. Reverting the reader and its test restores the original behavior.

**Retest.** A signed-out Chromium check used an empty fixture thread at 390 × 844. From Public meetings, filter to Planning Commission, open Center Street and activate the recommendation comment count. The focused panel now includes both the explanation and link. Tab and Enter reached the official instructions without an account. The page fit at 390 and 640 CSS pixels. Native 200% zoom, a physical phone and comprehension remain unverified. No message was sent. The production build, 74 frontend tests and browser checks at 320, 390 and 1280 px passed. [W3C Easy Checks](https://www.w3.org/WAI/test-evaluate/easy-checks/) guided focus and reflow checks.

**Next check.** Ask an unfamiliar reader where a reply appears and how to reach the clerk. If confusion persists, the Guide maintainer should prototype the second-choice screen, then verify that cancel restores focus and preserves the quote. This is a follow-up after reader evidence. Codex drafted the alternatives, implemented the change and ran fixture checks. These results describe browser behavior only.


## Checks run December 8, 2026

The local production build at `7ca6bbc` passed. Browser and frontend tests used fixtures.

- **Find and discuss a decision.** At 320, 390 and 1280 CSS pixels, Chromium followed the homepage link, filtered to Planning Commission, opened Center Street, moved focus into the discussion and returned to the passage. The forum link was visible when signed in and signed out. [Browser check](../../frontend/scripts/check-public-meetings.py)
- **Post and reply.** All 74 frontend tests passed. They covered choosing a name, publishing, replying, resolving and reopening a thread, removing a parent while retaining replies, and opening saved or overlapping quotations. [Forum tests](../../frontend/src/Forum.test.tsx) · [Reader tests](../../frontend/src/Meetings.test.tsx)
- **Recover from a missing download.** The browser check blocked the signed-in Guide bundle, showed the recovery screen and restored the Guide on reload when the bundle was available.
- **Enforce sign-in on writes.** The Rust test returned 401 for anonymous publish, delete and resolution requests. Public reads reached the unavailable database and returned 503. The local preview had no API server for requests outside its fixtures. The three tests that require disposable PostgreSQL were not run. [Server test](../../backend/tests/forum_http.rs)

To repeat the checks, run `npm ci`, `npm test`, `npm run build` and `npm run preview` in `frontend/`. From the repository root, run `python frontend/scripts/check-public-meetings.py` with Playwright and Chromium available. In `backend/`, run `cargo test --locked --test forum_http signed_out_visitors_can_read_but_cannot_publish_or_delete`.

## Regressions covered

- The directory originally gave generic hearing guidance. After [participation options were grouped by body](https://github.com/cloviq/manassas-service-guide/commit/a7139ba95be8960daffa34927185f65462cda184), the browser check opened the joint meeting’s participation panel and verified that tabbing from the remote-options heading reached the Council agenda link. [Joint agenda](evidence-library.md#res-0004)
- Reopening a saved highlight originally required a pointer. After the [reader gained a list of quotations](https://github.com/cloviq/manassas-service-guide/commit/58fcc7fe61c39dfeddcaa5c9537930e45998f5fd), the reader test selected a repeated quote with Enter, checked the matching highlights and confirmed focus moved to the discussion. [Keyboard criterion](evidence-library.md#res-0008)

## Resident test to run

Resident sessions have yet to be documented. Use test accounts and invented replies in an isolated instance. Invite people with different schedules and access needs, and offer large text, a preferred language or assistance.

1. Ask a reader to find what the Commission decided about Center Street and where to check Council’s action. If they mistake the recommendation for approval, revise the passage heading and repeat the task.
2. Ask where a comment on a current hearing would reach the clerk and where a Guide reply would appear. Stop before submission. If readers confuse the destinations, revise the wording beside the post button and retest without prompting.
3. Ask the reader to open a passage discussion, reply, and find the same sentence again. Note where they need help. Screen-reader navigation, enlarged text and text selection on a physical phone still need testing.

[Start here](README.md) · [Stewardship & handoff](stewardship-and-handoff.md)
