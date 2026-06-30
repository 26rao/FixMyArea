import React, { useState } from "react";
import {
  auth,
  db,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  doc,
  setDoc,
  getDoc,
  GoogleAuthProvider,
  signInWithPopup
} from "../lib/firebase";
import { createLocalAccount, signInLocalAccount, type AppRole } from "../lib/localAuth";
import { resolveRoleFromSignUp } from "../lib/rbac";
import { AlertCircle, Building2, CheckCircle2, Lock, Mail, ShieldCheck, User, X } from "lucide-react";
import { motion } from "motion/react";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (
    userName: string,
    email: string,
    uid: string,
    role: AppRole,
    isSignUp: boolean,
    source: "firebase" | "local"
  ) => void;
}

const serviceFallbackErrors = new Set([
  "auth/operation-not-allowed",
  "auth/network-request-failed",
  "auth/internal-error",
  "auth/too-many-requests"
]);

/**
 * Builds a Firestore user profile.
 * Role is resolved via the RBAC module — never hardcoded.
 */
const buildProfile = (
  uid: string,
  name: string,
  email: string,
  accountType: "citizen" | "municipal" = "citizen"
) => {
  const { role } = resolveRoleFromSignUp(name, email, accountType);
  return {
    uid,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role,
    points: 100,
    resolvedCount: 0,
    badges: role === "municipal" ? ["Municipal Official"] : ["Community Member"],
    createdAt: new Date().toISOString()
  };
};

async function syncProfile(profile: Record<string, unknown>) {
  try {
    await fetch("/api/users/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile)
    });
  } catch (error) {
    console.warn("Profile sync is temporarily unavailable:", error);
  }
}

function friendlyAuthError(error: any): string {
  if (error?.code === "auth/email-already-in-use") return "An account already exists for this email address.";
  if (error?.code === "auth/weak-password") return "Use a password with at least 6 characters.";
  if (error?.code === "auth/invalid-credential" || error?.code === "auth/wrong-password" || error?.code === "auth/user-not-found") {
    return "The email address or password is incorrect.";
  }
  if (error?.code === "auth/operation-not-allowed") {
    return "Email/password authentication is unavailable. Create a local account or continue with Google.";
  }
  if (error?.code === "auth/unauthorized-domain") return "This domain is not authorized for Firebase sign-in.";
  return error?.message || "Authentication could not be completed. Please try again.";
}

