import { createContext, useContext, useEffect, useState } from 'react'
import { auth, db } from '@/firebase/config'
import { onAuthStateChanged, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, signInWithPopup } from 'firebase/auth'
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { enablePush } from '@/firebase/messaging'

const AuthCtx = createContext(null)
export const useAuth = () => useContext(AuthCtx)

export function AuthProvider({ children }){
  const [user,setUser] = useState(null)
  const [profile,setProfile] = useState(null)
  const [loading,setLoading] = useState(true)

  useEffect(()=>{
    const unsub = onAuthStateChanged(auth, async u => {
      setUser(u)
      if(!u){ setProfile(null); setLoading(false); return }
      const ref = doc(db,'users',u.uid)
      const snap = await getDoc(ref)
      if(!snap.exists()){
        await setDoc(ref,{ id:u.uid, email:u.email, displayName: u.displayName || u.email?.split('@')[0], role:'member', status:'active', createdAt: serverTimestamp() },{ merge:true })
      }
      onSnapshot(ref, s => setProfile({ id:s.id, ...s.data() }))
      setLoading(false)
      // registrar FCM token (no rompe si no hay soporte)
      try{ await enablePush(u) }catch{}
    })
    return ()=>unsub()
  },[])

  const login = (email,pass)=> signInWithEmailAndPassword(auth,email,pass)
  const register = async (email,pass,name)=>{
    const cred = await createUserWithEmailAndPassword(auth,email,pass)
    if(name) await updateProfile(cred.user,{ displayName:name })
    return cred
  }
  const loginGoogle = ()=> signInWithPopup(auth)
  const logout = ()=> signOut(auth)

  return <AuthCtx.Provider value={{ user, profile, loading, login, register, logout, loginGoogle }}>{children}</AuthCtx.Provider>
}
