# Design & build

## Follow a decision through the Guide

1. From **Public meetings**, choose a body and **Read meeting record**. The archive supplies dated records. The organizers’ calendars carry current schedules.
2. In the Center Street record, read **Agenda item**, **Commission recommendation** and **Council consideration**. Open the original documents before inferring a vote. Item 5.1, the Commission’s 7–0 recommendation and the later Council agenda entry are three different pieces of evidence. [RES-0001](evidence-library.md#res-0001) · [RES-0002](evidence-library.md#res-0002) · [RES-0003](evidence-library.md#res-0003)
3. Open a passage’s comments using its button, or select a quotation and choose **Comment on selected text**. The panel identifies the selected passage. **View passage** returns keyboard focus to its text. General discussion gives readers somewhere to raise a question that crosses sections.
4. A visitor can read without an account. To post, sign in and choose a **Public name** on the first contribution. A reply belongs to its original thread. The thread’s author or a Guide administrator can resolve or reopen it. Resolving a thread changes its discussion status; it records no government decision.
5. For input on the public record, use **Attend or comment remotely**, then check the body, case, deadline and method on the current notice. The September hearing is closed. The December joint budget agenda lists no comment slot. A broadcast lets someone follow proceedings, while the notice governs participation. [RES-0004](evidence-library.md#res-0004)

## What changed

| Repository milestone | Change a reader can see |
| --- | --- |
| [Public meeting preview, PR 3](https://github.com/cloviq/manassas-service-guide/pull/3) | Added the public meeting directory and a clearly fictional discussion alongside an archived decision. |
| [Community forum, PR 4](https://github.com/cloviq/manassas-service-guide/pull/4) | Replaced the fictional participation flow with publicly readable topics and authenticated posts saved under a public name. |
| [Meeting discussions, PR 5](https://github.com/cloviq/manassas-service-guide/pull/5) | Put comments beside a passage or quotation, kept replies with their parent, and made saved quotations reachable by keyboard. |

McLuhan’s question here is what the arrangement makes easy to notice. A passage link lets a neighbor ask “What did the Commission recommend?” beside the exact sentence. The same arrangement can bury a question that spans housing, traffic and access. Keeping general discussion available gives that question a place. Whether people can find it still needs testing. [RES-0006](evidence-library.md#res-0006)

## Where the behavior lives

- The [meeting registry](../../frontend/src/meetingRecords.ts) holds bodies, dates, rooms and sources. The [passage catalog](../../catalog/meeting-passages.json) contains the Guide’s summaries. A highlighted quotation comes from this text; check the linked PDF for the primary record.
- The [reader](../../frontend/src/MeetingReader.tsx) handles selection and focus. [Comment controls](../../frontend/src/MeetingComments.tsx) distinguish an empty conversation from a failed load, support retry and report posting errors.
- [Server routes](../../backend/src/auth.rs) separate public reads from authenticated writes. The [forum implementation](../../backend/src/forum.rs) checks section and quote context before saving. A retry uses a request ID to avoid duplicate posts. [Forum tables](../../backend/migrations/0007_forum.sql) and the [meeting-discussion migration](../../backend/migrations/0008_meeting_discussions.sql) store the alias, author link, text and thread context in PostgreSQL.

Guide authentication establishes control of an account. The current schema and routes confer neither verified City residency nor a verified official role. A named official could participate as an ordinary member; the software does not attest to that identity, notify an office or promise a reply. [Future governance questions](stewardship-and-handoff.md)

[Start here](README.md) · [Testing evidence](testing.md)
