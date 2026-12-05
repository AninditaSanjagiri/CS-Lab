import { useEffect, useRef } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function AccountRequiredModal({onAuthenticate}) {
  const {accountPromptOpen,closeAccountPrompt}=useAuth()
  const dialogRef=useRef(null)
  const closeRef=useRef(null)
  useEffect(()=>{
    if(!accountPromptOpen) return
    const returnFocus=document.activeElement
    closeRef.current?.focus()
    const onKeyDown=event=>{
      if(event.key==='Escape'){event.preventDefault();closeAccountPrompt();return}
      if(event.key!=='Tab'||!dialogRef.current)return
      const items=[...dialogRef.current.querySelectorAll('button:not([disabled])')]
      const first=items[0],last=items[items.length-1]
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
    }
    document.addEventListener('keydown',onKeyDown)
    return ()=>{document.removeEventListener('keydown',onKeyDown);returnFocus?.focus?.()}
  },[accountPromptOpen,closeAccountPrompt])
  if(!accountPromptOpen) return null
  return <div className="account-modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)closeAccountPrompt()}}>
    <section className="account-required-modal" role="dialog" aria-modal="true" aria-labelledby="account-modal-title" aria-describedby="account-modal-description" ref={dialogRef}>
      <button ref={closeRef} className="account-modal-close" onClick={closeAccountPrompt} aria-label="Close account prompt"><X size={20}/></button>
      <span className="account-modal-mark" aria-hidden="true">✳</span>
      <p className="account-modal-kicker">A PERSONAL LAB, MADE YOURS</p>
      <h2 id="account-modal-title">YOUR JOURNEY<br/><em>STARTS HERE.</em></h2>
      <p id="account-modal-description">Create a free account to track your mastery, save project submissions and carry your progress across devices.</p>
      <p className="account-modal-browse-note">You can keep browsing lessons, resources and project ideas without an account.</p>
      <div className="account-modal-actions">
        <button className="account-modal-primary" onClick={()=>onAuthenticate('signup')}>CREATE FREE ACCOUNT <ArrowRight size={16}/></button>
        <button className="account-modal-secondary" onClick={()=>onAuthenticate('login')}>SIGN IN</button>
        <button className="account-modal-later" onClick={closeAccountPrompt}>MAYBE LATER</button>
      </div>
    </section>
  </div>
}
