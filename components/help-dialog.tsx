"use client";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import type { Task } from "@/lib/demo";
export function HelpDialog({
  open,
  onOpenChange,
  tasks,
  busy,
  act,
  refresh,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  tasks: Task[];
  busy: boolean;
  act: (action: string, values?: Record<string, unknown>) => Promise<boolean>;
  refresh: () => Promise<void>;
}) {
  const [message, setMessage] = useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="help-dialog">
        <DialogHeader>
          <DialogTitle>How can we help?</DialogTitle>
          <DialogDescription>
            Your request appears in this pilot’s staff queue. It does not
            contact a real store.
          </DialogDescription>
        </DialogHeader>
        <label className="form-label">
          Where are you, and what do you need?
          <textarea
            value={message}
            maxLength={240}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="I’m near A07 and need help finding a product."
          />
        </label>
        <button
          className="button primary"
          disabled={busy || message.trim().length < 3}
          onClick={async () => {
            if (await act("help", { message })) setMessage("");
          }}
        >
          Send help request
        </button>
        <section className="help-requests" aria-label="Your help requests">
          <div className="section-heading">
            <h2>Your requests</h2>
            <button className="small-button" disabled={busy} onClick={refresh}>
              Refresh status
            </button>
          </div>
          <p>Status refreshes while this page is open.</p>
          {tasks
            .filter((t) => t.kind === "help")
            .map((t) => (
              <article key={t.id}>
                <strong>
                  {t.status === "open"
                    ? "Waiting for staff"
                    : t.status === "in-progress"
                      ? "Staff accepted your request"
                      : "Completed"}
                </strong>
                <p>{t.message}</p>
                <small>
                  {new Date(t.updatedAt ?? t.createdAt).toLocaleString()}
                </small>
              </article>
            ))}
          {!tasks.some((t) => t.kind === "help") && <p>No requests yet.</p>}
        </section>
      </DialogContent>
    </Dialog>
  );
}
