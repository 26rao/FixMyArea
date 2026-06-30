import { resolveRoleFromSignUp, type AppRole } from "./rbac";

export type { AppRole };

export interface LocalAuthUser {
  uid: string;
  name: string;
  email: string;
  role: AppRole;
  points: number;
  resolvedCount: number;
  badges: string[];
  createdAt: string;
}

interface StoredLocalAccount extends LocalAuthUser {
  passwordHash: string;
  passwordSalt: string;
}

const USERS_KEY = "fixmyarea.local-users.v1";
const SESSION_KEY = "fixmyarea.local-session.v1";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

function readAccounts(): StoredLocalAccount[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function publicUser(account: StoredLocalAccount): LocalAuthUser {
  return {
    uid: account.uid,
    name: account.name,
    email: account.email,
    role: account.role,
    points: account.points,
    resolvedCount: account.resolvedCount,
    badges: account.badges,
    createdAt: account.createdAt
  };
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const input = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", input);
  return toHex(new Uint8Array(digest));
}

function createSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes);
}

function persistSession(user: LocalAuthUser): void {
  localStorage.setItem(SESSION_KEY, user.uid);
}

/**
 * Create a local (browser-stored) account.
 * Role is resolved via the RBAC resolver — never hardcoded.
 *
 * @param name         User's full name
 * @param email        User's email address
 * @param password     Plain-text password (min 6 chars)
 * @param accountType  Explicit selection from sign-up form: "citizen" | "municipal"
 */
export async function createLocalAccount(
  name: string,
  email: string,
  password: string,
  accountType: "citizen" | "municipal" = "citizen"
): Promise<LocalAuthUser> {
  const normalizedEmail = normalizeEmail(email);
  const accounts = readAccounts();

  if (accounts.some(account => account.email === normalizedEmail)) {
    throw new Error("A local account already exists for this email address.");
  }
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  // Resolve role via the centralized RBAC module
  const { role } = resolveRoleFromSignUp(name, email, accountType);

  const passwordSalt = createSalt();
  const account: StoredLocalAccount = {
    uid: `local-${crypto.randomUUID()}`,
    name: name.trim(),
    email: normalizedEmail,
    role,
    points: 100,
    resolvedCount: 0,
    badges: role === "municipal" ? ["Municipal Official"] : ["Community Member"],
    createdAt: new Date().toISOString(),
    passwordSalt,
    passwordHash: await hashPassword(password, passwordSalt)
  };

  localStorage.setItem(USERS_KEY, JSON.stringify([...accounts, account]));
  const user = publicUser(account);
  persistSession(user);
  return user;
}

export async function signInLocalAccount(email: string, password: string): Promise<LocalAuthUser | null> {
  const account = readAccounts().find(item => item.email === normalizeEmail(email));
  if (!account) return null;

  const candidateHash = await hashPassword(password, account.passwordSalt);
  if (candidateHash !== account.passwordHash) return null;

  const user = publicUser(account);
  persistSession(user);
  return user;
}

export function getLocalSession(): LocalAuthUser | null {
  const uid = localStorage.getItem(SESSION_KEY);
  if (!uid) return null;
  const account = readAccounts().find(item => item.uid === uid);
  return account ? publicUser(account) : null;
}

export function clearLocalSession(): void {
  localStorage.removeItem(SESSION_KEY);
}