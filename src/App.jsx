import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BrowserRouter, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ProgressProvider } from './context/ProgressContext'
import Header from './components/Header'
import AuthScreen from './components/AuthScreen'
import Home from './pages/Home'
import DomainPage from './pages/Domain'
import ProjectUniverse from './pages/ProjectUniverse'
import NotFound from './pages/NotFound'
import Profile from './pages/Profile'
import InformationPage, { informationRoutes, informationSeo } from './pages/Information'
import SiteFooter from './components/SiteFooter'
import AccountRequiredModal from './components/AccountRequiredModal'
import { domains } from './data/curriculum'
import { roadmaps } from './data/roadmaps'
import { disableAnalyticsCollection, firebaseAnalyticsConfigured, recordPageView } from './lib/firebase'

const CONSENT_KEY='cs-lab-analytics-consent-v2'
const analyticsConfigured=import.meta.env.VITE_ENABLE_ANALYTICS==='true'||firebaseAnalyticsConfigured
let consentCycle=0
const loggedPageViews=new Set()

function Analytics(){
  const location=useLocation()
  const [consent,setConsent]=useState(()=>{try{return localStorage.getItem(CONSENT_KEY)||'unset'}catch{return 'unset'}})
  const [manage,setManage]=useState(false)
  const [analyticsChoice,setAnalyticsChoice]=useState(consent==='accepted')
  const consentRef=useRef(consent)
  consentRef.current=consent
  useEffect(()=>{const open=()=>{setAnalyticsChoice(consent==='accepted');setManage(true)};window.addEventListener('cs-lab-open-analytics-preferences',open);return()=>window.removeEventListener('cs-lab-open-analytics-preferences',open)},[consent])
  useEffect(()=>{
    if(!analyticsConfigured||consent!=='accepted') { if(consent!=='accepted') void disableAnalyticsCollection(); return }
    if(import.meta.env.VITE_ENABLE_ANALYTICS==='true'&&!document.querySelector('script[data-cs-lab-analytics="true"]')){
      window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}
      const script=document.createElement('script');script.defer=true;script.src='/_vercel/insights/script.js';script.dataset.csLabAnalytics='true';document.head.appendChild(script)
    }
    const pageId=`${consentCycle}:${location.key}:${location.pathname}${location.search}${location.hash}`
    if(!loggedPageViews.has(pageId)){loggedPageViews.add(pageId);void recordPageView(`${location.pathname}${location.search}${location.hash}`,()=>consentRef.current==='accepted')}
  },[consent,location.key,location.pathname,location.search,location.hash])
  useEffect(()=>{
    if(consent==='accepted') return
    document.querySelector('script[data-cs-lab-analytics="true"]')?.remove()
    try{delete window.va;delete window.vaq}catch{}
  },[consent])
  if(!analyticsConfigured||(consent!=='unset'&&!manage)) return null
  const choose=value=>{try{localStorage.setItem(CONSENT_KEY,value)}catch{};if(value==='accepted'&&consent!=='accepted')consentCycle++;consentRef.current=value;setConsent(value);setAnalyticsChoice(value==='accepted');setManage(false)}
  return <aside className="analytics-consent" role="dialog" aria-modal="true" aria-labelledby="analytics-title" aria-describedby="analytics-description"><div className="analytics-consent-copy"><strong id="analytics-title">{manage?'ANALYTICS PREFERENCES':'YOUR CHOICE, YOUR DATA.'}</strong><p id="analytics-description">Essential functionality is always active for authentication and site operation. Optional analytics help us understand how visitors use CS Lab and remain disabled until you agree. We do not use advertising or marketing tracking.</p>{manage&&<div className="analytics-category"><strong>ESSENTIAL — ALWAYS ON</strong><span>Authentication, security and core site features.</span><strong>OPTIONAL ANALYTICS — {analyticsChoice?'ON':'OFF'}</strong><span>Firebase Analytics and, when configured, Vercel Web Analytics.</span><label><input type="checkbox" checked={analyticsChoice} onChange={event=>setAnalyticsChoice(event.target.checked)}/> Allow optional analytics</label></div>}</div>{!manage&&<button onClick={()=>choose('rejected')}>REJECT OPTIONAL ANALYTICS</button>}{!manage&&<button onClick={()=>setManage(true)}>MANAGE PREFERENCES</button>}<button className="consent-primary" onClick={()=>choose(manage?(analyticsChoice?'accepted':'rejected'):'accepted')}>{manage?'SAVE PREFERENCES':'ACCEPT ANALYTICS'}</button>{manage&&<button onClick={()=>setManage(false)}>CLOSE</button>}</aside>
}
function Seo({title,description,noindex=false}) {
  useEffect(()=>{
    document.title = title
    let meta = document.querySelector('meta[name="description"]')
    if (!meta) { meta=document.createElement('meta'); meta.name='description'; document.head.appendChild(meta) }
    meta.content=description
    const configuredSite=import.meta.env.VITE_SITE_URL?.replace(/\/$/,'')
    let canonical=document.querySelector('link[rel="canonical"]')
    if(configuredSite){if(!canonical){canonical=document.createElement('link');canonical.rel='canonical';document.head.appendChild(canonical)}canonical.href=configuredSite+window.location.pathname}
    else canonical?.remove()
    let og=document.querySelector('meta[property="og:title"]')
    if (!og) { og=document.createElement('meta'); og.setAttribute('property','og:title'); document.head.appendChild(og) }
    og.content=title
    let ogd=document.querySelector('meta[property="og:description"]')
    if (!ogd) { ogd=document.createElement('meta'); ogd.setAttribute('property','og:description'); document.head.appendChild(ogd) }
    ogd.content=description
    let robots=document.querySelector('meta[name="robots"]')
    if(noindex){if(!robots){robots=document.createElement('meta');robots.name='robots';document.head.appendChild(robots)}robots.content='noindex,nofollow'}
    else robots?.remove()
  },[title,description,noindex])
  return null
}
function ScrollManager(){
  const location=useLocation()
  useEffect(()=>{
    const previous=window.history.scrollRestoration
    window.history.scrollRestoration='manual'
    return ()=>{window.history.scrollRestoration=previous}
  },[])
  useLayoutEffect(()=>{
    if(location.pathname==='/'&&Number.isFinite(location.state?.restoreHomeScrollY)){
      window.scrollTo({left:0,top:location.state.restoreHomeScrollY,behavior:'instant'})
      return
    }
    if(location.hash){
      document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'})
      return
    }
    window.scrollTo({left:0,top:0,behavior:'instant'})
  },[location.key,location.pathname,location.hash,location.state])
  return null
}
function DisciplineRoute(){
  const {domainId}=useParams(), navigate=useNavigate(), location=useLocation(), domain=domains.find(d=>d.id===domainId)
  if(!domain) return <NotFound/>
  return <><Seo title={`${domain.title} | CS Lab`} description={domain.description}/><DomainPage key={domain.id} domainId={domain.id} onBack={()=>navigate('/',{state:{restoreHomeScrollY:location.state?.fromHomeScrollY}})}/></>
}
function RoadmapRoute({track}){const navigate=useNavigate();return <><Seo title={`${track.title} | CS Lab`} description={track.description}/><DomainPage key={track.id} domainId={track.id} domain={track} onBack={()=>navigate('/')}/></>}
function Shell(){
  const {loading,closeAccountPrompt,logout}=useAuth(), navigate=useNavigate(), location=useLocation()
  const [minimumElapsed,setMinimumElapsed]=useState(false)
  useEffect(()=>{const timer=window.setTimeout(()=>setMinimumElapsed(true),700);return()=>window.clearTimeout(timer)},[])
  const titles={'/':'YOUR ENGINEERING JOURNEY','/ai-roadmap':'AI ENGINEERING ROADMAP','/data-engineering-roadmap':'DATA ENGINEERING ROADMAP','/projects':'THE PROJECT UNIVERSE','/profile':'MY PROFILE'}
  if(loading||!minimumElapsed) return <div className="loading-screen" role="status" aria-live="polite"><div className="loading-orbit" aria-hidden="true"><span>✳</span></div><span className="loading-mark">CS<span>✳</span>LAB</span><div className="loading-progress" aria-hidden="true"><i/></div><p>GETTING YOUR LAB READY…</p></div>
  if(location.pathname==='/auth') return <><Analytics/><AuthScreen/></>
  const publicPaths=[...informationRoutes.map(path=>`/${path}`)]
  const currentRoute=`${location.pathname}${location.search}${location.hash}`
  const onAuthenticate=mode=>{closeAccountPrompt();navigate('/auth',{state:{from:currentRoute,mode}})}
  return <div className="app-shell"><Analytics/><Header onHome={()=>{navigate('/');window.scrollTo({top:0,behavior:'smooth'})}} onNavigate={path=>{navigate(path);window.scrollTo({top:0,behavior:'instant'})}} onAuthenticate={onAuthenticate} activeTitle={titles[location.pathname]|| (publicPaths.includes(location.pathname)?'CS LAB · INFORMATION':'YOUR ENGINEERING JOURNEY')}/><main><Routes>
    <Route path="/" element={<><Seo title="CS✳LAB | Your Personal Engineering Lab" description="Learn computer science, AI and data engineering by building practical projects. Track concepts, master disciplines and publish your work."/><Home onOpenDomain={id=>navigate(`/discipline/${id}`,{state:{fromHomeScrollY:window.scrollY}})} onNavigate={path=>navigate(path)}/></>}/>
    <Route path="/discipline/:domainId" element={<DisciplineRoute/>}/>
    <Route path="/ai-roadmap" element={<RoadmapRoute track={roadmaps[0]}/>}/>
    <Route path="/data-engineering-roadmap" element={<RoadmapRoute track={roadmaps[1]}/>}/>
    <Route path="/projects" element={<><Seo title="Project Universe | CS Lab" description="Build playful and ambitious projects inspired by games, fantasy worlds, music, film and cricket. Map every build to real engineering concepts."/><ProjectUniverse/></>}/>
    <Route path="/profile" element={<><Seo title="My Profile | CS Lab" description="View your private CS Lab learning progress, project submissions and account information." noindex/><Profile onAuthenticate={mode=>onAuthenticate(mode)} onSignOut={logout}/></>}/>
    {informationRoutes.map(page=>{const [title,description]=informationSeo[page];return <Route key={page} path={`/${page}`} element={<><Seo title={title} description={description}/><InformationPage page={page}/></>}/>})}
    <Route path="*" element={<NotFound/>}/>
  </Routes></main><SiteFooter/><AccountRequiredModal onAuthenticate={onAuthenticate}/></div>
}
export default function App(){return <BrowserRouter><ScrollManager/><AuthProvider><ProgressProvider><Shell/></ProgressProvider></AuthProvider></BrowserRouter>}
