
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCPzAKWiP08kYOhbduDLmaO8NTepp0V_bA",
  authDomain: "my-diary-48e39.firebaseapp.com",
  projectId: "my-diary-48e39",
  storageBucket: "my-diary-48e39.firebasestorage.app",
  messagingSenderId: "86040480203",
  appId: "1:86040480203:web:2355d3077c31adc19c4e4e",
  measurementId: "G-X1GN6E7W1E"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
