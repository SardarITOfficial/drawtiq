"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteApplication, updateApplicationStatus } from "./actions";

const STATUS_OPTIONS = [
  { value: "new", label: "New" },
  { value: "reviewing", label: "Reviewing" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "rejected", label: "Rejected" },
  { value: "hired", label: "Hired" },
  { value: "archived", label: "Archived" },
];

export function ApplicationStatusForm({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError(null);

    try {
      const result = await updateApplicationStatus(new FormData(event.currentTarget));
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("The status update failed. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Delete this application permanently? This cannot be undone.")) return;
    setPending(true);
    setError(null);
    const formData = new FormData();
    formData.set("id", id);
    try {
      // On success the action redirects back to the list.
      const result = await deleteApplication(formData);
      if (result && !result.ok) setError(result.error);
    } catch (caught) {
      // A redirect is surfaced as a thrown navigation signal; let Next handle it.
      if (caught && typeof caught === "object" && "digest" in caught) throw caught;
      setError("The application could not be deleted. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="admin-status-form" onSubmit={handleSubmit}>
      <input name="id" type="hidden" value={id} />
      <label className="admin-status-label" htmlFor="application-status">
        Status
      </label>
      <div className="admin-status-row">
        <select className="admin-input" defaultValue={status} id="application-status" name="status" required>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button className="admin-button" disabled={pending} type="submit">
          {pending ? "Updating…" : "Update status"}
        </button>
      </div>
      {saved ? (
        <p className="admin-inline-success" role="status">
          Status updated.
        </p>
      ) : null}
      {error ? (
        <p className="admin-field-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="admin-divider" />
      <button className="admin-button admin-button-danger" disabled={pending} onClick={handleDelete} type="button">
        Delete application
      </button>
    </form>
  );
}
