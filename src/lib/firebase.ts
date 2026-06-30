import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  addDoc, 
  getDocs, 
  updateDoc, 
  onSnapshot, 
  query, 
  orderBy 
} from "firebase/firestore";
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  User as FirebaseUser
} from "firebase/auth";

const firebaseConfig = {
  projectId: "glassy-hue-482309-f8",
  appId: "1:852424804708:web:014bcfb0fe6aad1c595271",
  apiKey: "AIzaSyAMCYGgvz8QxnUr0GpJEBp8qWeko_6BFHg",
  authDomain: "glassy-hue-482309-f8.firebaseapp.com",
  storageBucket: "glassy-hue-482309-f8.firebasestorage.app",
  messagingSenderId: "852424804708"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore with custom databaseId
export const db = getFirestore(app, "ai-studio-fixmyarea-5c3a08c9-573f-4f22-a0ea-141aebd57b71");

// Initialize Auth
export const auth = getAuth(app);

export { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  addDoc, 
  getDocs, 
  updateDoc, 
  onSnapshot, 
  query, 
  orderBy,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup
};
export type { FirebaseUser };
