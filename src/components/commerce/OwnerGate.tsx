"use client";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/remote";
import { useCommerce } from "@/lib/demo-store";
export function OwnerGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "login" | "ready">("loading"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void api("/api/admin/session")
      .then(async (result) => {
        if (result.authenticated) await useCommerce.getState().refresh(true);
        if (active)
          setState(
            !result.connected || result.authenticated ? "ready" : "login",
          );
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
  if (state === "ready") return <>{children}</>;
  return (
    <section className="owner-access">
      <div className="owner-welcome">
        <img
          src="/images/marvdeluxe-logo.webp"
          alt="MarvDeluxe"
          className="owner-brand-logo"
        />
        <p className="eyebrow">MARVDELUXE / OWNER ACCESS</p>
        <h1>
          Your collection.
          <br />
          <em>Beautifully managed.</em>
        </h1>
        <p>One place for products, inventory, media, offers and orders.</p>
      </div>
      <form
        className="owner-login"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const f = new FormData(e.currentTarget);
          try {
            await api("/api/admin/session", {
              method: "POST",
              body: JSON.stringify({
                email: f.get("email"),
                password: f.get("password"),
              }),
            });
            await useCommerce.getState().refresh(true);
            setState("ready");
          } catch (e) {
            setError(e instanceof Error ? e.message : "Sign-in failed.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>Welcome back.</h2>
        {state === "loading" ? (
          <p role="status">Checking owner access…</p>
        ) : (
          <>
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                defaultValue="owner@marvdeluxe.com"
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </label>
            <button className="button dark" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </>
        )}
        {error && (
          <p className="commerce-alert" role="alert">
            {error}
          </p>
        )}
      </form>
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
      <button
        className="text-link"
        onClick={async () => {
          await api("/api/admin/session", { method: "DELETE" });
          window.location.reload();
        }}
      >
        Sign out
      </button>
    </section>
  );
}
