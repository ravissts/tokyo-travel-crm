import { Fragment, useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Outlet } from "react-router-dom";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader from "../../components/layout/AdminHeader";
import { changePassword, createAdmin, deleteAdmin, getAllAdmins, updateAdmin } from "../../services/userService";

const passwordFields = [
  { name: "currentPassword", label: "Current Password", autoComplete: "current-password" },
  { name: "newPassword", label: "New Password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm New Password", autoComplete: "new-password" },
];

function Settings() {
  return (
    <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
      <AdminSidebar dashboard />
      <div className="min-w-0 flex-1">
        <AdminHeader dashboard />
        <main className="mx-auto! grid w-full max-w-5xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!">
          <h1 className="text-2xl font-bold tracking-tight text-[#063d54] sm:text-3xl">Settings</h1>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function UpdatePassword() {
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    setError("");
    setSuccess("");

    const form = event.currentTarget;
    const { currentPassword, newPassword, confirmPassword } = Object.fromEntries(new FormData(form));
    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Enter all three password fields.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      const { message } = await changePassword({ currentPassword, newPassword });
      form.reset();
      setVisiblePasswords({});
      setSuccess(message);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update password. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="change-password-heading" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
      <h2 id="change-password-heading" className="text-lg font-bold text-[#063d54]">Change Password</h2>
      <form onSubmit={handleSubmit} noValidate className="mt-5! grid max-w-md gap-4">
        <fieldset disabled={saving} className="grid min-w-0 gap-4">
          {passwordFields.map(({ name, label, autoComplete }) => (
            <div key={name}>
              <label htmlFor={name} className="mb-2! block text-sm font-semibold text-slate-800">{label}</label>
              <div className="relative">
                <input
                  id={name}
                  name={name}
                  type={visiblePasswords[name] ? "text" : "password"}
                  autoComplete={autoComplete}
                  aria-describedby={name === "newPassword" ? "new-password-help" : undefined}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white py-2.5! pl-3.5! pr-14! text-base text-slate-900 outline-none transition-colors focus:border-[#063d54] focus:ring-4 focus:ring-[#063d54]/10 sm:text-sm"
                  required
                />
                <button
                  type="button"
                  aria-label={`${visiblePasswords[name] ? "Hide" : "Show"} ${label.toLowerCase()}`}
                  aria-controls={name}
                  onClick={() => setVisiblePasswords((previous) => ({ ...previous, [name]: !previous[name] }))}
                  className="absolute inset-y-1 right-1 grid w-11 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-[#E9F6F9] hover:text-[#063d54] focus-visible:outline-2 focus-visible:outline-[#063d54]"
                >
                  {visiblePasswords[name] ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                </button>
              </div>
              {name === "newPassword" && (
                <p id="new-password-help" className="mt-1! text-sm text-slate-600">Use at least 8 characters.</p>
              )}
            </div>
          ))}
        </fieldset>
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
        {success && <p role="status" className="text-sm font-medium text-emerald-700">{success}</p>}
        <button type="submit" disabled={saving} className="min-h-11 justify-self-start rounded-xl bg-[#063d54] px-4! py-2.5! text-sm font-semibold text-white hover:bg-[#0d546a] disabled:opacity-60">
          {saving ? "Updating Password..." : "Update Password"}
        </button>
      </form>
    </section>
  );
}

const adminFields = [
  { name: "name", label: "Name", type: "text", autoComplete: "name" },
  { name: "email", label: "Email", type: "email", autoComplete: "email" },
  { name: "password", label: "Password", type: "password", autoComplete: "new-password" },
  { name: "confirmPassword", label: "Confirm Password", type: "password", autoComplete: "new-password" },
];

function isValidAdminEmail(email) {
  const [local] = email.split("@", 1);
  return email.length <= 254 && local.length <= 64 && !/^\.|\.\.|\.$/.test(local) &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email);
}

export function AdminManagement() {
  const [visiblePasswords, setVisiblePasswords] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState("");
  const [listVersion, setListVersion] = useState(0);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    setError(null);
    setSuccess("");

    const form = event.currentTarget;
    const { name, email: submittedEmail, password, confirmPassword } = Object.fromEntries(new FormData(form));
    const email = submittedEmail.trim();
    if (!name.trim()) {
      setError({ field: "name", message: "Enter a name." });
      return;
    }
    if (!email) {
      setError({ field: "email", message: "Enter an email address." });
      return;
    }
    if (!isValidAdminEmail(email)) {
      setError({ field: "email", message: "Enter a valid email address." });
      return;
    }
    if (password.length < 8) {
      setError({ field: "password", message: "Password must be at least 8 characters." });
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError({ field: "password", message: "Password must be at most 72 UTF-8 bytes." });
      return;
    }
    if (password !== confirmPassword) {
      setError({ field: "confirmPassword", message: "Passwords do not match." });
      return;
    }

    setSaving(true);
    try {
      const { message } = await createAdmin({ name, email, password });
      form.reset();
      setVisiblePasswords({});
      setSuccess(message);
      setListVersion((version) => version + 1);
    } catch (err) {
      if (err.response?.status === 409) {
        setError({ field: "email", message: "An account already uses this email address." });
      } else {
        setError({ message: err.response?.data?.message || "Failed to create Admin account. Please try again." });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <section aria-labelledby="admin-management-heading" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
        <h2 id="admin-management-heading" className="text-lg font-bold text-[#063d54]">Admin Management</h2>
        <form onSubmit={handleSubmit} noValidate className="mt-5! grid max-w-md gap-4">
          <fieldset disabled={saving} className="grid min-w-0 gap-4">
            {adminFields.map(({ name, label, type, autoComplete }) => {
              const id = `create-admin-${name}`;
              const isPassword = type === "password";
              const visible = visiblePasswords[name];
              const fieldError = error?.field === name ? error.message : "";
              const describedBy = [name === "password" && `${id}-help`, fieldError && `${id}-error`].filter(Boolean).join(" ");

              return (
                <div key={name}>
                  <label htmlFor={id} className="mb-2! block text-sm font-semibold text-slate-800">{label}</label>
                  <div className="relative">
                    <input
                      id={id}
                      name={name}
                      type={visible ? "text" : type}
                      autoComplete={`section-create-admin ${autoComplete}`}
                      aria-invalid={fieldError ? true : undefined}
                      aria-describedby={describedBy || undefined}
                      onChange={() => { if (fieldError) setError(null); }}
                      className={`min-h-12 w-full rounded-xl border border-slate-300 bg-white py-2.5! text-base text-slate-900 outline-none transition-colors focus:border-[#063d54] focus:ring-4 focus:ring-[#063d54]/10 sm:text-sm ${isPassword ? "pl-3.5! pr-14!" : "px-3.5!"}`}
                      required
                    />
                    {isPassword && (
                      <button
                        type="button"
                        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
                        aria-controls={id}
                        onClick={() => setVisiblePasswords((previous) => ({ ...previous, [name]: !previous[name] }))}
                        className="absolute inset-y-1 right-1 grid w-11 cursor-pointer place-items-center rounded-lg text-slate-600 hover:bg-[#E9F6F9] hover:text-[#063d54] focus-visible:outline-2 focus-visible:outline-[#063d54]"
                      >
                        {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
                      </button>
                    )}
                  </div>
                  {name === "password" && (
                    <p id={`${id}-help`} className="mt-1! text-sm text-slate-600">Use at least 8 characters and at most 72 UTF-8 bytes.</p>
                  )}
                  {fieldError && <p id={`${id}-error`} role="alert" className="mt-1! text-sm font-medium text-red-700">{fieldError}</p>}
                </div>
              );
            })}
            <dl className="flex items-center gap-3 text-sm text-slate-800">
              <dt className="font-semibold">Role</dt>
              <dd>ADMIN</dd>
            </dl>
          </fieldset>
          {error && !error.field && <p role="alert" className="text-sm font-medium text-red-700">{error.message}</p>}
          {success && <p role="status" className="text-sm font-medium text-emerald-700">{success}</p>}
          <button type="submit" disabled={saving} className="min-h-11 justify-self-start rounded-xl bg-[#063d54] px-4! py-2.5! text-sm font-semibold text-white hover:bg-[#0d546a] disabled:opacity-60">
            {saving ? "Creating Admin..." : "Create Admin"}
          </button>
        </form>
      </section>
      <AdminAccounts key={listVersion} onUpdated={() => setListVersion((version) => version + 1)} />
    </>
  );
}

function AdminAccounts({ onUpdated }) {
  const [result, setResult] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;

    const loadAdmins = async () => {
      try {
        const { data } = await getAllAdmins();
        if (active) setResult({ admins: data });
      } catch {
        if (active) setResult({ error: "Failed to load Admin accounts. Refresh the page to try again." });
      }
    };

    loadAdmins();
    return () => { active = false; };
  }, []);

  const status = !result ? "Loading Admin accounts..." : result.error || (!result.admins.length && "No Admin accounts found.");

  const handleDelete = async (id, name) => {
    if (deletingId || !window.confirm(`Delete the Admin account for ${name}?`)) return;

    setDeleteError("");
    setDeletingId(id);
    try {
      await deleteAdmin(id);
      onUpdated();
    } catch (err) {
      setDeleteError(err.response?.data?.message || "Failed to delete Admin account. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section aria-labelledby="admin-accounts-heading" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
      <h2 id="admin-accounts-heading" className="text-lg font-bold text-[#063d54]">Admin Accounts</h2>
      {deleteError && <p role="alert" className="mt-3! text-sm font-medium text-red-700">{deleteError}</p>}
      <div className="mt-4! overflow-x-auto rounded-xl border border-slate-200">
        <table aria-labelledby="admin-accounts-heading" className="w-full min-w-[28rem] text-left text-sm">
          <thead className="bg-[#E9F6F9]">
            <tr className="text-xs uppercase tracking-wide text-gray-500">
              {["Name", "Email", "Role", "Actions"].map((label) => (
                <th scope="col" key={label} className="px-3! py-3! font-semibold">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-slate-700">
            {status ? (
              <tr>
                <td colSpan={4} className="px-3! py-4!">
                  <p role={result?.error ? "alert" : "status"} className={result?.error ? "text-red-700" : "text-slate-600"}>{status}</p>
                </td>
              </tr>
            ) : result.admins.map(({ _id, name, email, role }) => (
              <Fragment key={_id ?? email}>
                <tr>
                  <td className="px-3! py-3! font-medium text-slate-900">{name}</td>
                  <td className="px-3! py-3!">{email}</td>
                  <td className="px-3! py-3!">{role}</td>
                  <td className="whitespace-nowrap px-3! py-3!">
                    <button
                      type="button"
                      aria-label={`Edit ${name}`}
                      disabled={!_id || editingId !== null}
                      onClick={() => setEditingId(_id)}
                      className="rounded-lg border border-slate-300 px-3! py-2! font-semibold text-[#063d54] hover:bg-[#E9F6F9] disabled:opacity-60"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${name}`}
                      disabled={!_id || deletingId !== null || editingId !== null}
                      onClick={() => handleDelete(_id, name)}
                      className="ml-2! rounded-lg border border-slate-300 px-3! py-2! font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      {deletingId === _id ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
                {editingId === _id && (
                  <tr>
                    <td colSpan={4} className="bg-slate-50 px-3! py-4!">
                      <EditAdminForm id={_id} name={name} email={email} onCancel={() => setEditingId(null)} onSaved={onUpdated} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function EditAdminForm({ id, name, email, onCancel, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    setError("");
    const { name, email: submittedEmail, password } = Object.fromEntries(new FormData(event.currentTarget));
    const email = submittedEmail.trim();
    if (!name.trim()) {
      setError("Enter a name.");
      return;
    }
    if (!isValidAdminEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password && password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError("Password must be at most 72 UTF-8 bytes.");
      return;
    }

    setSaving(true);
    try {
      await updateAdmin(id, { name, email, password: password || undefined });
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update Admin account. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const initialValues = { name, email };

  return (
    <form aria-labelledby="edit-admin-heading" onSubmit={handleSubmit} noValidate className="grid max-w-md gap-4">
      <h3 id="edit-admin-heading" className="font-semibold text-[#063d54]">Edit Admin</h3>
      <fieldset disabled={saving} className="grid min-w-0 gap-4">
        {adminFields.filter(({ name }) => name !== "confirmPassword").map(({ name, label, type, autoComplete }) => (
          <div key={name}>
            <label htmlFor={`edit-admin-${name}`} className="mb-2! block text-sm font-semibold text-slate-800">
              {name === "password" ? "New Password" : label}
            </label>
            <input
              id={`edit-admin-${name}`}
              name={name}
              type={type}
              defaultValue={initialValues[name]}
              autoComplete={`section-edit-admin ${autoComplete}`}
              aria-describedby={name === "password" ? "edit-admin-password-help" : undefined}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5! py-2.5! text-base text-slate-900 outline-none transition-colors focus:border-[#063d54] focus:ring-4 focus:ring-[#063d54]/10 sm:text-sm"
              required={name !== "password"}
              autoFocus={name === "name"}
            />
            {name === "password" && (
              <p id="edit-admin-password-help" className="mt-1! text-sm text-slate-600">Leave blank to keep the current password.</p>
            )}
          </div>
        ))}
      </fieldset>
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={saving} className="min-h-11 rounded-xl bg-[#063d54] px-4! py-2.5! text-sm font-semibold text-white hover:bg-[#0d546a] disabled:opacity-60">
          {saving ? "Saving..." : "Save Changes"}
        </button>
        <button type="button" disabled={saving} onClick={onCancel} className="min-h-11 rounded-xl border border-slate-300 px-4! py-2.5! text-sm font-semibold text-[#063d54] hover:bg-[#E9F6F9] disabled:opacity-60">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default Settings;
