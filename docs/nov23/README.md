# Whose concern disappears?

[Open the prototype source](../../frontend/public/center-street.html). Download the file and open it in a browser, or run the Guide and visit `/center-street.html`. All comments are fictional. Classmate testing and a feedback-based revision are pending.

![Screens evidence](screens.svg)

## Resident scenario

Sam commutes by bus to Center Street. Between shifts, Sam checks the Guide on a phone to see whether the summary preserved a request for a step-free route from the stop to the shops during construction. Sam needs a way to point out a missing detail without attending another meeting.

## Civic tradeoff

A quick summary can save time, but whoever chooses the themes gets to decide what counts as a concern. Reading every original preserves the speaker’s wording and lets readers decide what matters. It also asks people to do more work as the discussion grows. The Guide offers both paths up front. It puts an uncited comment back within reach even if the summary makes the discussion sound settled.

## Sources and limits

Marshall McLuhan, Understanding Media, “Numbness” (p. 47) and “The Medium is the Message” in MIT’s excerpts. https://web.mit.edu/21l.015/fall98/classes/mcluhan.html  
The arrangement of the discussion can change what people notice. Applying this to AI summaries is an interpretation. The passage cannot predict how Sam would behave.  
  
Design Justice Network Principles, 2, 3, 6 and 10. https://designjustice.org/read-the-principles  
Sam can challenge the summary in Sam’s own words, and the original discussion remains available. These principles cannot substitute for speaking with residents who use the route.  
  
NIST AI 600-1, Generative Artificial Intelligence Profile, §§2.2 and 2.7. https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf  
A plausible answer can attract more trust than it deserves. Showing the uncited source makes checking possible. The omission here is scripted and cannot establish a model error rate.  
  
Manassas Service Guide, Common Ground, “Follow the Center Street rezoning” and “Where your comment goes.” https://github.com/cloviq/manassas-service-guide/blob/4f6dc8b/docs/common-ground/README.md  
The existing Guide separates neighborhood discussion from official testimony. The wiki documents the workflow. It does not establish a City review process for this proposed feature.

## Prototype

Open center-street.html in a browser. Start at Center Street rezoning. Source file — https://github.com/cloviq/manassas-service-guide/blob/avt319/nov23-ai-summary/frontend/public/center-street.html. In a running copy of that branch visit /center-street.html.

## Resident questions

Meeting — Will the City see my feedback? This exercise sends nothing. For an official comment, check the current hearing notice for the correct public body, case and deadline. This hearing has closed.  
  
Summary — How was this summary made? All three comments were supplied in this example. The simulated summary selected two themes. No vote was taken. An uncited comment may contain a concern the summary missed.  
  
Originals — What if the summary missed my point? Choose “Flag” under the original and describe the missing detail. If your words are missing from the source itself, ask the Guide moderator to check the source first. This demo only previews that process.

## Extension

The summary lets a neighbor catch up on a meeting discussion during a short break. The more important extension is the ability to move from a shared account back to the particular speaker. A resident can point to comment 03 and show exactly what the account missed.

## Amputation

Reading about parking alone, a reader might think a few more spaces would address the problem. That would do nothing for a neighbor who needs a step-free route from the bus stop. In McLuhan’s terms, the possible amputation is the habit of listening for a different account. The example shows an omission, but it cannot demonstrate a lasting change in how residents listen.

## AI and verification

AI should suggest themes and show the comments behind them. It should never decide that a concern is unimportant because only one person raised it. Codex drafted the sample discussion, built the interface and ran automated checks at 320, 390 and 1280 pixels. Those checks covered the bypass, validation, editing, draft separation and reset. The summary is fixed sample text. No comments go to a model or the City.

## Midpoint challenge

The summary mentions parking and misses the step-free route. The comparison now includes the uncited comment alongside both cited ones. Sam can check that the request exists in the original, flag it and preview a correction. The interface does not guess why it was omitted. In a working service the Guide moderator would check the source and any applicable rules, then correct the summary or explain the decision. No request leaves this prototype.

## Testing

Classmate observation pending. No peer result or peer-driven revision is claimed. The automated walkthrough verified that the preview kept the selected comment and could be edited. It cannot show whether a new reader finds that route without help.

## Next investigation

The sample leaves out people who rely on that route but never post in the Guide. Before real use, invite residents who use the bus stop to compare a summary with the original discussion. Ask what they would correct, then ask the moderator to demonstrate how a disputed omission would be resolved and communicated.

## Classmate walkthrough

Start at center-street.html. Give a classmate only this task.

“Imagine you wrote about getting from the bus stop to the shops during construction. Find out whether your concern comes through in the summary. If something needs to change, show what you would do and explain who would see it.”

Avoid naming controls or guiding the tester. Use invented details only.

Date and device:
First action:
Where the tester paused or took a different path:
What the tester said would happen next:
One change prompted by this observation:
Before and after evidence:
What remains untested:

Replace the pending paragraph in the Nov 23 worksheet and export a new PDF after the revision.
