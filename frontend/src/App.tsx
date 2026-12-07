import { useRef, useState, type ReactNode } from 'react';
import SiteHeader from './SiteHeader';
import ExternalLink from './ExternalLink';
import DemoIntake from './DemoIntake';
import ExploreMap from './ExploreMap';
import SourceDetails, {SourceRecordLinks, type SourceLinks} from './SourceDetails';
import CollectionGuidance from './CollectionGuidance';
import { sourceNotice } from './sources';
export type RecordType = 'service' | 'place' | 'route' | 'outage' | 'infrastructure';
export interface Service { id: string; name: string; description: string; category: string; provider_name: string; jurisdiction: string; official_url: string; source_url: string; instructions?: string; record_type?: RecordType; source_key?: string; source_record_id?: string | number; details?: Record<string,string|number>; links?: SourceLinks; attributes?: Record<string, unknown>; geometry?: unknown; segment_count?: number; segments?: {id: string; source_record_id: string; source_url: string; details?: Record<string,string|number>; links?: SourceLinks}[] }
interface Results { items: Service[]; search_mode: 'keyword' | 'hybrid' | 'database'; warning?: string; total?: number; limit?: number; offset?: number }
export default function App({accountBar}: {accountBar?: ReactNode} = {}) {
 const [mapId, setMapId] = useState('');
 const [mode, setMode] = useState<'service' | 'map'>('service');
 const [detail, setDetail] = useState<Service>();
 const [detailId, setDetailId] = useState('');
 const [detailLoading, setDetailLoading] = useState(false);
 const [detailError, setDetailError] = useState('');
 const detailSequence = useRef(0);
 async function openDetail(id: string) {
  const sequence = ++detailSequence.current;
  setDetailId(id); setDetail(undefined); setDetailLoading(true); setDetailError('');
  try {
   const response = await fetch(`/api/services/${encodeURIComponent(id)}`, {headers: {Accept: 'application/json'}});
   if (!response.ok) throw new Error('Detail failed');
   const service = await response.json();
   if (sequence === detailSequence.current) setDetail(service);
  } catch {if (sequence === detailSequence.current) setDetailError('Could not load details. Select View details to try again.');}
  finally {if (sequence === detailSequence.current) setDetailLoading(false);}
 }
 const [query, setQuery] = useState('');
 const [category, setCategory] = useState('');
 const [type, setType] = useState('service');
 const [offset, setOffset] = useState(0);
 const [searchedQuery, setSearchedQuery] = useState('');
 const [results, setResults] = useState<Results>();
 const [loading, setLoading] = useState(false);
 const [error, setError] = useState('');
 const searchSequence = useRef(0);
 async function search(selected = category, selectedType = type, nextOffset = 0) {
  const sequence = ++searchSequence.current;
  setLoading(true); setError(''); setResults(undefined); setOffset(nextOffset); setSearchedQuery(query.trim());
  try {
   const response = await fetch(`/api/services?${new URLSearchParams({q: query, category: selected, type: selectedType, limit: '20', offset: String(nextOffset)})}`, {headers: {Accept: 'application/json'}});
   if (!response.ok) throw new Error('Search failed');
   const data = await response.json();
   if (sequence === searchSequence.current) setResults(data);
  } catch { if (sequence === searchSequence.current) setError('Could not load services. Please try again.'); }
  finally { if (sequence === searchSequence.current) setLoading(false); }
 }
 return <main>
  <SiteHeader current="home"/>
  {accountBar}
  <nav className="mode-switch" aria-label="Service guide">
   <button aria-pressed={mode === 'service'} onClick={() => setMode('service')}>Find a service</button>
   <button aria-pressed={mode === 'map'} onClick={() => setMode('map')}>Explore map</button>
   <a href="/waste-collection.html">Learn waste collection</a>
  </nav>
  {mode === 'map' && <ExploreMap featureId={mapId}/>}
  <div hidden={mode !== 'service'}>
   <h1>How can we help?</h1>
   <form role="search" onSubmit={e => {e.preventDefault(); void search();}}>
    <label htmlFor="query">What do you need help with?</label>
    <input id="query" type="search" value={query} onChange={e => {
     setQuery(e.target.value); setOffset(0); setResults(undefined); setLoading(false); setError(''); ++searchSequence.current;
    }}/>
    <button>Search</button>
   </form>
   <div className="type-filter">
    <label htmlFor="resource-type">Resource type</label>
    <select id="resource-type" value={type} onChange={e => {setType(e.target.value); void search(category, e.target.value);}}>
     {[['service', 'Services'], ['all', 'All resources'], ['place', 'Places'], ['route', 'Routes'], ['outage', 'Outages'], ['infrastructure', 'Infrastructure']].map(([value, label]) =>
      <option key={value} value={value}>{label}</option>
     )}
    </select>
   </div>
   <div aria-label="Service categories">
    {['Trash & recycling', 'Water & sewer', 'Electricity', 'Streets & sidewalks', 'Other services'].map(label =>
     <button key={label} aria-pressed={category === label} onClick={() => {
      const next = category === label ? '' : label;
      setCategory(next); void search(next);
     }}>{label}</button>
    )}
   </div>
   {category === 'Trash & recycling' && <CollectionGuidance/>}
   <p role="status">{loading ? 'Searching…' : results && resultSummary(results, offset)}</p>
   {error && <div role="alert">{error}<button onClick={() => void search()}>Try again</button></div>}
   {results?.warning && searchedQuery && <p>Some matches may be missing. Try a different search term.</p>}
   {results?.items.length === 0 && (type === 'service' && searchedQuery && offset === 0
    ? <section aria-label="No matching services">
       <p>No matching services for “{searchedQuery}”.</p>
       <p>Include routes, places and other resources{category ? ` in ${category}` : ''}.</p>
       <button type="button" onClick={() => {setType('all'); void search(category, 'all');}}>Search all resources</button>
      </section>
    : !offset && <p>No {type === 'service' ? 'services' : 'resources'} found. Try different words or another category.</p>
   )}
   {results?.items.map(item => <article key={item.id}>
    <span className="record-type">{item.record_type ?? 'service'}</span>
    <h2>{item.name}</h2>
    {item.segment_count != null && <span className="pill">{item.segment_count} street segment{item.segment_count === 1 ? '' : 's'}</span>}
    <p>{item.description}</p>
    <dl>
     <dt>{!item.record_type || item.record_type === 'service' ? 'Responsible provider' : 'Data publisher'}</dt><dd>{item.provider_name}</dd>
     <dt>Jurisdiction</dt><dd>{item.jurisdiction}</dd>
    </dl>
    {item.links ? <SourceRecordLinks links={item.links} sourceUrl={item.source_url}/> :
     <ExternalLink url={item.official_url} fallback="Official link unavailable">{!item.record_type || item.record_type === 'service' ? 'Official service information' : 'View official source'}</ExternalLink>}
    <button onClick={() => void openDetail(item.id)}>View details</button>
    {item.record_type === 'route' && <button onClick={() => {setMapId(item.id); setMode('map'); window.scrollTo?.(0,0);}}>Show on map</button>}
    {detailId === item.id && detailLoading && <p role="status">Loading details…</p>}
    {detailId === item.id && detailError && <p role="alert">{detailError}</p>}
    {detailId === item.id && detail && <section aria-label="Service details">
     {(detail.record_type ?? item.record_type) === 'outage' && !sourceNotice(detail.source_key) && <p className="notice">Historical outage record. Check with the utility for current conditions.</p>}
     {detail.instructions && <p>{detail.instructions}</p>}
     <SourceDetails details={detail.details} sourceKey={detail.source_key}/>
     {detail.links && !item.links && <SourceRecordLinks links={detail.links} sourceUrl={detail.source_url}/>}
     {(detail.source_key || detail.source_record_id != null) && <details>
      <summary>Source details</summary>
      <dl>{detail.source_key && <><dt>Dataset</dt><dd>{detail.source_key}</dd></>}
       {detail.source_record_id != null && <><dt>Record ID</dt><dd>{detail.source_record_id}</dd></>}
      </dl>
     </details>}
     {detail.segments && detail.segments.length > 0 ? <details>
      <summary>Street segments and sources ({detail.segment_count})</summary>
      <ul>{detail.segments.map(segment => <li key={segment.id}>
       <ExternalLink url={segment.links?.source_record || segment.source_url}>Segment {segment.source_record_id} — exact source record</ExternalLink>
       <SourceDetails details={segment.details}/>
      </li>)}</ul>
     </details> : !detail.links && !item.links && detail.source_url !== detail.official_url && <ExternalLink url={detail.source_url}>Source record</ExternalLink>}
     <button onClick={() => setDetail(undefined)}>Close details</button>
     {detail.record_type === 'service' && (!item.record_type || item.record_type === 'service') && <DemoIntake key={detail.id} service={detail}/>}
    </section>}
   </article>)}
   {results && (offset > 0 || (results.total === undefined ? results.items.length >= 20 : offset + results.items.length < results.total && results.items.length > 0)) && <nav aria-label="Results pages">
    <button disabled={offset === 0} onClick={() => void search(category, type, Math.max(0, offset - 20))}>Previous</button>
    <button disabled={results.total === undefined ? results.items.length < 20 : offset + results.items.length >= results.total || results.items.length === 0} onClick={() => void search(category, type, offset + 20)}>Next</button>
   </nav>}
   <DemoIntake/>
  </div>
 </main>;
}

function resultSummary(results: Results, offset: number) {
 const count = results.items.length;
 const start = (results.offset ?? offset) + 1;
 if (!count) return offset ? 'No more results on this page.' : '';
 if (results.total === undefined) return `${count} result${count === 1 ? '' : 's'} shown`;
 if (results.total === 1) return '1 result';
 return `Showing ${start}–${start + count - 1} of ${results.total} results`;
}
