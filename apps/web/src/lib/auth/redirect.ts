const KEY = 'ygo.auth.redirect';

/** Only same-app paths are allowed as post-login destinations (no open redirects). */
export function safeRedirect(target: string | undefined | null): string {
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.includes('\\')) {
    return '/collections';
  }
  return target;
}

export function rememberRedirect(target: string | undefined) {
  try {
    sessionStorage.setItem(KEY, safeRedirect(target));
  } catch {
    // Without storage the user lands on the home page after sign-in.
  }
}

export function takeRedirect(): string {
  try {
    const value = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return safeRedirect(value);
  } catch {
    return '/collections';
  }
}
