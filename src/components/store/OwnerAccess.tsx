"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useStore } from "./StoreProvider";
export function OwnerAccess({ children }: { children: ReactNode }) {
  const { refresh } = useStore();
  const [access, setAccess] = useState<{
    authenticated: boolean;
    configured: boolean;
  } | null>(null);
  const [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch("/api/owner/session", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then(setAccess)
      .catch(() =>
        setError(
          "Owner access could not be loaded. Refresh the page to try again.",
        ),
      );
  }, []);
  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/owner/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error);
        return;
      }
      if (!(await refresh())) {
        setError(
          "You are signed in, but the catalogue could not be loaded. Please try again.",
        );
        return;
      }
      setPassword("");
      setAccess({ authenticated: true, configured: true });
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  if (access?.authenticated) return <>{children}</>;
  return (
    <section className="owner-access">
      <div className="owner-welcome">
        <p className="eyebrow">MARVDELUXE / OWNER ACCESS</p>
        <h1>
          Your world.
          <br />
          <em>Beautifully managed.</em>
        </h1>
        <p>One place for your collections, photographs and prices.</p>
      </div>
      <form className="owner-login" onSubmit={signIn}>
        <h2>Welcome back.</h2>
        <p>Sign in to manage the MarvDeluxe catalogue.</p>
        {access?.configured && (
          <>
            <label htmlFor="owner-password">Owner password</label>
            <input
              id="owner-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              maxLength={128}
            />
            <button className="button dark" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </>
        )}
        {access && !access.configured && (
          <p>
            Owner access needs to be configured on this server before signing
            in.
          </p>
        )}
        {!access && !error && <p role="status">Opening owner access…</p>}
        {error && (
          <p role="alert" className="studio-error">
            {error}
          </p>
        )}
        <p className="owner-help">
          Owner access only. Your password is never stored in this browser by
          the website.
        </p>
      </form>
    </section>
  );
}
