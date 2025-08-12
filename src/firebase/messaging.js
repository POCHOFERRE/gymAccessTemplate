import { getMessagingIfSupported } from './config'
import { getToken, onMessage } from 'firebase/messaging'
import { db } from './config'
import { doc, setDoc } from 'firebase/firestore'

export async function enablePush(user){
  const messaging = await getMessagingIfSupported()
  if(!messaging) return null
  const vapidKey = import.meta.env.VITE_VAPID_KEY
  const token = await getToken(messaging,{ vapidKey })
  if(token){
    await setDoc(doc(db,'users', user.uid), { fcmTokens: { [token]: true } }, { merge:true })
  }
  return token
}

export async function listenMessages(callback){
  const messaging = await getMessagingIfSupported()
  if(!messaging) return () => {}
  return onMessage(messaging, payload => callback?.(payload))
}
