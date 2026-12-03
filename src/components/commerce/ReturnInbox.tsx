"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/remote";
import { returnReasons, type SupportRequest } from "@/lib/support";

type InboxPage = { requests: SupportRequest[]; hasNext: boolean };

export function ReturnInbox() {
  const [resolved, setResolved] = useState(false);
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [inbox, setInbox] = useState<InboxPage | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    api(`/api/support-requests?resolved=${resolved}&page=${page}`)
      .then((result: InboxPage) => {
        if (active) setInbox(result);
      })
      .catch((error: Error) => {
        if (active) setError(error.message);
      });
    return () => {
      active = false;
    };
  }, [resolved, page, revision]);

  function show(nextResolved: boolean, nextPage: number) {
    setError("");
    setInbox(null);
    setResolved(nextResolved);
    setPage(nextPage);
    setRevision(revision + 1);
  }

  async function update(item: SupportRequest) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api("/api/support-requests", {
        method: "PATCH",
        body: JSON.stringify({ id: item.id, resolved: !item.resolved }),
      });
      setNotice(
        item.resolved ? "Request reopened." : "Request marked resolved.",
      );
      show(
        resolved,
        inbox?.requests.length === 1 && page > 0 ? page - 1 : page,
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Could not update this request.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-card return-inbox">
      <h2>Return requests</h2>
      <p>
        Check the order reference and email in Orders before replying. Issue any
        approved refund from the order’s payment controls.
      </p>
      <div className="return-inbox-actions" aria-label="Inbox filter">
        <button
          className="admin-button"
          aria-pressed={!resolved}
          disabled={busy}
          onClick={() => show(false, 0)}
        >
          Open
        </button>
        <button
          className="admin-button"
          aria-pressed={resolved}
          disabled={busy}
          onClick={() => show(true, 0)}
        >
          Resolved
        </button>
        <button
          className="admin-button"
          disabled={busy}
          onClick={() => show(resolved, page)}
        >
          Refresh
        </button>
      </div>
      <p role="status">
        {notice || (!inbox && !error ? "Loading return requests…" : "")}
      </p>
      {error && <p role="alert">{error}</p>}
      {inbox?.requests.length === 0 && (
        <p>No {resolved ? "resolved" : "open"} requests on this page.</p>
      )}
      {inbox?.requests.map((item) => (
        <article key={item.id} className="return-inbox-item">
          <h3>
            {item.order_reference} · {returnReasons[item.reason]}
          </h3>
          <p>
            {new Date(item.created_at).toLocaleString("en-GB", {
              timeZone: "Europe/London",
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            · {item.email}
          </p>
          {item.message && (
            <p className="return-inbox-message">{item.message}</p>
          )}
          <div className="return-inbox-actions">
            <a
              className="admin-button"
              href={`mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(`MarvDeluxe return request ${item.order_reference}`)}`}
            >
              Reply by email
            </a>
            <button
              className="admin-button"
              disabled={busy}
              onClick={() => update(item)}
            >
              {item.resolved ? "Reopen" : "Mark resolved"}
            </button>
          </div>
        </article>
      ))}
      {inbox && (page > 0 || inbox.hasNext) && (
        <nav className="return-inbox-actions" aria-label="Return request pages">
          <button
            className="admin-button"
            disabled={busy || page === 0}
            onClick={() => show(resolved, page - 1)}
          >
            Previous
          </button>
          <button
            className="admin-button"
            disabled={busy || !inbox.hasNext}
            onClick={() => show(resolved, page + 1)}
          >
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
