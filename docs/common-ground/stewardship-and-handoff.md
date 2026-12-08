# Stewardship & handoff

## Keep the public record traceable

A student maintainer can update a meeting summary; the issuing body controls its agenda and minutes. For each edit, match the body, meeting date, case or ordinance and exact page. Keep a recommendation attributed to the Commission and any subsequent vote attributed to Council. Where minutes are missing, say which document is available and leave the outcome open. Recheck the applicable notice before describing any hearing as open. [September minutes](evidence-library.md#res-0002) · [Later Council agenda](evidence-library.md#res-0003)

1. Update the [meeting registry](../../frontend/src/meetingRecords.ts) for links, dates and rooms. Update the [shared passages](../../catalog/meeting-passages.json) for reader text. Preserve existing passage IDs so earlier discussions stay associated with their section.
2. Review saved quotations when editing their source text. A stable section ID preserves the thread’s location, but a changed sentence may no longer match an old highlight. Keep the original source citation and check the result before publishing.
3. Update the relevant [RES note](evidence-library.md), its date and its limitation. Have a second reader follow the homepage route, compare the passage with the original document, and check the discussion and official link on a phone-width screen. [Repeatable checks](testing.md)

## Care for people who post

An alias is public and linked to a Guide account internally. Members can remove their own posts; administrators can remove others’. Removing a root can leave a placeholder so other people’s replies retain their context. Removing a displayed comment is different from guaranteeing deletion from every backup. The project has no documented residency review, verified officeholder badge or guaranteed official response. [Forum implementation](../../backend/src/forum.rs) · [Redaction and reply structure](../../backend/migrations/0008_meeting_discussions.sql)

Before inviting wider participation, assign an accountable moderation contact, publish the rules for removal and appeals, and decide retention and backup handling. Ask a renter and a resident who needs assistance to review any eligibility proposal. A postal city or ZIP can span jurisdictions; a City boundary establishes a location, and a separate process would have to establish occupancy. A deed or government ID requirement would shift substantial work and risk onto the people seeking to speak. Offer private assistance, alternatives and correction if such a policy is ever approved. Keep public browsing and official comment guidance open. [Boundary source](evidence-library.md#res-0010) · [Papanek and inclusion](evidence-library.md#res-0009)

For officials who want to answer, a future steward would need to confirm office and consent, label the capacity in which someone is replying, and explain whether the reply has any relationship to an official record. Until those arrangements exist, direct time-sensitive questions to the body’s published contact.

## Evidence and AI handoff

The public wiki contains citations, design decisions, aggregate technical results and proposed tasks. Keep names of testers, contact details, address evidence, account information, recordings, raw notes and sensitive operational settings outside Git. Ask permission before publishing even an anonymized quote. Let participants review a finding attributed to their experience. [Design Justice Network](evidence-library.md#res-0007)

For this documentation revision, an AI assistant drafted and organized the six pages, opened the cited sources and checked the current README, code, migrations and tests. It corrected the earlier preview-only description against the persistent forum, separated the Commission vote from Council’s agenda, and labeled fixture results and untested questions. No resident interview or official reply was generated as evidence. A maintainer should repeat the source and route checks when either the meeting record or the software changes.

[Start here](README.md) · [Community & need](community-and-need.md)
