"use client";

import Link from "next/link";

export type ToastMessage = {
  id: number;
  tone: "success" | "error";
  message: string;
  actionHref?: string;
  actionLabel?: string;
};

export function Toast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage;
  onDismiss: () => void;
}) {
  return (
    <div
      className={`toast ${toast.tone === "error" ? "toast-error" : "toast-success"}`}
      role={toast.tone === "error" ? "alert" : "status"}
    >
      <p>{toast.message}</p>
      <div className="toast-actions">
        {toast.actionHref && toast.actionLabel ? (
          <Link href={toast.actionHref} className="toast-link">
            {toast.actionLabel}
          </Link>
        ) : null}
        <button type="button" className="toast-dismiss" onClick={onDismiss} aria-label="Dismiss notification">
          Close
        </button>
      </div>
    </div>
  );
}
