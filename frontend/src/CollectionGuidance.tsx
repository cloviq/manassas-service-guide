import ExternalLink from './ExternalLink';
import { officialLinks } from './sources';

export default function CollectionGuidance() {
 return <details className="collection-guidance">
  <summary>Collection schedules and sorting</summary>
  <p>Check your regular pickup day and holiday changes in Waste Wise.</p>
  <ExternalLink url={officialLinks.trash_guidance}>Find my trash schedule</ExternalLink>
  <p>City yard waste is collected on Mondays. Loose leaves follow a separate seasonal route.</p>
  <ExternalLink url={officialLinks.yard_waste}>Yard waste information</ExternalLink>{' · '}
  <ExternalLink url={officialLinks.fall_leaf_guidance}>Fall leaf schedule and lookup</ExternalLink>
  <p><a href="/waste-collection.html">Waste collection, step by step</a></p>
 </details>;
}