export default function AuthModal({ isOpen, onClose, onAuthSuccess }: AuthModalProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [selectedRole, setSelectedRole] = useState<AppRole>("citizen");
  const [error, setError] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const completeAuth = (
    userName: string,
    userEmail: string,
    uid: string,
    role: AppRole,
    signingUp: boolean,
    source: "firebase" | "local"
  ) => {
    onAuthSuccess(userName, userEmail, uid, role, signingUp, source);
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setFallbackNotice(null);
    setLoading(true);

    try {
      const userCredential = await signInWithPopup(auth, new GoogleAuthProvider());
      const user = userCredential.user;
      const userDocRef = doc(db, "users", user.uid);
      const defaultName = user.displayName || user.email?.split("@")[0] || "Community member";
      let displayName = defaultName;
      let role: AppRole = "citizen";
      let isNewProfile = false;

      try {
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
          const profile = userDoc.data();
          displayName = profile.name || defaultName;
          // Trust what's stored in Firestore (set during sign-up via RBAC resolver)
          role = profile.role === "municipal" ? "municipal" : "citizen";
        } else {
          isNewProfile = true;
          // Google sign-in defaults to citizen; user can switch after
          const profile = buildProfile(user.uid, defaultName, user.email || "", "citizen");
          await setDoc(userDocRef, profile);
          await syncProfile(profile);
          role = profile.role;
        }
      } catch (profileError) {
        console.warn("Profile service unavailable; continuing with citizen access:", profileError);
      }

      completeAuth(displayName, user.email || "", user.uid, role, isNewProfile, "firebase");
    } catch (authError: any) {
      console.error("Google authentication error:", authError);
      setError(friendlyAuthError(authError));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setFallbackNotice(null);
    setLoading(true);

    try {
      if (isSignUp) {
        if (!name.trim()) throw new Error("Enter your full name.");

        // Resolve role once via RBAC — used for both Firebase and local fallback
        const rbac = resolveRoleFromSignUp(name, email, selectedRole);

        try {
          const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
          const user = userCredential.user;
          const profile = buildProfile(user.uid, name, email, selectedRole);

          try {
            await setDoc(doc(db, "users", user.uid), profile);
            await syncProfile(profile);
          } catch (profileError) {
            console.warn("The Firebase account was created, but profile sync is unavailable:", profileError);
          }

          completeAuth(profile.name, profile.email, user.uid, rbac.role, true, "firebase");
          return;
        } catch (firebaseError: any) {
          if (!serviceFallbackErrors.has(firebaseError?.code)) throw firebaseError;

          const localUser = await createLocalAccount(name, email, password, selectedRole);
          setFallbackNotice("Firebase is unavailable. This account was securely stored on this browser for local access.");
          completeAuth(localUser.name, localUser.email, localUser.uid, rbac.role, true, "local");
          return;
        }
      }

      try {
        const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
        const user = userCredential.user;
        const userDocRef = doc(db, "users", user.uid);
        let displayName = user.email?.split("@")[0] || "Community member";
        let role: AppRole = "citizen";

        try {
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const profile = userDoc.data();
            displayName = profile.name || displayName;
            // Trust stored role — set during sign-up via RBAC resolver
            role = profile.role === "municipal" ? "municipal" : "citizen";
          } else {
            // Auto-create citizen profile if missing (should not happen in normal flow)
            const profile = buildProfile(user.uid, displayName, user.email || email, "citizen");
            await setDoc(userDocRef, profile);
            await syncProfile(profile);
            role = profile.role;
          }
        } catch (profileError) {
          console.warn("Profile lookup unavailable; continuing with citizen access:", profileError);
        }

        completeAuth(displayName, user.email || email, user.uid, role, false, "firebase");
      } catch (firebaseError: any) {
        const localUser = await signInLocalAccount(email, password);
        if (localUser) {
          setFallbackNotice("Signed in using the account stored on this browser.");
          // Use the role stored in the local account — NOT hardcoded citizen
          completeAuth(localUser.name, localUser.email, localUser.uid, localUser.role, false, "local");
          return;
        }
        throw firebaseError;
      }
    } catch (authError: any) {
      console.error("Authentication error:", authError);
      setError(friendlyAuthError(authError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="auth-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <motion.div
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 8, opacity: 0 }}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-[0_24px_80px_rgba(15,23,42,0.24)]"
      >
        <header className="border-b border-slate-200 px-7 py-6">
          <div className="flex items-start justify-between gap-5">
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Building2 size={19} aria-hidden="true" />
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">FixMyArea Civic Services</p>
                <h2 id="auth-title" className="text-xl font-semibold tracking-tight text-slate-950">
                  {isSignUp ? "Create your account" : "Sign in to your account"}
                </h2>
                <p className="mt-1.5 text-sm leading-5 text-slate-600">
                  Access reports, updates, and approved municipal services.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close authentication dialog"
              className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-400"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="px-7 pt-6">
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1" aria-label="Authentication mode">
            <button
              type="button"
              onClick={() => { setIsSignUp(false); setError(null); setFallbackNotice(null); }}
              className={`rounded-md px-3 py-2.5 text-sm font-semibold transition ${!isSignUp ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => { setIsSignUp(true); setError(null); setFallbackNotice(null); }}
              className={`rounded-md px-3 py-2.5 text-sm font-semibold transition ${isSignUp ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              Create account
            </button>
          </div>

          {/* Role selector — sign-up only */}
          {isSignUp && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Account type</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRole("citizen")}
                  className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition ${
                    selectedRole === "citizen"
                      ? "border-teal-500 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <User size={15} />
                  Citizen
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRole("municipal")}
                  className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm font-semibold transition ${
                    selectedRole === "municipal"
                      ? "border-indigo-500 bg-indigo-50 text-indigo-800"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  <ShieldCheck size={15} />
                  Municipal Official
                </button>
              </div>
              {selectedRole === "municipal" && (
                <p className="mt-1.5 text-[11px] text-indigo-600">🔒 Municipal access requires admin verification in production.</p>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-7 py-6">
          <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/70 px-3.5 py-3 text-sm leading-5 text-blue-950">
            <ShieldCheck size={17} className="mt-0.5 shrink-0 text-blue-700" aria-hidden="true" />
            <p>Access roles are assigned from your verified profile. Municipal access requires administrative approval.</p>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm leading-5 text-red-800">
              <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {fallbackNotice && (
            <div role="status" className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm leading-5 text-emerald-900">
              <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{fallbackNotice}</span>
            </div>
          )}

          {isSignUp && (
            <div>
              <label htmlFor="auth-name" className="mb-2 block text-sm font-medium text-slate-700">Full name</label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  placeholder="Your full name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-2 block text-sm font-medium text-slate-700">Email address</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-2 block text-sm font-medium text-slate-700">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                id="auth-password"
                type="password"
                autoComplete={isSignUp ? "new-password" : "current-password"}
                minLength={6}
                required
                placeholder="At least 6 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex h-11 w-full items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Please wait…" : isSignUp ? "Create citizen account" : "Sign in securely"}
          </button>

          <div className="flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs font-medium uppercase tracking-wider text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.91h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.75 2.98-4.33 2.98-7.4Z" />
              <path fill="#34A853" d="M12 22c2.7 0 4.97-.9 6.62-2.43l-3.24-2.54c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.05v2.62A10 10 0 0 0 12 22Z" />
              <path fill="#FBBC05" d="M6.39 13.86A6.01 6.01 0 0 1 6.07 12c0-.65.11-1.27.32-1.86V7.52H3.05A10 10 0 0 0 2 12c0 1.61.39 3.14 1.05 4.48l3.34-2.62Z" />
              <path fill="#EA4335" d="M12 6.01c1.47 0 2.79.51 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.95 5.52l3.34 2.62C7.18 7.77 9.39 6.01 12 6.01Z" />
            </svg>
            Continue with Google
          </button>
        </form>

        <footer className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-7 py-4 text-xs leading-5 text-slate-500">
          <Lock size={13} className="shrink-0" aria-hidden="true" />
          <span>Firebase is primary. If unavailable, citizen accounts can be stored on this browser for local access.</span>
        </footer>
      </motion.div>
    </div>
  );
}