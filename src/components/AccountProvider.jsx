import React,{createContext,useContext,useEffect,useRef,useState} from 'react';
import {AccountSync} from '../account-sync.js';
import {guestStudy,setStudyOwner,readStored,saveStored} from '../study.js';
const AccountContext=createContext(null);
export const useAccount=()=>useContext(AccountContext);
let sdkPromise;
export const accountSdk=()=>sdkPromise||(sdkPromise=import('../firebase-client.js'));
export default function AccountProvider({children}){
 const [user,setUser]=useState(null),[scope,setScope]=useState('guest'),[ready,setReady]=useState(false),[authError,setAuthError]=useState(''),[sync,setSync]=useState({status:'guest'}),[revision,setRevision]=useState(0),[guestAvailable,setGuestAvailable]=useState(false);
 const engine=useRef(null),uid=useRef(null),mounted=useRef(true),pendingGuestImport=useRef(false);
 useEffect(()=>{
  let unsubscribe,cancelled=false;mounted.current=true;
  accountSdk().then(sdk=>sdk.observeAccount(next=>{
   if(cancelled)return;
   if(uid.current!==(next?.uid||null)){
    window.dispatchEvent(new Event('study:before-account-change'));engine.current?.dispose();engine.current=null;
    uid.current=next?.uid||null;setStudyOwner(uid.current);setScope(uid.current||'guest');
    if(next){
     const guest=guestStudy();setGuestAvailable(!readStored(`nahjul-guest-imported:${next.uid}`,false)&&Boolean(guest.bookmarks?.length||guest['nahjul-annotations-v1']?.length||guest.lastRead||guest['nahjul-last-recitation']));
     engine.current=new AccountSync(next.uid,force=>next.getIdToken(force),value=>{if(mounted.current&&uid.current===next.uid)setSync(value)});
     if(pendingGuestImport.current){pendingGuestImport.current=false;engine.current.importGuest(guest);saveStored(`nahjul-guest-imported:${next.uid}`,true);setGuestAvailable(false)}
    }else{setSync({status:'guest'});setGuestAvailable(false)}
   }
   setUser(next);setReady(true);
  })).then(stop=>{if(cancelled)stop();else unsubscribe=stop}).catch(()=>{if(!cancelled){setAuthError('Sign-in is unavailable right now. You can keep reading and saving on this device.');setReady(true)}});
  const restored=()=>setRevision(v=>v+1);window.addEventListener('study:restored',restored);
  return()=>{cancelled=true;mounted.current=false;unsubscribe?.();engine.current?.dispose();window.removeEventListener('study:restored',restored)};
 },[]);
 useEffect(()=>{
  if(!user)return;
  let stopped=false,last=Date.now(),timer;
  const send=async seconds=>{if(stopped||document.visibilityState==='hidden'||!navigator.onLine)return;try{const token=await user.getIdToken();await fetch('/api/activity',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({activeSeconds:seconds,path:window.location.hash||'/'})})}catch{}};
  const heartbeat=()=>{const now=Date.now(),seconds=Math.min(300,Math.max(0,Math.round((now-last)/1000)));last=now;if(seconds)send(seconds)};
  timer=setInterval(heartbeat,60000);const onVisible=()=>{last=Date.now();if(document.visibilityState==='visible')send(0)};document.addEventListener('visibilitychange',onVisible);send(0);
  return()=>{stopped=true;clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);heartbeat()};
 },[user]);
 const signOut=async()=>{window.dispatchEvent(new Event('study:before-account-change'));await engine.current?.flush();const sdk=await accountSdk();await sdk.leaveAccount()};
 const importGuest=async()=>{await engine.current?.importGuest(guestStudy());saveStored(`nahjul-guest-imported:${uid.current}`,true);setGuestAvailable(false)};
 const value={user,scope,ready,authError,sync,revision,guestAvailable,signOut,importGuest,prepareStudyImport:()=>{pendingGuestImport.current=true},cancelStudyImport:()=>{pendingGuestImport.current=false},retry:()=>engine.current?.retry(),displayName:readStored('nahjul-profile-name',user?.displayName||'Reader')};
 return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
