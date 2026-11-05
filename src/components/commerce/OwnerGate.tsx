"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { api } from "@/lib/remote";
import { useCommerce } from "@/lib/demo-store";
import styles from "./OwnerGate.module.css";
const OwnerEmail = createContext("");
export const useOwnerEmail = () => useContext(OwnerEmail);
export function OwnerGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "login" | "ready">("loading"),
    [error, setError] = useState(""),
    [email, setEmail] = useState(""),
    [visible, setVisible] = useState(false),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void api("/api/admin/session")
      .then(async (result) => {
        if (result.authenticated) await useCommerce.getState().refresh(true);
        if (active) {
          setEmail(result.email || "");
          setState(
            !result.connected || result.authenticated ? "ready" : "login",
          );
        }
      })
      .catch(() => {
        if (active) {
          setState("login");
          setError("Owner access could not be loaded. Try again.");
        }
      });
    return () => {
      active = false;
    };
  }, []);
  if (state === "ready")
    return <OwnerEmail.Provider value={email}>{children}</OwnerEmail.Provider>;
  return (
    <section className={styles.page} aria-label="Owner sign in">
      <header className={styles.header}>
        <Link href="/" className={styles.brand} aria-label="MarvDeluxe home">
          <img
            src="/images/marvdeluxe-monogram.webp"
            alt=""
            width={42}
            height={42}
          />
          <span>MarvDeluxe</span>
        </Link>
        <Link href="/" className={styles.back}>
          <span aria-hidden="true">←</span>
          <span>Back to store</span>
        </Link>
      </header>
      <div className={styles.card}>
        <aside className={styles.story}>
          <img
            src="/images/marvdeluxe-monogram.webp"
            alt=""
            className={styles.monogram}
            width={88}
            height={88}
          />
          <div>
            <p className={styles.kicker}>The owner workspace</p>
            <h1>
              Your store.
              <br />
              <em>Beautifully managed.</em>
            </h1>
            <p className={styles.description}>
              A considered space for your collections, your orders, and
              everything in between.
            </p>
          </div>
          <p className={styles.storyFooter}>Every detail, in one place.</p>
        </aside>
        <form
          className={styles.form}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            const address = String(f.get("email") || "").trim();
            try {
              await api("/api/admin/session", {
                method: "POST",
                body: JSON.stringify({
                  email: address,
                  password: f.get("password"),
                }),
              });
              await useCommerce.getState().refresh(true);
              setEmail(address);
              setState("ready");
            } catch (e) {
              setError(e instanceof Error ? e.message : "Sign-in failed.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <p className={styles.formKicker}>Owner access</p>
          <h2>Welcome back.</h2>
          <p className={styles.intro}>Sign in to your MarvDeluxe workspace.</p>
          {state === "loading" ? (
            <p className={styles.loading} role="status">
              <span className={styles.spinner} aria-hidden="true" />
              Checking owner access…
            </p>
          ) : (
            <>
              <fieldset disabled={busy}>
                <label className={styles.field} htmlFor="owner-email">
                  Email address
                  <input
                    className={styles.input}
                    id="owner-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="you@example.com"
                    required
                    maxLength={254}
                  />
                </label>
                <div className={styles.field}>
                  <label htmlFor="owner-password">Password</label>
                  <div className={styles.password}>
                    <input
                      className={styles.input}
                      id="owner-password"
                      name="password"
                      type={visible ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      required
                      maxLength={128}
                      aria-describedby={error ? "owner-login-error" : undefined}
                    />
                    <button
                      type="button"
                      className={styles.reveal}
                      onClick={() => setVisible(!visible)}
                      aria-label={visible ? "Hide password" : "Show password"}
                      aria-pressed={visible}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        aria-hidden="true"
                      >
                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                        <circle cx="12" cy="12" r="3" />
                        {visible && <path d="m3 3 18 18" />}
                      </svg>
                    </button>
                  </div>
                </div>
                <button type="submit" className={styles.submit} disabled={busy}>
                  {busy ? "Signing in…" : "Sign in"}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M4 12h15m-6-6 6 6-6 6" />
                  </svg>
                </button>
              </fieldset>
            </>
          )}
          {error && (
            <p id="owner-login-error" className={styles.error} role="alert">
              {error}
            </p>
          )}
          <p className={styles.help}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <rect x="5" y="10" width="14" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            Private access for store owners and administrators.
          </p>
        </form>
      </div>
      <footer className={styles.footer}>MarvDeluxe · Owner workspace</footer>
    </section>
  );
}
export function OwnerPassword() {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const connected = useCommerce((s) => s.connected);
  if (!connected) return null;
  return (
    <section className="admin-card">
      <h2>Owner security</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const f = new FormData(form);
          if (f.get("password") !== f.get("confirm")) {
            setMessage("New passwords must match.");
            return;
          }
          setBusy(true);
          setMessage("");
          try {
            await api("/api/admin/password", {
              method: "POST",
              body: JSON.stringify({
                currentPassword: f.get("current"),
                password: f.get("password"),
              }),
            });
            setMessage("Password changed successfully.");
            form.reset();
          } catch (e) {
            setMessage(
              e instanceof Error ? e.message : "Password could not be changed.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Current password
          <input
            name="current"
            type="password"
            required
            autoComplete="current-password"
          />
        </label>
        <label>
          New password
          <input
            name="password"
            type="password"
            minLength={12}
            maxLength={128}
            required
            autoComplete="new-password"
          />
        </label>
        <label>
          Confirm new password
          <input
            name="confirm"
            type="password"
            minLength={12}
            maxLength={128}
            required
            autoComplete="new-password"
          />
        </label>
        <button className="admin-button primary" disabled={busy}>
          Change password
        </button>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
