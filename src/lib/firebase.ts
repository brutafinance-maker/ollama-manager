import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: "AIzaSyC3bFUXzAK4X7enqUbQHihdvpVBZgb3Z8Q",
  authDomain: "ollamaapis.firebaseapp.com",
  projectId: "ollamaapis",
  storageBucket: "ollamaapis.firebasestorage.app",
  messagingSenderId: "92499798851",
  appId: "1:92499798851:web:35ae4d988b5ef6ef76ddf6",
  measurementId: "G-SWJPB19WXY"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
