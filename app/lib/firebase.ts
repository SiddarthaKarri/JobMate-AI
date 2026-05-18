import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
    apiKey: (import.meta as any).env.VITE_FIREBASE_API_KEY || "",
    authDomain: (import.meta as any).env.VITE_FIREBASE_AUTH_DOMAIN || "",
    projectId: (import.meta as any).env.VITE_FIREBASE_PROJECT_ID || "",
    storageBucket: (import.meta as any).env.VITE_FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: (import.meta as any).env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
    appId: (import.meta as any).env.VITE_FIREBASE_APP_ID || ""
};

// Check if all keys are present
const isConfigured = Object.values(firebaseConfig).every(val => val !== "");

if (!isConfigured && typeof window !== "undefined") {
    console.warn(
        "Firebase credentials are not fully configured in your .env file. " +
        "Please copy .env.example to .env and insert your Firebase credentials!"
    );
}

// Initialize Firebase (safely reuse existing instance on hot reload)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Safe Client-Side Firebase Analytics Initialization
export let analytics: any = null;
if (typeof window !== "undefined") {
    import("firebase/analytics").then(({ getAnalytics, isSupported }) => {
        isSupported().then((supported: boolean) => {
            if (supported) {
                analytics = getAnalytics(app);
            }
        });
    }).catch((err: any) => {
        console.error("Firebase Analytics failed to initialize:", err);
    });
}

export default app;
