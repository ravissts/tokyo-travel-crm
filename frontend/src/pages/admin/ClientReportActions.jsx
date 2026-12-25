
import { useEffect, useRef, useState } from "react";
import { FileDown, Share2, X } from "lucide-react";
import { getClientReport } from "../../services/clientService";
import { buttonClass, inputClass, primaryClass } from "./itinerary/ItineraryFields";

const iconButtonClass = "grid size-10 place-items-center rounded-md bg-slate-100 text-[#063d54] transition hover:bg-slate-200 disabled:opacity-50 md:size-8";

const createSlug = (value = "") =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function ShareLinkDialog({ link, name, assignmentId, onClose }) {
  const dialog = useRef(null);
  const field = useRef(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  const close = () => {
    dialog.current.close();
    onClose();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copied.");
    } catch {
      field.current.select();
      setMessage("Link selected. Copy it with your keyboard or browser menu.");
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label={"Share " + name}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      className="fixed inset-0 m-auto! w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-5! shadow-xl backdrop:bg-slate-900/50"
    >
      <header className="mb-3! flex items-start justify-between gap-2">
        <h2 className="min-w-0 wrap-anywhere text-xl font-semibold text-[#063d54]">
          Share {name}
        </h2>
        <button
          type="button"
          className={buttonClass}
          aria-label="Close share link"
          onClick={close}
        >
          <X size={17} aria-hidden="true" />
        </button>
      </header>

      <p className="mb-3! text-sm text-slate-600">
        {assignmentId
          ? "Anyone with this link can open the selected itinerary."
          : "Client itinerary link. Anyone with this link can view the client's details and itineraries."}
      </p>

      <input
        ref={field}
        className={inputClass}
        aria-label="Share link"
        value={link}
        readOnly
      />

      <div className="mt-3! flex flex-wrap items-center gap-2">
        <button type="button" className={primaryClass} onClick={copy}>
          Copy Link
        </button>
        {message && (
          <p className="text-sm text-slate-600" role="status">
            {message}
          </p>
        )}
      </div>
    </dialog>
  );
}

export default function ClientReportActions({ clientId, name, assignmentId }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [link, setLink] = useState("");

  const run = async (action) => {
    setBusy(action);
    setError("");

    let newTab = null;

    try {
      // Open a tab from the click before fetching the report.
      newTab = window.open("about:blank", "_blank");
      if (newTab) newTab.opener = null;

      const report = await getClientReport(clientId);
      const clientCode = report.client?.clientId;
      const clientName = report.client?.fullName || name;
      if (!clientCode) throw new Error("Client ID is missing.");

      const websiteUrl = import.meta.env.VITE_CLIENT_WEBSITE_URL ||
        (import.meta.env.DEV ? "http://localhost:5174" : window.location.origin);
      const url = new URL(`/tokiotravel/${createSlug(clientName)}/${encodeURIComponent(clientCode)}`, websiteUrl);
      if (assignmentId) url.searchParams.set("itinerary", assignmentId);
      if (action === "pdf") url.hash = "print-itinerary";

      if (newTab && !newTab.closed) {
        newTab.location.replace(url.href);
      } else if (!newTab) {
        setLink(url.href);
      }
    } catch (requestError) {
      if (newTab && !newTab.closed) {
        newTab.close();
      }

      setError(
        requestError.response?.data?.message ||
          (action === "pdf"
            ? "Unable to export this client's PDF."
            : requestError.message || "Unable to open the client itinerary.")
      );
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <div className="flex items-center gap-1">
        {!assignmentId && <button
          type="button"
          title="Export PDF"
          aria-label={"Export PDF for " + name}
          aria-busy={busy === "pdf"}
          disabled={Boolean(busy)}
          className={iconButtonClass}
          onClick={() => run("pdf")}
        >
          {busy === "pdf" ? "…" : <FileDown size={17} aria-hidden="true" />}
        </button>}

        <button
          type="button"
          title="Share"
          aria-label={"Share " + name}
          aria-busy={busy === "share"}
          disabled={Boolean(busy)}
          className={assignmentId ? buttonClass : iconButtonClass}
          onClick={() => run("share")}
        >
          {busy === "share" ? "…" : assignmentId ? "Share" : <Share2 size={17} aria-hidden="true" />}
        </button>
      </div>

      {error && (
        <p role="alert" className="col-span-full mt-1! text-xs text-red-700">
          {error}
        </p>
      )}

      {link && (
        <ShareLinkDialog
          link={link}
          name={name}
          assignmentId={assignmentId}
          onClose={() => setLink("")}
        />
      )}
    </>
  );
}
