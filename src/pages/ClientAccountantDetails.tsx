import { useId, useRef, useState, type FormEvent } from "react";

const fields = [
  { name: "accountantName", label: "Accountant full name", type: "text", maxLength: 200 },
  { name: "accountantEmail", label: "Accountant email address", type: "email", maxLength: 254 },
  { name: "accountantPhone", label: "Accountant mobile number", type: "tel", maxLength: 32 },
] as const;

type Accountant = Record<(typeof fields)[number]["name"], string>;

type Props = {
  endpoint: string;
  token: string;
  accountant: Accountant;
  onSaved: (accountant: Accountant) => void;
};

export default function ClientAccountantDetails({ endpoint, token, accountant, onSaved }: Props) {
  const [draft, setDraft] = useState<Accountant | null>(null);
  const [pending, setPending] = useState<"PATCH" | "POST" | null>(null);
  const [feedback, setFeedback] = useState<{ method: "PATCH" | "POST"; text: string; error?: boolean } | null>(null);
  const [confirmedRecipient, setConfirmedRecipient] = useState("");
  const emailDialog = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();
  const recipient = accountant.accountantEmail.trim().toLowerCase();
  const emailFeedback = feedback?.method === "POST" ? feedback : null;

  const submit = async (method: "PATCH" | "POST", payload: Accountant | { recipient: string }) => {
    if (pending || !token) return;
    setPending(method);
    setFeedback(null);
    try {
      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result) {
        throw new Error(result?.message || "Unable to complete the accountant request.");
      }
      if (method === "PATCH") {
        onSaved(result);
        setDraft(null);
      }
      setFeedback({ method, text: method === "PATCH" ? "Accountant details saved." : result.message });
    } catch (error) {
      setFeedback({ method, text: error instanceof Error ? error.message : "Unable to complete the accountant request.", error: true });
    } finally {
      setPending(null);
    }
  };

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (draft) void submit("PATCH", draft);
  };

  const openEmailDialog = () => {
    if (!recipient) return;
    setConfirmedRecipient(recipient);
    setFeedback(null);
    emailDialog.current?.showModal();
  };

  const buttonClass = "rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 disabled:opacity-50";
  const primaryClass = "rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";

  return (
    <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-extrabold text-slate-900">Client’s Accountant Details</h3>
        {!draft && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} disabled={!token || !!pending} onClick={() => {
              setDraft(accountant);
              setFeedback(null);
            }}>Edit</button>
            <button type="button" className={primaryClass} disabled={!token || !recipient || !!pending} onClick={openEmailDialog}>
              Send Email
            </button>
          </div>
        )}
      </div>
      {draft ? (
        <form onSubmit={save}>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {fields.map(({ name, label, type, maxLength }) => (
              <label key={name} className="min-w-0 text-sm font-semibold text-slate-700">
                {label}{name === "accountantEmail" ? " (optional)" : ""}
                <input
                  name={name}
                  type={type}
                  maxLength={maxLength}
                  required={name !== "accountantEmail"}
                  placeholder={name === "accountantPhone" ? "+61…" : undefined}
                  value={draft[name]}
                  disabled={!!pending}
                  onChange={(event) => setDraft({ ...draft, [name]: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-normal"
                />
              </label>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button type="submit" className={primaryClass} disabled={!!pending}>
              {pending === "PATCH" ? "Saving…" : "Save"}
            </button>
            <button type="button" className={buttonClass} disabled={!!pending} onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <dl className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {fields.map(({ name, label }) => (
            <div key={name} className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <dt className="text-xs font-bold uppercase text-slate-500">{label}</dt>
              <dd className="mt-1 break-words text-sm font-bold text-slate-900">{accountant[name] || "—"}</dd>
            </div>
          ))}
        </dl>
      )}
      {feedback?.method === "PATCH" && (
        <p role={feedback.error ? "alert" : "status"} className={`mt-3 text-sm ${feedback.error ? "text-red-700" : "text-teal-800"}`}>
          {feedback.text}
        </p>
      )}
      <dialog
        ref={emailDialog}
        aria-labelledby={dialogTitleId}
        onCancel={(event) => { if (pending === "POST") event.preventDefault(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl backdrop:bg-slate-950/50"
      >
        <h4 id={dialogTitleId} className="text-lg font-bold text-slate-900">
          {emailFeedback && !emailFeedback.error ? "Email queued" : "Send accountant email"}
        </h4>
        {emailFeedback ? (
          <p role={emailFeedback.error ? "alert" : "status"} className={`mt-2 break-words text-sm ${emailFeedback.error ? "text-red-700" : "text-teal-800"}`}>
            {emailFeedback.text}
          </p>
        ) : (
          <p role="status" className="mt-2 break-words text-sm text-slate-600">
            {pending === "POST" ? "Sending the referral email to " : "Send the referral email to "}
            <strong>{confirmedRecipient}</strong>{pending === "POST" ? "…" : "?"}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            className={buttonClass}
            disabled={pending === "POST"}
            onClick={() => emailDialog.current?.close()}
          >
            {emailFeedback ? "Close" : "Cancel"}
          </button>
          {!emailFeedback && (
            <button
              type="button"
              className={primaryClass}
              disabled={!token || pending === "POST"}
              onClick={() => void submit("POST", { recipient: confirmedRecipient })}
            >
              {pending === "POST" ? "Sending…" : "Send Email"}
            </button>
          )}
        </div>
      </dialog>
    </section>
  );
}
