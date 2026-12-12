import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";

export function Wordmark({ to = "/" }: { to?: string }) {
  return (
    <Link className="wordmark" to={to} aria-label="VYBE home">
      vybe<span>.</span>
    </Link>
  );
}

export function Notice({
  children,
  retry,
}: {
  children: ReactNode;
  retry?: () => void;
}) {
  return (
    <div className="notice" role="alert">
      <span>{children}</span>
      {retry && (
        <button className="text-button" onClick={retry}>
          Try again
        </button>
      )}
    </div>
  );
}
export function errorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "We couldn't connect to VYBE. Please try again.";
}

export function Skeleton({ count = 3 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading" className="event-grid">
      {Array.from({ length: count }, (_, i) => (
        <div className="skeleton" key={i} />
      ))}
    </div>
  );
}

export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span aria-hidden="true">✳</span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function Pagination({
  page,
  next,
  onPage,
}: {
  page: number;
  next: boolean;
  onPage: (page: number) => void;
}) {
  if (!page && !next) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        className="button outline"
        disabled={!page}
        onClick={() => onPage(page - 1)}
      >
        <ArrowLeft size={16} /> Previous
      </button>
      <span>Page {page + 1}</span>
      <button
        className="button outline"
        disabled={!next}
        onClick={() => onPage(page + 1)}
      >
        Next <ArrowRight size={16} />
      </button>
    </nav>
  );
}

export function Modal({
  title,
  children,
  close,
  busy = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="dialog-top">
        <h2 id={id}>{title}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label="Close dialog"
          disabled={busy}
          onClick={close}
        >
          <X size={21} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
