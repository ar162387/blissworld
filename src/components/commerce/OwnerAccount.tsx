"use client";
import { useEffect, useId, useRef, useState } from "react";
import { api } from "@/lib/remote";
import { useOwnerEmail } from "./OwnerGate";
import styles from "./OwnerAccount.module.css";

export function OwnerAccount({ onSettings }: { onSettings: () => void }) {
  const email = useOwnerEmail();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const container = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null),
    dropdown = useRef<HTMLDivElement>(null),
    focusLast = useRef(false);
  const id = useId();
  function close(restoreFocus = false) {
    setOpen(false);
    if (restoreFocus) trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    const items =
      dropdown.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]',
      );
    (focusLast.current ? items?.[items.length - 1] : items?.[0])?.focus();
    focusLast.current = false;
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !container.current?.contains(event.target)
      )
        setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return (
    <div
      ref={container}
      className={styles.account}
      onBlur={(e) => {
        if (
          e.relatedTarget instanceof Node &&
          !e.currentTarget.contains(e.relatedTarget)
        )
          close();
      }}
    >
      <button
        ref={trigger}
        id={`${id}-trigger`}
        type="button"
        className={styles.trigger}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        disabled={busy}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            focusLast.current = e.key === "ArrowUp";
            setOpen(true);
          }
        }}
      >
        <span className={styles.avatar} aria-hidden="true">
          MD
        </span>
        <span className={styles.label}>Owner</span>
        <svg
          className={styles.chevron}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </button>
      {open && (
        <div
          ref={dropdown}
          id={id}
          role="menu"
          aria-labelledby={`${id}-trigger`}
          className={styles.dropdown}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close(true);
            } else if (e.key === "Tab") close(true);
            else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
              e.preventDefault();
              const items = [
                ...e.currentTarget.querySelectorAll<HTMLButtonElement>(
                  '[role="menuitem"]:not(:disabled)',
                ),
              ];
              const current = items.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? items.length - 1
                    : (current +
                        (e.key === "ArrowDown" ? 1 : -1) +
                        items.length) %
                      items.length;
              items[next]?.focus();
            }
          }}
        >
          <div role="presentation" className={styles.identity}>
            <strong>Owner account</strong>
            {email && <span>{email}</span>}
          </div>
          <button
            role="menuitem"
            type="button"
            className={styles.item}
            onClick={() => {
              onSettings();
              close(true);
            }}
            disabled={busy}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="m9 3-1 3-3 1-2 5 2 5 3 1 1 3h6l1-3 3-1 2-5-2-5-3-1-1-3Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Account settings
          </button>
          <button
            role="menuitem"
            type="button"
            className={`${styles.item} ${styles.signOut}`}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                await api("/api/admin/session", { method: "DELETE" });
                window.location.replace("/studio");
              } catch {
                setError("Could not sign out. Please try again.");
                setBusy(false);
              }
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m4-13 5 5-5 5m-6-5h13" />
            </svg>
            {busy ? "Signing out…" : "Sign out"}
          </button>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
