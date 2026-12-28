
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader from "../../components/layout/AdminHeader";
import { checkClientContacts, createClient } from "../../services/clientService";
import { isValidPhoneNumber, phoneNumberMessage } from "../../utils/phoneNumber";
import useSaveNavigation from "../../utils/useSaveNavigation";

export function invalidClientFields(form, formData) {
  const fields = [
    ["fullName", "Full Name"], ["email", "Email Address"], ["mobileNumber", "Mobile Number"], ["alternateNumber", "Alternate Mobile Number"],
    ["numberOfAdults", "Number of Adults"], ["numberOfChildren", "Number of Children"],
    ["numberOfInfants", "Number of Infants"],
  ];
  return fields.filter(([name]) => {
    const input = form.elements.namedItem(name);
    return !input.checkValidity() || (name === "fullName" && !formData.fullName.trim()) ||
      (name === "mobileNumber" && !isValidPhoneNumber(formData.mobileNumber, true)) ||
      (name === "alternateNumber" && !isValidPhoneNumber(formData.alternateNumber));
  }).map(([, label]) => label);
}

function AddClient() {
  const navigate = useNavigate();
  const finishSave = useSaveNavigation();

  // Get logged-in admin
  const getCurrentUser = () => {
    try {
      return JSON.parse(sessionStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  };

  const currentUser = getCurrentUser();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    mobileNumber: "",
    alternateNumber: "",
    address: "",
    city: "",
    numberOfAdults: 1,
    numberOfChildren: 0,
    numberOfInfants: 0,
    status: "NEW_ENQUIRY",
    specialRequirements: "",
    internalNotes: "",
  });

  const [loading, setLoading] = useState(false);
  const [duplicateContacts, setDuplicateContacts] = useState(null);

  const email = formData.email.trim().toLowerCase();
  const mobileDigits = formData.mobileNumber.replace(/\D/g, "");
  const alternateDigits = formData.alternateNumber.trim();
  const emailError = duplicateContacts?.email === email ? duplicateContacts.errors.email : undefined;

  const [mobileTouched, setMobileTouched] = useState(false);
  const [alternateTouched, setAlternateTouched] = useState(false);
  const mobileFormatError = !formData.mobileNumber.trim()
    ? "Mobile Number is required."
    : !isValidPhoneNumber(formData.mobileNumber, true) && phoneNumberMessage;
  const alternateFormatError = !isValidPhoneNumber(formData.alternateNumber) && phoneNumberMessage;

  const mobileError = (mobileTouched && mobileFormatError) ||
    (duplicateContacts?.mobileDigits === mobileDigits && duplicateContacts.errors.mobileNumber);
  const alternateError = (alternateTouched && alternateFormatError) ||
    (duplicateContacts?.alternateDigits === alternateDigits && duplicateContacts.errors.alternateNumber);

  const handleMobileChange = (event) => {
    const { name, value } = event.target;
    if (/^[0-9]{0,10}$/.test(value)) {
      handleChange(event);
    } else if (name === "mobileNumber") {
      setMobileTouched(true);
    } else {
      setAlternateTouched(true);
    }
  };

  // Handle Input Changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Create Client
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMobileTouched(true);
    setAlternateTouched(true);
    const invalid = invalidClientFields(e.currentTarget, formData);
    if (invalid.length) {
      const otherFields = invalid.filter((field) => field !== "Mobile Number" && field !== "Alternate Mobile Number");
      if (otherFields.length) alert("Please correct the following fields:\n- " + otherFields.join("\n- "));
      return;
    }
    if (emailError || mobileError || alternateError) {
      alert([emailError, mobileError, alternateError].filter(Boolean).join("\n"));
      return;
    }

    const adminId = currentUser?.id || currentUser?._id;

    if (!adminId) {
      alert("Admin session not found. Please login again.");
      navigate("/admin/login");
      return;
    }

    const clientData = {
      ...formData,
      email,
      mobileNumber: formData.mobileNumber.trim(),
      numberOfAdults: Number(formData.numberOfAdults),
      numberOfChildren: Number(formData.numberOfChildren),
      numberOfInfants: Number(formData.numberOfInfants),
      assignedAgent: adminId,
    };

    try {
      setLoading(true);

      await checkClientContacts({ email, mobileNumber: formData.mobileNumber, alternateNumber: alternateDigits });
      const response = await createClient(clientData);

      finishSave("/admin/clients", response.message || "Client created successfully!");
    } catch (error) {
      const errors = error.response?.data?.errors;
      if (error.response?.status === 409 && (errors?.email || errors?.mobileNumber || errors?.alternateNumber)) {
        setDuplicateContacts({ email, mobileDigits, alternateDigits, errors });
        alert([errors.email, errors.mobileNumber, errors.alternateNumber].filter(Boolean).join("\n"));
        return;
      }

      console.error("Create Client Error:", error);

      alert(
        error.response?.data?.message ||
          "Failed to create client. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5! py-2.5! text-base text-slate-900 outline-none transition-colors placeholder:text-slate-500 focus:border-[#063d54] focus:ring-4 focus:ring-[#063d54]/10 sm:text-sm";

  const labelClass =
    "mb-2! block text-sm font-semibold text-slate-800";

  return (
    <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
      <AdminSidebar dashboard />

      <div className="min-w-0 flex-1">
        <AdminHeader dashboard />

        <main className="mx-auto! grid w-full max-w-5xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!">
          {/* Page Heading */}
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#063d54] sm:text-3xl">
                Add New Client
              </h2>

              <p className="mt-1! text-sm leading-6 text-slate-600">
                Enter client details to create a new client record.
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/admin/clients")}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4! py-2.5! text-sm font-semibold text-[#063d54] transition-colors hover:bg-[#E9F6F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54]"
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Back to Clients
            </button>
          </div>

          <form noValidate onSubmit={handleSubmit} className="grid min-w-0 gap-4 sm:gap-5">
            {/* Personal Information */}
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
              <div className="mb-4! border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                  Personal Information
                </h3>

                <p className="mt-1! text-sm leading-6 text-slate-600">
                  Basic contact details of the client.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">

                <div>
                  <label htmlFor="add-client-fullName" className={labelClass}>
                    Full Name <span aria-hidden="true" className="text-red-700">*</span>
                  </label>

                  <input
                    id="add-client-fullName"
                    type="text"
                    name="fullName"
                    value={formData.fullName}
                    onChange={handleChange}
                    placeholder="Enter full name"
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="add-client-email" className={labelClass}>
                    Email Address <span aria-hidden="true" className="text-red-700">*</span>
                  </label>

                  <input
                    id="add-client-email"
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="Enter email address"
                    aria-invalid={emailError ? true : undefined}
                    aria-describedby={emailError ? "add-client-email-error" : undefined}
                    className={inputClass}
                    required
                  />
                  {emailError && (
                    <p id="add-client-email-error" role="alert" className="mt-1 text-sm text-red-700">{emailError}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="add-client-mobileNumber" className={labelClass}>
                    Mobile Number <span aria-hidden="true" className="text-red-700">*</span>
                  </label>

                  <input
                    id="add-client-mobileNumber"
                    type="tel"
                    name="mobileNumber"
                    value={formData.mobileNumber}
                    inputMode="numeric"
                    onChange={handleMobileChange}
                    onBlur={() => setMobileTouched(true)}
                    placeholder="Enter mobile number"
                    aria-invalid={mobileError ? true : undefined}
                    aria-describedby={mobileError ? "add-client-mobile-error" : undefined}
                    className={inputClass}
                    required
                  />
                  {mobileError && (
                    <p id="add-client-mobile-error" role="alert" className="mt-1 text-sm text-red-700">{mobileError}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="add-client-alternateNumber" className={labelClass}>
                    Alternate Mobile Number
                  </label>

                  <input
                    id="add-client-alternateNumber"
                    type="tel"
                    name="alternateNumber"
                    value={formData.alternateNumber}
                    inputMode="numeric"
                    onChange={handleMobileChange}
                    onBlur={() => setAlternateTouched(true)}
                    placeholder="Enter alternate number"
                    aria-invalid={alternateError ? true : undefined}
                    aria-describedby={alternateError ? "add-client-alternate-error" : undefined}
                    className={inputClass}
                  />
                  {alternateError && (
                    <p id="add-client-alternate-error" role="alert" className="mt-1 text-sm text-red-700">{alternateError}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="add-client-city" className={labelClass}>
                    City
                  </label>

                  <input
                    id="add-client-city"
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleChange}
                    placeholder="Enter city"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="add-client-address" className={labelClass}>
                    Address
                  </label>

                  <input
                    id="add-client-address"
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleChange}
                    placeholder="Enter address"
                    className={inputClass}
                  />
                </div>

              </div>
            </section>

            {/* Travel Information */}
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
              <div className="mb-4! border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                  Travel Information
                </h3>

                <p className="mt-1! text-sm leading-6 text-slate-600">
                  Number of travelers included in the enquiry.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">

                <div>
                  <label htmlFor="add-client-numberOfAdults" className={labelClass}>
                    Number of Adults
                  </label>

                  <input
                    id="add-client-numberOfAdults"
                    type="number"
                    name="numberOfAdults"
                    min="0"
                    value={formData.numberOfAdults}
                    onChange={handleChange}
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="add-client-numberOfChildren" className={labelClass}>
                    Number of Children
                  </label>

                  <input
                    id="add-client-numberOfChildren"
                    type="number"
                    name="numberOfChildren"
                    min="0"
                    value={formData.numberOfChildren}
                    onChange={handleChange}
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="add-client-numberOfInfants" className={labelClass}>
                    Number of Infants
                  </label>

                  <input
                    id="add-client-numberOfInfants"
                    type="number"
                    name="numberOfInfants"
                    min="0"
                    value={formData.numberOfInfants}
                    onChange={handleChange}
                    className={inputClass}
                    required
                  />
                </div>

              </div>
            </section>

            {/* Client Assignment */}
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
              <div className="mb-4! border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                  Client Assignment
                </h3>

                <p className="mt-1! text-sm leading-6 text-slate-600">
                  Choose the status for this enquiry.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">

                <div>
                  <label htmlFor="add-client-assignedAdmin" className={labelClass}>
                    Assigned Admin
                  </label>

                  <input
                    id="add-client-assignedAdmin"
                    type="text"
                    value={currentUser.name || "Admin"}
                    readOnly
                    className={`${inputClass} read-only:bg-slate-50`}
                  />

                  <p className="mt-2! text-xs leading-5 text-slate-600">
                    Client will automatically be assigned to the logged-in admin.
                  </p>
                </div>

                <div>
                  <label htmlFor="add-client-status" className={labelClass}>
                    Client Status
                  </label>

                  <select
                    id="add-client-status"
                    name="status"
                    value={formData.status}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="NEW_ENQUIRY">New Enquiry</option>
                    <option value="INTERESTED">Interested</option>
                    <option value="QUOTED">Quoted</option>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>

              </div>
            </section>

            {/* Additional Information */}
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
              <div className="mb-4! border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                  Additional Information
                </h3>

                <p className="mt-1! text-sm leading-6 text-slate-600">
                  Extra requirements and internal remarks.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">

                <div>
                  <label htmlFor="add-client-specialRequirements" className={labelClass}>
                    Special Requirements
                  </label>

                  <textarea
                    id="add-client-specialRequirements"
                    name="specialRequirements"
                    value={formData.specialRequirements}
                    onChange={handleChange}
                    placeholder="Enter special travel requirements..."
                    rows="3"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label htmlFor="add-client-internalNotes" className={labelClass}>
                    Internal Notes
                  </label>

                  <textarea
                    id="add-client-internalNotes"
                    aria-describedby="add-client-notes-hint"
                    name="internalNotes"
                    value={formData.internalNotes}
                    onChange={handleChange}
                    placeholder="Add internal notes (only for admin)..."
                    rows="3"
                    className={inputClass}
                  />

                  <p id="add-client-notes-hint" className="mt-2! text-xs leading-5 text-slate-600">
                    Internal notes are private and should not appear in customer itineraries or PDFs.
                  </p>
                </div>

              </div>
            </section>

            {/* Form Actions */}
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3! sm:flex sm:justify-end sm:p-4!">
              <button
                type="button"
                onClick={() => navigate("/admin/clients")}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-5! py-2.5! text-sm font-semibold text-[#063d54] transition-colors hover:bg-[#E9F6F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54]"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#063d54] px-6! py-2.5! text-sm font-semibold text-white transition-colors hover:bg-[#0d546a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#063d54] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Save size={17} aria-hidden="true" />
                {loading ? "Saving..." : "Save Client"}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}

export default AddClient;
