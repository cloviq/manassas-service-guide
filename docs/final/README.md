# Where does a reply go?

[Baseline](https://github.com/cloviq/manassas-service-guide/tree/4f6dc8b) · [Reader change](../../frontend/src/MeetingReader.tsx) · [Regression test](../../frontend/src/Meetings.test.tsx) · [Wiki](../common-ground/testing.md) · [Pre-edit responses](proposal-review.json)

The pre-edit responses were captured before the reader change. This copy was added later with the student name removed. The review is AI-assisted. Independent student review and native 200% zoom remain open.

![Discussion evidence](discussion.svg)

[Starting screens, official options and reduced-width checks](navigation.svg)

## Baseline and task

Manassas Service Guide, Common Ground. Baseline https://github.com/cloviq/manassas-service-guide/tree/4f6dc8b1930e68c8af86a0c87164a1e31f5529cc • wiki https://github.com/cloviq/manassas-service-guide/tree/main/docs/common-ground. Run from the frontend preview at http://localhost:4173/ . Start on the signed-out homepage. Task — You live near Center Street and want the City to hear your perspective. Find the meeting record, determine who would see a reply there and where you would check how to reach the City. Stop before posting. Success requires identifying both audiences and finding a body-specific official source without an account. Expect Public meetings to lead to the archive, the record to show where discussion goes and the participation instructions to identify the official route. Use fixture data for the forum. No real comment or delivery. The Guide helps residents trace decisions and take part in local discussion. AI-assisted developer inspection, separate from student or resident observations.

## Walkthrough

O1 • before-start.png. Chromium, 390 × 844, signed out, fixture API. Expected Public meetings to lead to records. Tab and Enter opened the archive. Filtering to Planning Commission and opening Center Street worked. The links had a visible 3 px outline.  
O2 • before-discussion.png. Expected the recommendation comment count to explain participation. Enter moved focus to Comments on Commission recommendation. The empty thread showed View passage, Whole meeting and Sign in to post. The official link was visible above the panel, but the panel never said who sees posts or whether the clerk receives them. The reply destination required knowledge of the Guide. Interpretation — a reader could mistake discussion for testimony. No resident reaction was measured.  
O3 • before-options.png. Expected View passage to return to the record. It did. Keyboard activation of Find current official comment options focused Attend or comment remotely, including land-use guidance. No account required. Hearing shown as closed. Navigation passed, audience explanation incomplete.  
O4 • before-reflow.png. Expected the panel to fit at reduced width. Page and viewport both measured 640 CSS px at 640 × 422. This approximates reflow at twice zoom on 1280 × 844. Native 200% zoom was unavailable in this test browser. No physical device, screen reader, actual submission or resident test. Reference — W3C Easy Checks, Keyboard Focus and Zoom, https://www.w3.org/WAI/test-evaluate/easy-checks/

## Priority

I1 • P2, O2 and O3. A signed-out reader can reach City guidance but has to infer what signing in and posting accomplishes. The panel omits the public audience and delivery boundary. A missed chance to reach the clerk matters more than visual polish. The official route remains visible in the record and the interface makes no false claim of delivery, so P2 fits better than a demonstrated blocker. High confidence in the missing explanation, unknown frequency of misunderstanding. Small reader edit, existing directory dependency. Residents familiar with hearings may already distinguish the routes. Ask first-time commenters to explain both. The Guide maintainer should keep the link and explanation aligned with posting behavior.

## Proposal A

A1 • I1, O2–O3. Inside the discussion panel, immediately below the passage controls, explain who can read a post and that the Guide does not send it to the City. Link to the existing official participation section. Sketch A in the sketches below shows why the explanation precedes the empty state. A separate destination screen would interrupt readers who just want to read. The extra lines may push replies down on small screens. Test at 390 px. The panel must name the public audience, explain delivery and offer a keyboard route to the focused participation heading without sign-in or horizontal scrolling. Keep View passage working. Allow 20 minutes in MeetingReader.tsx and its test. The Guide maintainer owns the directory link. Revert the component and test if navigation regresses.

## Proposal B

B1 • Alternative for I1, O2–O3. Have the comment count open a choice between discussing in the Guide and checking City instructions. Sketch B in the sketches below labels both destinations before anyone signs in. This could make the difference more prominent than a short note, but it adds a step to every thread and could lose selected text. Test that either choice takes one activation from the chooser, Escape restores focus to the originating control and a selected quotation survives a return trip. Official guidance must remain available signed out. Estimate 60–90 minutes for MeetingReader.tsx, keyboard state, quotation handling and tests. No new database fields. The Guide maintainer would own focus behavior. Revert the chooser if it disrupts reading or loses a draft.

### Annotated sketches

| A · Context inside the thread | B · Choose a destination first |
| --- | --- |
| **Comments on Commission recommendation** | **Where do you want to comment?** |
| View passage · Whole meeting | Discuss in the Guide |
| Anyone can read posts here. Posting in the Guide does not send a comment to the City. | Anyone can read this discussion. |
| **How to comment officially** | **Check City instructions** |
| No comments on this passage yet. | Check the current notice for eligibility and deadlines. |
| Sign in to post | Cancel and return to the passage |
| *Keep the link within the focused panel above loading and empty states.* | *Preserve the quote and restore focus when the chooser closes.* |

## Decision before editing

Dec 15, 2026, 5:20 pm ET. AI-assisted implementation review for student verification. Proceed with bounded A1 on a branch. O2 directly supports adding context. O3 shows the route works already. The strongest objection is that duplicating a visible link may crowd the panel and suggest an archived case is open. Keep one short explanation and a how-to link, preserve the closure text and avoid promising delivery. A1 fits the edit window. B1 addresses the same omission but adds focus and selected-text risks without evidence a forced choice is needed. Defer B1 pending an uncoached reader test. Acceptance — read both audiences in the panel, reach official instructions by keyboard signed out, retain empty state and passage return, and fit 390 px. Revert the scoped change if those checks fail. Comprehension is still unknown. Snapshot copy — proposal-review.json.

## Implementation and retest

A1 implemented on avt319/final-revision. The same signed-out Center Street task used the same Chromium fixture, empty thread and 390 × 844 viewport. Compare before-discussion.png with after-discussion.png. MeetingReader.tsx now states that anyone can read posts and the Guide does not send them to the City. The new link sits inside the focused panel. Tab and Enter reached Attend or comment remotely without signing in (after-options.png). Focus outline visible, empty message retained, no page overflow at 390 or 640 px. View passage also passed the browser regression check. Meetings.test.tsx failed on the old panel and passed after the edit. All 74 frontend tests, build and 320/390/1280 px smoke checks passed. Keep A1. AI-assisted developer check only. Native 200% zoom and resident comprehension remain untested. No external comment sent.

## Handoff

Revised source and wiki — https://github.com/cloviq/manassas-service-guide/blob/avt319/final-revision/docs/common-ground/testing.md (see the Dec 15 entry). Run npm ci, npm run build and npm run preview inside frontend. The focused comments panel needed its own explanation of delivery, even though the record already linked to official options. The Guide maintainer should check links when hearing instructions change. Next, ask a new reader who sees the post and how to reach the clerk. B1 is lower priority pending that result. If needed, test both choices, Escape, focus return and quote retention. Separately verify actual 200% browser zoom. Codex assisted with inspection, proposals, implementation, tests and drafting these responses. The automated check establishes what the interface displays. The student should independently review the decision and repeat the task before submission.

## Test output

### Baseline

```text
start [390, 390, 1, 'BODY', 'rgb(23, 45, 50) none 3px']
tab Public meetings rgb(182, 95, 16) solid 3px
tab Read meeting record rgb(182, 95, 16) solid 3px
tab 0 comments rgb(182, 95, 16) solid 3px
Comments on Commission recommendation

View passage
Whole meeting

No comments on this passage yet.

Sign in to post
discussion [390, 390, 1, 'ASIDE', 'rgb(182, 95, 16) solid 3px']
links ['Find current official comment options']
reflow [640, 640, 1, 'ASIDE', 'rgb(182, 95, 16) solid 3px']
tab Find current official comment options rgb(182, 95, 16) solid 3px
options [390, 390, 1, 'H2', 'rgb(182, 95, 16) solid 3px']


Check the meeting notice for its comment period, submission method and deadline.

City Council

Look for Residents’ Time or a public hearing on the agenda. The meeting center lists the City Clerk’s contact information for questions about submitting remarks.

Council meetings and agendas
Watch City Council
School Board

Find the agenda and contact the Board about speaking at a specific meeting.

School Board meeting information
Watch the School Board
Land-use hearings

Match the case number and public body on the hearing notice before submitti
```

### Revision

```text
start [390, 390, 1, 'BODY', 'rgb(23, 45, 50) none 3px']
tab Public meetings rgb(182, 95, 16) solid 3px
tab Read meeting record rgb(182, 95, 16) solid 3px
tab 0 comments rgb(182, 95, 16) solid 3px
Comments on Commission recommendation

View passage
Whole meeting

Anyone can read posts here. Posting in the Guide does not send a comment to the City. How to comment officially

No comments on this passage yet.

Sign in to post
discussion [390, 390, 1, 'ASIDE', 'rgb(182, 95, 16) solid 3px']
links ['Find current official comment options', 'How to comment officially']
reflow [640, 640, 1, 'ASIDE', 'rgb(182, 95, 16) solid 3px']
tab How to comment officially rgb(182, 95, 16) solid 3px
options [390, 390, 1, 'H2', 'rgb(182, 95, 16) solid 3px']


Check the meeting notice for its comment period, submission method and deadline.

City Council

Look for Residents’ Time or a public hearing on the agenda. The meeting center lists the City Clerk’s contact information for questions about submitting remarks.

Council meetings and agendas
Watch City Council
School Board

Find the agenda and contact the Board about speaking at a specific meeting.

School Board meeting information
Watch the School Board
Land-use hearings

Match the case number and public body on the hearing notice before submitti
```

### Browser checks

```text
PASS at 320px: public and signed-in forum entry, filter, decision record, discussion link and keyboard navigation
PASS at 390px: public and signed-in forum entry, filter, decision record, discussion link and keyboard navigation
PASS at 1280px: public and signed-in forum entry, filter, decision record, discussion link and keyboard navigation
PASS: blocked authenticated Guide chunk shows recovery and reload restores the signed-in view
```

### Frontend suite

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> manassas-service-guide@0.1.0 test
> vitest run


 RUN  v4.1.11 frontend


 Test Files  8 passed (8)
      Tests  74 passed (74)
   Start at  17:29:45
   Duration  12.06s (transform 2.92s, setup 2.45s, import 4.50s, tests 21.03s, environment 10.43s)
```
