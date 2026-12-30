
import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyDYAKYDr-7N8pRjKfDNVuj6_9tZ16_JWA8",
  authDomain: "skillswap-d94a3.firebaseapp.com",
  projectId: "skillswap-d94a3",
  storageBucket: "skillswap-d94a3.firebasestorage.app",
  messagingSenderId: "223106470955",
  appId: "1:223106470955:web:548f23ac9f1ae72ca9066e"
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
