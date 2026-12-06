import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const DEFAULT_USER = '8f2a9c10-4b11-4e2a-91c4-001122334455';
const art = ['lavender', 'peach', 'mint', 'blue'];
const icons = ['✳', '♫', '⌘', '↗'];
const shortId = value => value?.length > 20 ? `${value.slice(0, 8)}…${value.slice(-5)}` : value || '—';

export default function App() {
  const [role, setRole] = useState('student'), [tab, setTab] = useState('discover');
  const [userId, setUserId] = useState(() => localStorage.getItem('campuspulse-user') || DEFAULT_USER);
  const [userDraft, setUserDraft] = useState(userId);
  const [events, setEvents] = useState([]), [myRegs, setMyRegs] = useState([]), [attendees, setAttendees] = useState({});
  const [selectedId, setSelectedId] = useState(null), [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [query, setQuery] = useState(''), [filter, setFilter] = useState('All events');

  const loadAll = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [rows, registrations] = await Promise.all([api.events(), api.myRegistrations(userId)]);
      setEvents(Array.isArray(rows) ? rows : []); setMyRegs(Array.isArray(registrations) ? registrations : []);
      const counts = await Promise.all((Array.isArray(rows) ? rows : []).map(async event => {
        try { return [event.id, await api.eventRegistrations(event.id)]; } catch { return [event.id, []]; }
      }));
      setAttendees(Object.fromEntries(counts));
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [userId]);
  useEffect(() => { loadAll(); }, [loadAll]);
  useEffect(() => {
    if (!selectedId) { setSelectedEvent(null); return; }
    let cancelled = false;
    api.event(selectedId).then(e => { if (!cancelled) setSelectedEvent(e); }).catch(e => { if (!cancelled) setError(e.message); });
    return () => { cancelled = true; };
  }, [selectedId]);

  const registered = useMemo(() => new Set(myRegs.map(row => row.event_id || row.id)), [myRegs]);
  const visible = useMemo(() => events.filter(e => {
    const text = `${e.title || ''} ${e.status || ''} ${e.organizer_id || ''}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (filter === 'All events' || (filter === 'Open now' ? e.status?.toLowerCase() === 'open' : registered.has(e.id)));
  }), [events, query, filter, registered]);
  const myEvents = events.filter(e => registered.has(e.id));
  const totalSeats = events.reduce((n, e) => n + Math.max(0, Number(e.capacity || 0) - (attendees[e.id]?.length || 0)), 0);
  const attendeeRows = selectedEvent ? attendees[selectedEvent.id] || [] : [];

  const applyUser = e => { e.preventDefault(); const id = userDraft.trim(); if (!id) return; localStorage.setItem('campuspulse-user', id); setUserId(id); setNotice('Showing registrations for this user ID.'); };
  const register = async event => {
    setBusy(true); setError(''); setNotice('');
    try { await api.register(userId, event.id); setNotice(`You’re registered for ${event.title}.`); await loadAll(); setSelectedId(null); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const totalRegs = Object.values(attendees).reduce((n, list) => n + list.length, 0);
  return <div className="app">
    <header className="topbar">
      <a className="brand" href="#top"><span className="brand-icon">ϟ</span><span><b>CampusPulse</b><small>{role === 'student' ? 'Student portal' : role === 'organizer' ? 'Organizer studio' : 'Admin analytics'}</small></span></a>
      <nav className="nav"><button className={tab === 'discover' ? 'active' : ''} onClick={() => setTab('discover')}>{role === 'student' ? 'Discover events' : role === 'organizer' ? 'Hosted events' : 'Overview'}</button>{role !== 'admin' && <button className={tab === 'registrations' ? 'active' : ''} onClick={() => setTab('registrations')}>My registrations <i>{myRegs.length}</i></button>}</nav>
      <div className="tools"><label className="role-select"><span>◉</span><small>View</small><select value={role} onChange={e => { setRole(e.target.value); setTab('discover'); }}><option value="student">Student</option><option value="organizer">Organizer</option><option value="admin">Admin</option></select></label><form className="user-form" onSubmit={applyUser}><span>●</span><label htmlFor="user-id">User ID</label><input id="user-id" value={userDraft} onChange={e => setUserDraft(e.target.value)} aria-label="Current user ID"/><button title="Apply user ID" aria-label="Apply user ID">↵</button></form></div>
    </header>

    <main id="top" className="wrap">
      {error && <div className="alert error"><b>!</b><span><strong>We hit a snag</strong><small>{error}</small></span><button onClick={() => setError('')}>×</button></div>}
      {notice && <div className="alert success"><b>✓</b><span>{notice}</span><button onClick={() => setNotice('')}>×</button></div>}
      <section className="hero"><div className="hero-copy"><span className="kicker">✦ &nbsp;CAMPUS LIFE, IN ONE PLACE</span><h1>{role === 'admin' ? <>A pulse check on<br/><em>campus life.</em></> : role === 'organizer' ? <>Bring your next<br/><em>big idea to life.</em></> : <>Find your next<br/><em>campus moment.</em></>}</h1><p>Discover what’s happening around campus and save a place for the moments that matter.</p><div className="hero-foot"><b>✧ Curated for your campus</b><span>·</span>{loading ? 'Syncing live events…' : `${events.length} live ${events.length === 1 ? 'event' : 'events'}`}</div></div><div className="hero-art"><div className="sun"/><div className="orbit one"/><div className="orbit two"/><span className="spark a">✳</span><span className="spark b">✦</span><span className="art-label">YOUR NEXT STORY STARTS HERE</span><div className="note"><b>↗</b><span><strong>Make room for</strong><small>something memorable</small></span></div></div></section>

      <section className="stats"><Stat icon="✳" label="Live events" value={loading ? '—' : events.length} tone="purple"/><Stat icon="⌑" label="Seats available" value={loading ? '—' : totalSeats} tone="green"/><Stat icon="♡" label={role === 'admin' ? 'Total RSVPs' : 'My RSVPs'} value={loading ? '—' : role === 'admin' ? totalRegs : myRegs.length} tone="peach"/><div className="live"><i/>Updates from the<br/><b>CampusPulse community</b></div></section>

      {role === 'admin' && <section className="reports"><div><span className="section-kicker">CAMPUS SNAPSHOT</span><h2>Across every event</h2></div><Report value={totalRegs} label="registrations in the community"/><Report value={events.filter(e => e.status?.toLowerCase() === 'open').length} label="events currently open"/><Report value={`${events.length ? Math.round(totalRegs / (events.reduce((n,e) => n + Number(e.capacity || 0), 0) || 1) * 100) : 0}%`} label="overall seat utilization"/></section>}

      <section className="section-head"><div><span className="section-kicker">{tab === 'discover' ? 'THE CAMPUS CALENDAR' : 'YOUR CAMPUS PLANS'}</span><h2>{tab === 'discover' ? role === 'admin' ? 'Event overview' : 'What’s happening' : 'My registrations'}</h2><p>{tab === 'discover' ? 'A little something for every kind of curious.' : 'Your saved spots, all in one place.'}</p></div><span className="decoration">{tab === 'discover' ? '✳' : '♡'}</span></section>
      {tab === 'discover' ? <><section className="controls"><div className="filters">{['All events','Open now',...(role === 'student' ? ['Registered'] : [])].map(f => <button key={f} className={filter === f ? 'chosen' : ''} onClick={() => setFilter(f)}>{f}{f === 'Registered' && <i>{myRegs.length}</i>}</button>)}</div><label className="search"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search events or organizers"/><kbd>⌘ K</kbd></label></section>{loading ? <Loading text="Finding your next campus moment…"/> : visible.length ? <div className="grid">{visible.map((e,i) => <EventCard key={e.id} event={e} index={i} count={attendees[e.id]?.length || 0} registered={registered.has(e.id)} onOpen={() => setSelectedId(e.id)}/>)}</div> : <Empty title={events.length ? 'No events match that search' : 'Your campus calendar is quiet'} text={events.length ? 'Try a different title or filter.' : 'Events from your campus will show up here as soon as they’re available.'} action={events.length ? 'Clear filters' : 'Refresh events'} onAction={() => events.length ? (setQuery(''),setFilter('All events')) : loadAll()}/>}</> : loading ? <Loading text="Looking up your registrations…"/> : myEvents.length ? <div className="grid">{myEvents.map((e,i) => <EventCard key={e.id} event={e} index={i} count={attendees[e.id]?.length || 0} registered onOpen={() => setSelectedId(e.id)}/>)}</div> : <Empty title="Nothing on your calendar yet" text="The best campus stories start with showing up. Find an event that feels like you." action="Explore events" onAction={() => setTab('discover')}/>}
      <footer><b>ϟ CampusPulse</b><span>Made for the moments between classes.</span><button onClick={loadAll}>↻ Refresh data</button></footer>
    </main>

    {selectedId && <div className="backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setSelectedId(null); }}><section className="modal" role="dialog" aria-modal="true" aria-label="Event details"><button className="close" onClick={() => setSelectedId(null)}>×</button>{selectedEvent ? <><div className={`modal-art ${art[(events.findIndex(e => e.id === selectedEvent.id) + 4) % 4]}`}><span>{icons[(events.findIndex(e => e.id === selectedEvent.id) + 4) % 4]}</span><b className="pill">{selectedEvent.status || 'Campus event'}</b></div><div className="modal-body"><span className="section-kicker">A CAMPUSPULSE EVENT</span><h2>{selectedEvent.title}</h2><p className="description">Find your people, try something new, and make this one of those campus days you’ll remember.</p><div className="details"><Detail icon="◷" label="Event status" value={selectedEvent.status || 'Not specified'}/><Detail icon="♧" label="Capacity" value={`${attendeeRows.length} of ${selectedEvent.capacity ?? '—'} spots claimed`}/><Detail icon="✧" label="Organizer ID" value={shortId(selectedEvent.organizer_id)}/><Detail icon="⌗" label="Event ID" value={selectedEvent.id}/></div>{role !== 'student' && <div className="attendees"><div><b>Attendees</b><span>{attendeeRows.length} registered</span></div>{attendeeRows.length ? attendeeRows.slice(0,8).map((row,i) => <p key={row.id || row.user_id}><i>{(row.user?.email || row.user_id || '?')[0].toUpperCase()}</i>{row.user?.email || shortId(row.user_id)}<small>{row.user?.role || 'student'}</small></p>) : <p className="empty-attendee">No registrations yet.</p>}</div>}{role === 'student' && <button disabled={busy || registered.has(selectedEvent.id) || selectedEvent.status?.toLowerCase() !== 'open'} className="cta full" onClick={() => register(selectedEvent)}>{busy ? 'Saving your spot…' : registered.has(selectedEvent.id) ? '✓ You’re registered' : selectedEvent.status?.toLowerCase() === 'open' ? 'Reserve my spot →' : 'Registration unavailable'}</button>}</div></> : <Loading text="Loading event details…"/>}</section></div>}
  </div>;
}

function Stat({icon,label,value,tone}) { return <div className="stat"><i className={tone}>{icon}</i><span><small>{label}</small><b>{value}</b></span><em>↗</em></div>; }
function Report({value,label}) { return <div className="report"><b>{value}</b><span>{label}</span></div>; }
function EventCard({event,index,count,registered,onOpen}) { const capacity=Number(event.capacity||0), pct=capacity?Math.min(100,Math.round(count/capacity*100)):0; return <article className="card"><button className={`cover ${art[index%4]}`} onClick={onOpen}><small>NO. {String(index+1).padStart(2,'0')}</small><strong>{icons[index%4]}</strong><label>CAMPUS<br/>COLLECTIVE</label><b className="pill">{event.status||'Event'}</b></button><div className="card-body"><div className="overline"><span>✧ &nbsp;CAMPUS EVENT</span>{registered&&<b>✓ SAVED</b>}</div><button className="title" onClick={onOpen}>{event.title||'Untitled campus event'}</button><p className="host">Hosted by <code>{shortId(event.organizer_id)}</code></p><div className="seat-label"><span>Seats filling</span><span><b>{Math.max(0,capacity-count)}</b> left · {capacity||'—'} total</span></div><div className="progress"><i style={{width:`${pct}%`}}/></div><div className="card-foot"><span>◉ &nbsp;{count} going</span><button onClick={onOpen}>{registered?'View pass':'View event'} &nbsp;↗</button></div></div></article>; }
function Detail({icon,label,value}) { return <div><i>{icon}</i><span><small>{label}</small><b>{value}</b></span></div>; }
function Loading({text}) { return <div className="loading"><i className="spinner"/>{text}</div>; }
function Empty({title,text,action,onAction}) { return <div className="empty"><b>✳</b><h3>{title}</h3><p>{text}</p><button className="cta" onClick={onAction}>{action} →</button></div>; }
