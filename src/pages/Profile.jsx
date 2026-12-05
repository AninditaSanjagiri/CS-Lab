import { useMemo } from 'react'
import { ArrowUpRight, Download, LogOut, ShieldCheck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useProgress } from '../context/ProgressContext'
import { domains } from '../data/curriculum'
import { roadmaps, universeProjects } from '../data/roadmaps'
import { isValidUrl } from './Home'

const trackPath = track => track.kind === 'roadmap' ? (track.id === 'ai-roadmap' ? '/ai-roadmap' : '/data-engineering-roadmap') : `/discipline/${track.id}`
const dateLabel = value => {
  if (!value) return 'Not available'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not available' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}
const getStats = (track, progress) => {
  const data = progress[track.id] || { concepts: {}, projects: {} }
  const concepts = track.modules.flatMap(module => module.concepts)
  const mastered = concepts.filter(concept => data.concepts?.[concept.id] === 'mastered').length
  const inProgress = concepts.filter(concept => data.concepts?.[concept.id] === 'in-progress').length
  const needsPractice = concepts.filter(concept => data.concepts?.[concept.id] === 'needs-practice').length
  const submitted = track.projects.filter(project => isValidUrl(data.projects?.[project.id])).length
  const total = concepts.length + track.projects.length
  return { track, concepts: concepts.length, mastered, inProgress, needsPractice, projects: track.projects.length, submitted, percent: total ? Math.floor((mastered + submitted) / total * 100) : 0 }
}

function ProfileGate({ onAuthenticate }) {
  return <section className="profile-gate"><span className="section-label">YOUR ACCOUNT · PRIVATE DASHBOARD</span><h1>YOUR JOURNEY,<br/><em>IN ONE PLACE.</em></h1><p>Sign in or create a free account to view your profile and saved learning progress. You can keep browsing CS Lab as a guest.</p><div className="profile-gate-actions"><button className="button button-dark" onClick={() => onAuthenticate?.('signup')}>CREATE FREE ACCOUNT <ArrowUpRight size={16}/></button><button className="profile-gate-signin" onClick={() => onAuthenticate?.('login')}>SIGN IN</button></div><Link to="/">CONTINUE BROWSING</Link></section>
}

export default function Profile({ onAuthenticate, onSignOut }) {
  const { user, loading } = useAuth()
  const { progress, exportProgress, syncState } = useProgress()
  const navigate = useNavigate()
  const stats = useMemo(() => [...domains, ...roadmaps].map(track => getStats(track, progress)), [progress])
  const disciplines = stats.filter(item => !item.track.kind)
  const roadmapStats = stats.filter(item => item.track.kind === 'roadmap')
  const projectUniverseSubmitted = universeProjects.filter(project => isValidUrl(progress['project-universe']?.projects?.[project.id])).length
  const conceptTotal = stats.reduce((sum, item) => sum + item.concepts, 0)
  const masteredTotal = stats.reduce((sum, item) => sum + item.mastered, 0)
  const inProgressTotal = stats.reduce((sum, item) => sum + item.inProgress, 0)
  const needsPracticeTotal = stats.reduce((sum, item) => sum + item.needsPractice, 0)
  const projectTotal = stats.reduce((sum, item) => sum + item.projects, 0) + universeProjects.length
  const submittedTotal = stats.reduce((sum, item) => sum + item.submitted, 0) + projectUniverseSubmitted
  const overall = Math.floor((masteredTotal + submittedTotal) / (conceptTotal + projectTotal) * 100)
  const coreStats = summarize(disciplines)
  const displayName = user?.displayName?.trim() || user?.email?.split('@')[0] || 'CS Lab learner'
  const initials = displayName.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'CS'
  const providers = [...new Set((user?.providerData || []).map(item => item.providerId === 'google.com' ? 'Google' : item.providerId === 'password' ? 'Email and password' : item.providerId).filter(Boolean))]
  const submissions = useMemo(() => {
    const items = []
    for (const item of stats) {
      const saved = progress[item.track.id]?.projects || {}
      for (const project of item.track.projects) if (isValidUrl(saved[project.id])) items.push({ ...project, url: saved[project.id], track: item.track.title, path: trackPath(item.track) })
    }
    for (const project of universeProjects) {
      const url = progress['project-universe']?.projects?.[project.id]
      if (isValidUrl(url)) items.push({ ...project, url, track: 'Project Universe', path: '/projects' })
    }
    return items
  }, [stats, progress])
  const download = () => {
    const blob = new Blob([exportProgress()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'cs-lab-progress.json'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  if (loading || (user && syncState === 'syncing')) return <div className="profile-loading" role="status">LOADING YOUR PROFILE…</div>
  if (!user) return <ProfileGate onAuthenticate={onAuthenticate} />

  return <div className="profile-page">
    <header className="profile-hero"><div className="profile-hero-top"><span>CS✳LAB · YOUR PRIVATE DASHBOARD</span><span className="profile-sync"><i className={`sync-dot ${syncState === 'offline' ? 'sync-offline' : ''}`}/>{syncState === 'syncing' ? 'SYNCING PROGRESS' : syncState === 'saving' ? 'SAVING PROGRESS' : syncState === 'offline' ? 'OFFLINE · LOCAL COPY' : 'PROGRESS UP TO DATE'}</span></div>
      <div className="profile-identity">{user.photoURL ? <img className="profile-avatar" src={user.photoURL} alt="" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.hidden = false }}/> : null}<span className="profile-avatar profile-avatar-fallback" hidden={Boolean(user.photoURL)} aria-hidden="true">{initials}</span><div><span className="section-label">MY PROFILE</span><h1>{displayName}</h1><p>{user.email || 'Email not provided'}</p></div></div>
      <div className="profile-hero-bottom"><p>Your learning, builds and milestones in one place.</p><button className="profile-logout" onClick={onSignOut}><LogOut size={15}/> SIGN OUT</button></div>
    </header>

    <section className="profile-content"><div className="profile-account-grid"><article className="profile-account-card"><span>ACCOUNT PROVIDER</span><strong>{providers.join(' · ') || 'Firebase account'}</strong></article><article className="profile-account-card"><span>EMAIL STATUS</span><strong>{user.email ? (user.emailVerified ? 'VERIFIED' : 'NOT VERIFIED') : 'NOT AVAILABLE'}</strong></article><article className="profile-account-card"><span>MEMBER SINCE</span><strong>{dateLabel(user.metadata?.creationTime)}</strong></article><article className="profile-account-card"><span>LAST SIGN IN</span><strong>{dateLabel(user.metadata?.lastSignInTime)}</strong></article></div>

      <div className="profile-section-heading"><div><span className="section-label">YOUR PROGRESS</span><h2>A PRACTICE<br/><em>IN MOTION.</em></h2></div><div className="profile-overall"><strong>{overall}%</strong><span>OVERALL<br/>COMPLETE</span><div className="profile-progress-track"><i style={{ width: `${overall}%` }}/></div><small>{masteredTotal}/{conceptTotal} CONCEPTS · {submittedTotal}/{projectTotal} PROJECTS</small></div></div>
      <div className="profile-metric-grid"><Metric value={masteredTotal} label="CONCEPTS MASTERED"/><Metric value={inProgressTotal} label="IN PROGRESS"/><Metric value={needsPracticeTotal} label="NEED PRACTICE"/><Metric value={submittedTotal} label="PROJECT SUBMISSIONS"/></div>

      <section className="profile-group"><div className="profile-group-heading"><span>01 · CORE CURRICULUM</span><h3>CS ENGINEERING</h3><p>Nine disciplines, one connected foundation.</p></div><AggregateCard label="CS ENGINEERING · ALL NINE DISCIPLINES" item={coreStats} onOpen={() => navigate('/#disciplines')}/><div className="profile-track-grid">{disciplines.map(item => <TrackCard key={item.track.id} item={item} onOpen={navigate}/>)}</div></section>
      <section className="profile-group"><div className="profile-group-heading"><span>02 · SPECIALIZE YOUR SKILLS</span><h3>ROADMAPS</h3><p>Follow a focused path from foundations to production systems.</p></div><div className="profile-aggregate-grid">{roadmapStats.map(item => <AggregateCard key={item.track.id} label={item.track.title} item={item} onOpen={() => navigate(trackPath(item.track))}/>)}</div><div className="profile-track-grid profile-roadmap-grid">{roadmapStats.map(item => <TrackCard key={item.track.id} item={item} onOpen={navigate}/>)}</div></section>

      <section className="profile-group profile-submissions"><div className="profile-group-heading"><span>03 · YOUR BUILDS</span><h3>PROJECT SUBMISSIONS</h3><p>{submittedTotal} saved repository {submittedTotal === 1 ? 'link' : 'links'} across your disciplines, roadmaps and Project Universe.</p></div>{submissions.length ? <div className="profile-submission-list">{submissions.map(item => <article className="profile-submission" key={`${item.path}:${item.id}`}><div><span>{item.track}</span><h4>{item.name}</h4>{item.category && <small>{item.category}</small>}<small>REPOSITORY SUBMITTED</small><a className="profile-submission-url" href={item.url} target="_blank" rel="noopener noreferrer">{item.url}</a></div><a href={item.url} target="_blank" rel="noopener noreferrer">OPEN REPOSITORY <ArrowUpRight size={14}/></a><Link className="profile-submission-context" to={item.path}>OPEN LEARNING PATH</Link></article>)}</div> : <div className="profile-empty"><strong>YOUR FIRST BUILD IS WAITING.</strong><p>Submit a repository link from any project page and it will appear here.</p><button className="button button-dark" onClick={() => navigate('/projects')}>EXPLORE PROJECT UNIVERSE <ArrowUpRight size={15}/></button></div>}</section>

      <section className="profile-tools"><div><span className="section-label">ACCOUNT & DATA</span><h3>YOUR WORK,<br/><em>YOUR CALL.</em></h3><p>Keep a copy of your progress, manage your account, or read how CS Lab handles your data.</p></div><div className="profile-tool-actions"><button onClick={download}><Download size={16}/> EXPORT MY PROGRESS</button><button onClick={onSignOut}><LogOut size={16}/> SIGN OUT</button><Link to="/privacy"><ShieldCheck size={16}/> PRIVACY INFORMATION</Link><Link to="/data-deletion">ACCOUNT & DATA DELETION <ArrowUpRight size={15}/></Link></div></section>
      <p className="profile-privacy-note">CS Lab displays progress associated with the account currently signed in. <Link to="/privacy">Read the privacy information</Link>.</p>
    </section>
  </div>
}

function summarize(items) {
  const concepts = items.reduce((sum, item) => sum + item.concepts, 0)
  const mastered = items.reduce((sum, item) => sum + item.mastered, 0)
  const projects = items.reduce((sum, item) => sum + item.projects, 0)
  const submitted = items.reduce((sum, item) => sum + item.submitted, 0)
  const total = concepts + projects
  return { concepts, mastered, projects, submitted, percent: total ? Math.floor((mastered + submitted) / total * 100) : 0 }
}

function Metric({ value, label }) { return <article className="profile-metric"><strong>{value}</strong><span>{label}</span></article> }

function AggregateCard({ label, item, onOpen }) {
  return <button className="profile-aggregate-card" onClick={onOpen}><span>{label}</span><strong>{item.percent}%</strong><div className="profile-track-progress"><i style={{ width: `${item.percent}%` }}/></div><small>{item.mastered}/{item.concepts} CONCEPTS MASTERED · {item.submitted}/{item.projects} PROJECT LINKS SUBMITTED</small><ArrowUpRight size={16}/></button>
}

function TrackCard({ item, onOpen }) {
  const { track } = item
  return <button className="profile-track-card" onClick={() => onOpen(trackPath(track))}><div className="profile-track-top"><span>{track.number} / {track.kind === 'roadmap' ? 'ROADMAP' : 'DISCIPLINE'}</span><strong>{item.percent}%</strong></div><h4>{track.title}</h4><div className="profile-track-progress"><i style={{ width: `${item.percent}%` }}/></div><p>{item.mastered}/{item.concepts} CONCEPTS MASTERED · {item.submitted}/{item.projects} BUILDS</p><small>{item.inProgress} IN PROGRESS · {item.needsPractice} TO REVISIT</small><ArrowUpRight className="profile-track-arrow" size={17}/></button>
}
