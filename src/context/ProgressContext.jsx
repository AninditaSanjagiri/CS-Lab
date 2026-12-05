import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db, firebaseConfigured } from '../lib/firebase'
import { useAuth } from './AuthContext'
import { domains } from '../data/curriculum'
import { roadmaps } from '../data/roadmaps'

const ProgressContext = createContext(null)
const LOCAL_KEY = 'cs-lab-progress-v2'
const progressIds = [...domains, ...roadmaps].map(item => item.id).concat('project-universe')
const blank = () => Object.fromEntries(progressIds.map(id => [id,{concepts:{},projects:{}}]))
const emptyProgress=blank()
const userLocalKey = uid => `${LOCAL_KEY}:${uid}`
function loadLocal(uid) {
  try {
    const parsed = JSON.parse(localStorage.getItem(userLocalKey(uid)) || '{}')
    return {...blank(), ...parsed}
  } catch { return blank() }
}

export function ProgressProvider({children}) {
  const {user,requestAccount} = useAuth()
  const [ownedProgress,setOwnedProgress] = useState({uid:null,data:blank()})
  const [syncState,setSyncState] = useState('local')
  const isAuthenticated=Boolean(user)
  const progress=isAuthenticated&&ownedProgress.uid===user.uid?ownedProgress.data:emptyProgress

  useEffect(() => {
    if (!user) {
      setSyncState('local')
      return
    }
    let active=true
    const uid=user.uid
    const cached=loadLocal(uid)
    setOwnedProgress({uid,data:cached})
    setSyncState(firebaseConfigured?'syncing':'local')
    if (!firebaseConfigured) return () => { active=false }
    const ref = collection(db,'users',uid,'domains')
    const unsub = onSnapshot(ref, snapshot => {
      if(!active) return
      const next = {...blank(), ...loadLocal(uid)}
      snapshot.forEach(item => { next[item.id] = {...next[item.id], ...item.data()} })
      setOwnedProgress({uid,data:next})
      try { localStorage.setItem(userLocalKey(uid), JSON.stringify(next)) } catch {}
      setSyncState('saved')
    }, () => { if(active) setSyncState('offline') })
    return () => { active=false; unsub() }
  },[user])

  useEffect(() => {
    if (!user || ownedProgress.uid!==user.uid) return
    try { localStorage.setItem(userLocalKey(user.uid),JSON.stringify(ownedProgress.data)) } catch {}
  },[user,ownedProgress])

  const requireAuthentication=()=>{
    if(isAuthenticated) return true
    requestAccount()
    return false
  }
  const persistDomain = async (domainId, nextDomain) => {
    if (!requireAuthentication()) return false
    const uid=user.uid
    if (firebaseConfigured) {
      setSyncState('saving')
      try { await setDoc(doc(db,'users',uid,'domains',domainId),nextDomain,{merge:true}); setSyncState('saved') }
      catch (error) { setSyncState('offline'); throw error }
    } else setSyncState('local')
    return true
  }
  const setConceptStatus = async (domainId, conceptId, status) => {
    if (!requireAuthentication()) return false
    const current=ownedProgress.uid===user.uid?ownedProgress.data:emptyProgress
    const next = {...(current[domainId]||{concepts:{},projects:{}}), concepts:{...(current[domainId]?.concepts||{})}}
    if (status === 'not-started') delete next.concepts[conceptId]
    else next.concepts[conceptId] = status
    setOwnedProgress({uid:user.uid,data:{...current,[domainId]:next}})
    await persistDomain(domainId,next)
    return true
  }
  const setProjectUrl = async (domainId, projectId, url) => {
    if (!requireAuthentication()) return false
    const current=ownedProgress.uid===user.uid?ownedProgress.data:emptyProgress
    const next = {...(current[domainId]||{concepts:{},projects:{}}), projects:{...(current[domainId]?.projects||{}),[projectId]:url}}
    setOwnedProgress({uid:user.uid,data:{...current,[domainId]:next}})
    await persistDomain(domainId,next)
    return true
  }
  const importProgress = data => {
    if (!requireAuthentication()) return false
    setOwnedProgress({uid:user.uid,data:{...blank(),...data}})
    return true
  }
  const exportProgress = () => JSON.stringify({exportedAt:new Date().toISOString(),progress},null,2)
  const value = useMemo(() => ({progress,setConceptStatus,setProjectUrl,exportProgress,importProgress,syncState,isAuthenticated,isGuest:firebaseConfigured&&!isAuthenticated,userId:user?.uid||null,requestAccount}),[progress,syncState,isAuthenticated,requestAccount,user,ownedProgress])
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}
export const useProgress = () => useContext(ProgressContext)
