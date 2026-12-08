# Stewardship & handoff

## Updating a meeting record

1. Match the body, date, case or ordinance number and source page. Use the minutes to attribute a motion or vote. If only an agenda is available, identify the scheduled action. Check the organizer’s current notice before describing a hearing as open. [September minutes](evidence-library.md#res-0002) · [November agenda](evidence-library.md#res-0003)
2. Update dates, locations and links in the [meeting registry](../../frontend/src/meetingRecords.ts) and reader text in the [passage catalog](../../catalog/meeting-passages.json). Keep passage IDs stable so existing discussions stay attached. When a sentence changes, check whether saved quotations still match.
3. Update the [source note](evidence-library.md) with the date and page. Have a second reader follow the record from the homepage on a phone-width screen, open the primary document and return to the discussion. [Testing](testing.md)

## Moderation and privacy

A public name links to a Guide account internally. Members can remove their own posts and administrators can remove others’. A removed parent can leave a placeholder so replies keep their context. A removed comment may still exist in backups. Before inviting wider participation, name a moderation contact, publish removal and appeal procedures, and set retention periods for posts and backups. [Forum handler](../../backend/src/forum.rs) · [Reply and redaction schema](../../backend/migrations/0008_meeting_discussions.sql)

Keep participant names, contact details, address evidence, account information, recordings, raw notes and sensitive operational settings outside Git. Let participants review findings about their experience and obtain permission before publishing even an anonymized quotation. [Design Justice Network](evidence-library.md#res-0007)

## Future participation policies

If residency becomes an eligibility condition, distinguish two questions. Is a location inside City limits? Does the applicant currently live there? Postal city names and ZIP codes can cross boundaries. Design a private review and correction process with renters and residents who need assistance. Offer alternatives to a deed or government ID and keep meeting records and official comment instructions open. [City boundary](evidence-library.md#res-0010) · [Papanek on inclusion](evidence-library.md#res-0009)

Before labeling someone as an official, confirm the office and the person’s consent. Identify the capacity in which they reply and explain how their response relates to the official record. [Current participation options](README.md#where-your-comment-goes)

[Start here](README.md)
