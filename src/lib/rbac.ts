/**
 * FixMyArea — Role & Access Manager
 *
 * Determines user role and dashboard access based on:
 *   1. The user's explicit account type selection ("Citizen" | "Municipal Official")
 *   2. Email domain / keyword heuristics for additional signal
 *
 * This is a pure, synchronous function — no side effects, no network calls.
 * It is used on both the client (AuthModal) and server (users/sync endpoint).
 */

export type AppRole = "citizen" | "municipal";

export interface RBACInput {
  fullName: string;
  email: string;
  /** The account type the user explicitly selected at sign-up */
  accountType: "citizen" | "municipal";
}

export interface RBACResult {
  role: AppRole;
  dashboard: "citizen-desk" | "municipal-core";
  success: true;
  message: string;
  needsAdminApproval: boolean;
}

// Keywords in the email local-part or domain that strongly suggest a municipal user
const MUNICIPAL_EMAIL_KEYWORDS = [
  "admin",
  "official",
  "gov",
  "municipal",
  "corporation",
  "authority",
  "dept",
  "department",
  "council",
  "city",
  "ward",
  "officer",
  "commissioner",
];

/**
 * Checks whether the email contains any municipal-authority signal.
 * Matches the local part (before @) and the domain.
 */
function emailSuggestsMunicipal(email: string): boolean {
  const lower = email.trim().toLowerCase();
  return MUNICIPAL_EMAIL_KEYWORDS.some((kw) => lower.includes(kw));
}

/**
 * Core RBAC resolution function.
 *
 * Rule priority (highest wins):
 *  1. Explicit "Municipal Official" account type selection → municipal
 *  2. Email contains a municipal keyword → municipal
 *  3. Default → citizen
 */
export function resolveRole(input: RBACInput): RBACResult {
  const isMunicipal =
    input.accountType === "municipal" ||
    emailSuggestsMunicipal(input.email);

  const role: AppRole = isMunicipal ? "municipal" : "citizen";
  const dashboard = isMunicipal ? "municipal-core" : "citizen-desk";

  const roleLabel = isMunicipal ? "Municipal Official" : "Citizen";
  const dashLabel = isMunicipal ? "Municipal Core Dashboard" : "Citizen Desk";

  return {
    role,
    dashboard,
    success: true,
    message: `Welcome, ${input.fullName.trim() || "User"}! You now have access to the ${dashLabel} as a ${roleLabel}.`,
    needsAdminApproval: false,
  };
}

/**
 * Convenience helper used by the AuthModal — accepts loose strings from the UI
 * and normalises them before calling resolveRole.
 */
export function resolveRoleFromSignUp(
  fullName: string,
  email: string,
  accountType: "citizen" | "municipal"
): RBACResult {
  return resolveRole({ fullName, email, accountType });
}
