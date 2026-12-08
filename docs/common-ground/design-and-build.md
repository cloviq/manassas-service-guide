# Design & build

## Discuss a passage

Open the comment button beside a passage such as **Commission recommendation**, or highlight a sentence and choose **Comment on selected text**. The discussion panel names the passage and shows the selected quotation. **View passage** takes keyboard focus back to the text. Saved quotations are available from a keyboard-accessible list.

Replies stay with the original comment. Its author or a Guide administrator can resolve or reopen the thread. This status tells readers whether the conversation is settled. The linked minutes record what the public body decided. [Participation and official comment](README.md#where-your-comment-goes)

A passage gives a question about affordable units a precise reference. A question about how housing, traffic and business access fit together may span several passages, so each record also has a general discussion. This design draws on McLuhan’s observation that the form of a medium shapes how people use it. [McLuhan](evidence-library.md#res-0006)

## Implementation

- The [meeting registry](../../frontend/src/meetingRecords.ts) holds bodies, dates, locations and official links. The [passage catalog](../../catalog/meeting-passages.json) supplies the text and stable section IDs shared by the reader and API.
- The [meeting reader](../../frontend/src/MeetingReader.tsx) handles selection, saved quotations and focus. The [discussion panel](../../frontend/src/MeetingComments.tsx) loads threads, displays posting errors and offers a retry.
- The [API routes](../../backend/src/auth.rs) enforce access. The [forum handler](../../backend/src/forum.rs) validates the passage and quotation and uses a request ID to prevent duplicate posts on retry. PostgreSQL stores the author, public name, text and thread context. [Forum schema](../../backend/migrations/0007_forum.sql) · [Meeting discussions](../../backend/migrations/0008_meeting_discussions.sql)

## Release history

The [public meeting directory](https://github.com/cloviq/manassas-service-guide/pull/3) started with an archived decision and a fictional discussion. The [forum](https://github.com/cloviq/manassas-service-guide/pull/4) added persistent conversations. The [meeting reader](https://github.com/cloviq/manassas-service-guide/pull/5) attached those conversations to individual passages and quotations.

[Start here](README.md) · [Testing](testing.md)
