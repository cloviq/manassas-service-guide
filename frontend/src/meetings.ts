export const sources = {
  city: 'https://manassascity.granicus.com/ViewPublisher.php?view_id=1',
  schools: 'https://www.mcpsva.org/events',
  board: 'https://www.mcpsva.org/page/school-board/',
  council: 'https://www.manassasva.gov/connect/city_clerk/manassas_council_meeting_center.php',
  councilRezoningAgenda: 'https://s3.amazonaws.com/granicus_production_attachments/manassascity/824dbd11e0185efb6876e8f64fbe65d00.pdf',
  councilVideo: 'https://www.regionalwebtv.com/manassascc',
  schoolVideo: 'https://www.regionalwebtv.com/manassassb',
  hearings: 'https://www.manassasva.gov/community_development/meetings_and_hearings/index.php',
  boundary: 'https://gis.manassasva.gov/server2/rest/services/BASE_COMPONENTS/ComponentsMap/MapServer/15',
  minutes: 'https://manassascity.granicus.com/MinutesViewer.php?clip_id=2179&doc_id=ade63974-c335-11f1-89ef-005056a84798&view_id=1',
};

export const bodies = ['City Council', 'School Board', 'Planning Commission', 'Architectural Review Board'] as const;
export type Body = typeof bodies[number];

interface Meeting {
  id: string;
  title: string;
  bodies: Body[];
  type: string;
  starts: string;
  room: string;
  item: string;
  participation: string;
  agenda: string;
}

// Use the publisher’s PDF objects through the certificate-valid S3 path-style host.
export const meetings: Meeting[] = [
  {
    id: 'budget', title: 'School budget goals for FY 2028', bodies: ['City Council', 'School Board'],
    type: 'Joint work session', starts: '2026-12-01T17:30:00-05:00', room: 'Community Conference Room',
    participation: 'No public-comment slot is listed on the posted joint agenda. It lists a budget discussion and adjournment. A remote comment channel for this session is unconfirmed.',
    item: 'The Council and School Board meet to discuss the school division’s budget priorities.',
    agenda: 'https://s3.amazonaws.com/granicus_production_attachments/manassascity/8b5b866e4573d8a512088fd8d7bedd9c0.pdf',
  },
  {
    id: 'main-street', title: 'Exterior alterations on Main Street', bodies: ['Architectural Review Board'],
    type: 'Archived board meeting', starts: '2026-11-17T17:30:00-05:00', room: 'Community Conference Room',
    participation: 'Closed. The agenda listed time for public comments. A remote submission method was not specified in this agenda.',
    item: 'Item 5.1 concerns proposed changes to the exterior of the church at 9350 Main Street.',
    agenda: 'https://s3.amazonaws.com/granicus_production_attachments/manassascity/65b48ad16dce0a19ba13ee2092af6bd00.pdf',
  },
  {
    id: 'center-street', title: 'Center Street apartments and parking garage', bodies: ['Planning Commission'],
    type: 'Archived public hearing', starts: '2026-09-02T17:30:00-04:00', room: 'Council Chambers, first floor',
    participation: 'Closed. The Commission held the hearing and recorded the testimony in its minutes. Its agenda also listed email, mail and voicemail for general public comments.',
    item: 'Item 5.1 asks whether the Commission should recommend rezoning 9007 Center Street to City Council.',
    agenda: 'https://s3.amazonaws.com/granicus_production_attachments/manassascity/7c33e8ab684148a5238ded12dcddf6340.pdf',
  },
];
