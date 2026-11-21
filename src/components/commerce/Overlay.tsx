"use client";
import { useCommerce } from "@/lib/demo-store";
import { useEffect, useRef, type ReactNode } from "react";
export function Overlay({
  children,
  onClose,
  title,
  width = "wide",
  showError = true,
}: {
  children: ReactNode;
  onClose: () => void;
  title: string;
  width?: "wide" | "medium" | "small";
  showError?: boolean;
}) {
  const error = useCommerce((s) => s.error);
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const dialog = ref.current!;
    const focus = document.activeElement as HTMLElement;
    dialog.showModal();
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = before;
      focus?.isConnected && focus.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`admin-overlay admin-overlay-${width}`}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close.current();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close.current();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const elements = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
          ),
        ].filter((x) => x.getClientRects().length);
        const first = elements[0],
          last = elements.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <div className="admin-overlay-content">
        {showError && error && (
          <p role="alert" className="commerce-alert">
            {error}
          </p>
        )}
        {children}
      </div>
    </dialog>
  );
}
