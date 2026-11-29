/** The app's view of a signed-in session. Provider details stay inside the auth client. */
export type AuthSession = {
  accessToken: string;
  user: { id: string; email: string | null };
};

export interface AuthClient {
  getSession(): Promise<AuthSession | null>;
  /** Calls `listener` whenever the session changes. Returns an unsubscribe function. */
  onSessionChange(listener: (session: AuthSession | null) => void): () => void;
  /** Starts Google sign-in. The provider redirects back to `redirectTo`. */
  signInWithGoogle(redirectTo: string): Promise<void>;
  signOut(): Promise<void>;
}
