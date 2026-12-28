
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  User,
  Save,
  X,
  Users,
  MapPin,
  FileText,
  Image as ImageIcon,
  Map,
  Trash2,
} from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader from "../../components/layout/AdminHeader";

import {
  getClientById,
  updateClient,
} from "../../services/clientService";
import { getItineraries } from "../../services/itineraryService";
import { isValidPhoneNumber, phoneNumberMessage } from "../../utils/phoneNumber";
import useSaveNavigation from "../../utils/useSaveNavigation";

const itineraryName = (itinerary) => itinerary.itineraryName || itinerary.title || "Untitled itinerary";
const masterId = (itinerary) => itinerary.masterItineraryId ?? itinerary._id;

function EditClient() {
  const navigate = useNavigate();
  const finishSave = useSaveNavigation();
  const { id } = useParams();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [originalItineraries, setOriginalItineraries] = useState([]);
  const [assignedItineraries, setAssignedItineraries] = useState([]);
  const [itineraryOptions, setItineraryOptions] = useState(null);
  const [itineraryError, setItineraryError] = useState("");
  const [itineraryRetry, setItineraryRetry] = useState(0);
  const [notesEdited, setNotesEdited] = useState(false);
  const [heroImageUrls, setHeroImageUrls] = useState([]);
  const [newHeroImages, setNewHeroImages] = useState([]);
  const [removeHeroImage, setRemoveHeroImage] = useState(false);
  const [heroImageError, setHeroImageError] = useState("");

  const heroPreviewUrls = useRef([]);
  const heroPreviews = [
    ...(removeHeroImage ? [] : heroImageUrls),
    ...newHeroImages.map(({ preview }) => preview),
  ];

  useEffect(() => () => {
    heroPreviewUrls.current.forEach((preview) => URL.revokeObjectURL(preview));
    heroPreviewUrls.current = [];
  }, [id]);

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
    assignedAgent: "",
    status: "NEW_ENQUIRY",
    specialRequirements: "",
    internalNotes: "",
  });

  // Fetch Existing Client
  useEffect(() => {
    let active = true;
    const fetchClient = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await getClientById(id);
        if (!active) return;

        const client =
          response.client ||
          response.data?.client ||
          response.data;

        if (!client) {
          throw new Error("Client details not found.");
        }

        const itineraries = client.itineraries ?? [];
        setOriginalItineraries(itineraries);
        setAssignedItineraries(itineraries);
        setNotesEdited(false);
        setHeroImageUrls(client.heroImageUrls?.length ? client.heroImageUrls : [client.heroImageUrl].filter(Boolean));
        setNewHeroImages([]);
        setRemoveHeroImage(false);
        setHeroImageError("");

        setFormData({
          fullName: client.fullName || "",
          email: client.email || "",
          mobileNumber: client.mobileNumber || "",
          alternateNumber: client.alternateNumber || "",
          address: client.address || "",
          city: client.city || "",
          numberOfAdults: client.numberOfAdults ?? 1,
          numberOfChildren: client.numberOfChildren ?? 0,
          numberOfInfants: client.numberOfInfants ?? 0,
          assignedAgent:
            client.assignedAgent?._id ||
            client.assignedAgent ||
            "",
          status: client.status || "NEW_ENQUIRY",
          specialRequirements: client.specialRequirements || "",
          internalNotes: client.internalNotes || "",
        });
      } catch (err) {
        if (!active) return;
        console.error("Fetch Client Error:", err);

        setError(
          err.response?.data?.message ||
          err.message ||
          "Failed to load client details."
        );
      } finally {
        if (active) setLoading(false);
      }
    };

    if (id) {
      fetchClient();
    }
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    let active = true;
    getItineraries().then(({ data }) => {
      if (active) setItineraryOptions(data ?? []);
    }).catch((requestError) => {
      if (active) setItineraryError(requestError.response?.data?.message || "Unable to load itineraries.");
    });
    return () => { active = false; };
  }, [itineraryRetry]);

  const [mobileTouched, setMobileTouched] = useState(false);
  const [alternateTouched, setAlternateTouched] = useState(false);
  const mobileFormatError = !formData.mobileNumber.trim()
    ? "Mobile Number is required."
    : !isValidPhoneNumber(formData.mobileNumber, true) && phoneNumberMessage;
  const alternateFormatError = !isValidPhoneNumber(formData.alternateNumber) && phoneNumberMessage;

  const handleMobileChange = (event) => {
    const { name, value } = event.target;
    if (/^[0-9]{0,10}$/.test(value) || (formData[name].length > 10 && value.length < formData[name].length)) {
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
    if (name === "internalNotes") setNotesEdited(true);

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Update Client
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMobileTouched(true);
    setAlternateTouched(true);

    if (mobileFormatError || alternateFormatError) return;

    try {
      setSaving(true);

      const clientData = {
        ...formData,
        numberOfAdults: Number(formData.numberOfAdults),
        numberOfChildren: Number(formData.numberOfChildren),
        numberOfInfants: Number(formData.numberOfInfants),
      };

      if (!clientData.assignedAgent) {
        delete clientData.assignedAgent;
      }
      if (!notesEdited) delete clientData.internalNotes;

      const assigned = new Set(assignedItineraries.map(masterId));
      const original = new Set(originalItineraries.map(masterId));
      const add = [...assigned].filter((id) => !original.has(id));
      const remove = [...original].filter((id) => !assigned.has(id));
      if (add.length || remove.length) clientData.itineraryChanges = { add, remove };

      let payload = clientData;
      if (removeHeroImage) clientData.removeHeroImage = true;
      if (newHeroImages.length) {
        payload = new FormData();
        payload.append("clientData", JSON.stringify(clientData));
        newHeroImages.forEach(({ file }) => payload.append("heroImage", file));
      }

      const response = await updateClient(id, payload);

      finishSave("/admin/clients", response.message || "Client updated successfully!");
    } catch (err) {
      console.error("Update Client Error:", err);

      const errors = err.response?.data?.errors;
      const contactErrors = [errors?.email, errors?.mobileNumber, errors?.alternateNumber].filter(Boolean);
      alert(
        contactErrors.join("\n") || err.response?.data?.message ||
        "Failed to update client. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5! py-2.5! text-base text-slate-900 outline-none transition-colors placeholder:text-slate-500 focus:border-[#063d54] focus:ring-4 focus:ring-[#063d54]/10 sm:text-sm";

  const labelClass =
    "mb-2! block text-sm font-semibold text-slate-800";

  const handleHeroImageChange = (event) => {
    const files = Array.from(event.currentTarget.files);
    event.currentTarget.value = "";
    if (!files.length) return;
    if (heroPreviews.length + files.length > 10) {
      setHeroImageError("You can add up to 10 hero images in total.");
      return;
    }
    if (files.some((file) => !/^image\/(jpeg|png|webp|gif)$/.test(file.type) || file.size > 5 * 1024 * 1024)) {
      setHeroImageError("Choose JPEG, PNG, WebP, or GIF images up to 5 MB each.");
      return;
    }
    setHeroImageError("");
    const pending = files.map((file) => ({ file, preview: URL.createObjectURL(file) }));
    heroPreviewUrls.current.push(...pending.map(({ preview }) => preview));
    setNewHeroImages((current) => [...current, ...pending]);
  };

  return (
    <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
      <AdminSidebar dashboard />

      <div className="min-w-0 flex-1">
        <AdminHeader dashboard />

        <main className="mx-auto! grid w-full max-w-5xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!">

          {/* Page Header */}
          <div>
            <button
              type="button"
              onClick={() => navigate(`/admin/clients/${id}`)}
              className="mb-3! inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold text-[#063d54] underline-offset-4 hover:underline"
            >
              <ArrowLeft size={17} aria-hidden="true" />
              Back to Client Details
            </button>

            <h2 className="text-2xl font-bold tracking-tight text-[#063d54] sm:text-3xl">
              Edit Client
            </h2>

            <p className="mt-1! text-sm leading-6 text-slate-600">
              Update client information and travel details.
            </p>
          </div>

          {loading ? (
            <div role="status" className="rounded-2xl border border-slate-200 bg-white px-4! py-10! text-center text-sm text-slate-600 shadow-sm">
              Loading client details...
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-4! py-10! text-center shadow-sm">
              <p role="alert" className="wrap-anywhere text-sm text-red-700">{error}</p>

              <button
                type="button"
                onClick={() => navigate("/admin/clients")}
                className="mt-3! min-h-11 text-sm font-semibold text-[#063d54] underline underline-offset-4"
              >
                Back to Clients
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid min-w-0 gap-4 sm:gap-5">

              {/* Personal Information */}
              <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
                <div className="mb-4! flex items-center gap-3 border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E9F6F9] text-[#063d54]">
                    <User size={20} aria-hidden="true" />
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                      Personal Information
                    </h3>
                    <p className="text-sm leading-5 text-slate-600">
                      Update the client's basic details
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                  <div>
                    <label htmlFor="edit-client-fullName" className={labelClass}>Full Name *</label>
                    <input
                      id="edit-client-fullName"
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      className={inputClass}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-client-email" className={labelClass}>Email Address *</label>
                    <input
                      id="edit-client-email"
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      className={inputClass}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-client-mobileNumber" className={labelClass}>Mobile Number *</label>
                    <input
                      id="edit-client-mobileNumber"
                      type="tel"
                      name="mobileNumber"
                      value={formData.mobileNumber}
                      inputMode="numeric"
                      onChange={handleMobileChange}
                      onBlur={() => setMobileTouched(true)}
                      aria-invalid={mobileTouched && mobileFormatError ? true : undefined}
                      aria-describedby={mobileTouched && mobileFormatError ? "edit-client-mobile-error" : undefined}
                      className={inputClass}
                      aria-required="true"
                    />
                    {mobileTouched && mobileFormatError && (
                      <p id="edit-client-mobile-error" role="alert" className="mt-1 text-sm text-red-700">{mobileFormatError}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="edit-client-alternateNumber" className={labelClass}>Alternate Number</label>
                    <input
                      id="edit-client-alternateNumber"
                      type="tel"
                      name="alternateNumber"
                      value={formData.alternateNumber}
                      inputMode="numeric"
                      onChange={handleMobileChange}
                      onBlur={() => setAlternateTouched(true)}
                      aria-invalid={alternateTouched && alternateFormatError ? true : undefined}
                      aria-describedby={alternateTouched && alternateFormatError ? "edit-client-alternate-error" : undefined}
                      className={inputClass}
                    />
                    {alternateTouched && alternateFormatError && (
                      <p id="edit-client-alternate-error" role="alert" className="mt-1 text-sm text-red-700">{alternateFormatError}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="edit-client-city" className={labelClass}>City</label>
                    <input
                      id="edit-client-city"
                      type="text"
                      name="city"
                      value={formData.city}
                      onChange={handleChange}
                      placeholder="Enter city"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-client-address" className={labelClass}>Address</label>
                    <input
                      id="edit-client-address"
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      className={inputClass}
                    />
                  </div>
                </div>
              </section>

              {/* Travel Information */}
              <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
                <div className="mb-4! flex items-center gap-3 border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#FFB539]/20 text-[#063d54]">
                    <Users size={20} aria-hidden="true" />
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                      Travel Information
                    </h3>
                    <p className="text-sm leading-5 text-slate-600">
                      Update traveller counts
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
                  {[
                    ["numberOfAdults", "Adults"],
                    ["numberOfChildren", "Children"],
                    ["numberOfInfants", "Infants"],
                  ].map(([name, label]) => (
                    <div key={name}>
                      <label htmlFor={`edit-client-${name}`} className={labelClass}>
                        {label} *
                      </label>

                      <input
                        id={`edit-client-${name}`}
                        type="number"
                        name={name}
                        min="0"
                        value={formData[name]}
                        onChange={handleChange}
                        className={inputClass}
                        required
                      />
                    </div>
                  ))}
                </div>
              </section>

              {/* Assignment Information */}
              <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
                <div className="mb-4! flex items-center gap-3 border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E9F6F9] text-[#063d54]">
                    <MapPin size={20} aria-hidden="true" />
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                      Client Assignment
                    </h3>
                    <p className="text-sm leading-5 text-slate-600">
                      View assigned admin and update client status
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                  <div>
                    <label htmlFor="edit-client-assignedAgent" className={labelClass}>
                      Assigned Agent
                    </label>

                    <input
                      id="edit-client-assignedAgent"
                      type="text"
                      value="Assigned Admin"
                      readOnly
                      className={`${inputClass} read-only:bg-slate-50`}
                    />

                    <p className="mt-2! text-xs leading-5 text-slate-600">
                      Client remains assigned to the existing admin.
                    </p>
                  </div>

                  <div>
                    <label htmlFor="edit-client-status" className={labelClass}>
                      Client Status *
                    </label>

                    <select
                      id="edit-client-status"
                      name="status"
                      value={formData.status}
                      onChange={handleChange}
                      className={inputClass}
                      required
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

              <section aria-labelledby="edit-client-itineraries-title" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
                <div className="mb-4! flex items-center gap-3 border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E9F6F9] text-[#063d54]">
                    <Map size={20} aria-hidden="true" />
                  </div>
                  <h3 id="edit-client-itineraries-title" className="text-lg font-semibold tracking-tight text-[#063d54]">Assigned Itineraries</h3>
                </div>

                {assignedItineraries.length ? (
                  <ul className="mb-4! grid gap-2">
                    {assignedItineraries.map((itinerary) => {
                      const pending = !originalItineraries.some((item) => masterId(item) === masterId(itinerary));
                      const assignmentHint = pending ? "Select Update Client to save this assignment." :
                        itinerary.unavailable ? "The source itinerary is unavailable." : "";
                      return (
                        <li key={masterId(itinerary)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 px-3! py-2!">
                          <div className="min-w-0">
                            <span className="wrap-anywhere text-sm text-slate-800">{itineraryName(itinerary)}</span>
                            {assignmentHint && <p className="text-xs text-slate-600">{assignmentHint}</p>}
                          </div>
                          <div className="flex items-center gap-1">
                            <button type="button" disabled={saving} aria-label={"Remove " + itineraryName(itinerary)}
                              onClick={() => setAssignedItineraries((current) => current.filter((item) => masterId(item) !== masterId(itinerary)))}
                              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2! text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">
                              <Trash2 size={15} aria-hidden="true" /> Remove
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="mb-4! text-sm text-slate-600">No itineraries assigned.</p>}

                <div className="min-w-0 sm:max-w-sm">
                  <label htmlFor="edit-client-add-itinerary" className={labelClass}>Add Itinerary</label>
                  <select id="edit-client-add-itinerary" className={inputClass} value="" disabled={saving || !itineraryOptions?.length}
                    onChange={(event) => {
                      const itinerary = itineraryOptions.find(({ _id }) => _id === event.target.value);
                      if (itinerary) {
                        const existing = originalItineraries.find((item) => masterId(item) === itinerary._id);
                        setAssignedItineraries((current) => current.some((item) => masterId(item) === itinerary._id) ? current : [...current, existing ?? itinerary]);
                      }
                    }}>
                    <option value="">{itineraryOptions ? "Select an itinerary" : itineraryError ? "Itineraries unavailable" : "Loading itineraries..."}</option>
                    {itineraryOptions?.map((itinerary) => (
                      <option key={itinerary._id} value={itinerary._id} disabled={assignedItineraries.some((item) => masterId(item) === itinerary._id)}>
                        {itineraryName(itinerary)}
                      </option>
                    ))}
                  </select>
                  {itineraryOptions?.length === 0 && <p role="status" className="mt-2! text-xs text-slate-600">No itineraries available.</p>}
                  {itineraryError && (
                    <div className="mt-2! flex items-center gap-2 text-xs">
                      <p role="alert" className="text-red-700">{itineraryError}</p>
                      <button type="button" className="font-semibold text-[#063d54] underline" onClick={() => {
                        setItineraryError("");
                        setItineraryRetry((value) => value + 1);
                      }}>Try Again</button>
                    </div>
                  )}
                </div>
              </section>

              <section aria-labelledby="edit-client-hero-title" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
                <div className="mb-4! flex items-center gap-3 border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#E9F6F9] text-[#063d54]">
                    <ImageIcon size={20} aria-hidden="true" />
                  </div>
                  <h3 id="edit-client-hero-title" className="text-lg font-semibold tracking-tight text-[#063d54]">Hero Section Image</h3>
                </div>
                {heroPreviews.length > 0 && (
                  <div className={`mb-3! grid max-w-md gap-2 ${heroPreviews.length > 1 ? "grid-cols-2" : ""}`}>
                    {heroPreviews.map((preview, index) => (
                      <img key={`${preview}-${index}`} src={preview} alt={`Client hero image preview ${index + 1}`} className="aspect-video w-full rounded-xl border border-slate-200 object-cover" />
                    ))}
                  </div>
                )}
                <div className="max-w-md">
                  <label htmlFor="edit-client-hero-image" className={labelClass}>
                    Add hero images
                  </label>
                  <input
                    id="edit-client-hero-image"
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    aria-describedby="edit-client-hero-hint"
                    onChange={handleHeroImageChange}
                    disabled={saving}
                    className={inputClass}
                  />
                  <p id="edit-client-hero-hint" className="mt-2! text-xs leading-5 text-slate-600">
                    Add photos one at a time or together (JPEG, PNG, WebP, or GIF, up to 5 MB each). {heroPreviews.length} of 10 photos. Select Update Client to save.
                  </p>
                  {heroImageError && <p role="alert" className="mt-2! text-sm text-red-700">{heroImageError}</p>}
                  {heroPreviews.length > 0 && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        heroPreviewUrls.current.forEach((preview) => URL.revokeObjectURL(preview));
                        heroPreviewUrls.current = [];
                        setNewHeroImages([]);
                        setRemoveHeroImage(heroImageUrls.length > 0);
                        setHeroImageError("");
                      }}
                      className="mt-2! inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2! text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={15} aria-hidden="true" /> Remove all hero images
                    </button>
                  )}
                </div>
              </section>

              {/* Additional Information */}
              <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
                <div className="mb-4! flex items-center gap-3 border-b border-slate-200 pb-3! sm:mb-5! sm:pb-4!">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#FFB539]/20 text-[#063d54]">
                    <FileText size={20} aria-hidden="true" />
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-[#063d54]">
                      Additional Information
                    </h3>
                    <p className="text-sm leading-5 text-slate-600">
                      Update requirements and private notes
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                  <div>
                    <label htmlFor="edit-client-specialRequirements" className={labelClass}>
                      Special Requirements
                    </label>

                    <textarea
                      id="edit-client-specialRequirements"
                      name="specialRequirements"
                      value={formData.specialRequirements}
                      onChange={handleChange}
                      rows="3"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-client-internalNotes" className={labelClass}>
                      Internal Notes
                    </label>

                    <textarea
                      id="edit-client-internalNotes"
                      aria-describedby="edit-client-notes-hint"
                      name="internalNotes"
                      value={formData.internalNotes}
                      onChange={handleChange}
                      rows="3"
                      placeholder="Private notes for admin and team..."
                      className={inputClass}
                    />

                    <p id="edit-client-notes-hint" className="mt-2! text-xs leading-5 text-slate-600">
                      Internal notes are private and must not appear on
                      customer itineraries or PDFs.
                    </p>
                  </div>
                </div>
              </section>

              {/* Form Actions */}
              <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-3! sm:flex sm:justify-end sm:p-4!">
                <button
                  type="button"
                  onClick={() => navigate(`/admin/clients/${id}`)}
                  disabled={saving}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5! py-2.5! text-sm font-semibold text-[#063d54] transition-colors hover:bg-[#E9F6F9] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X size={17} aria-hidden="true" />
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#063d54] px-6! py-2.5! text-sm font-semibold text-white transition-colors hover:bg-[#0d546a] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save size={17} aria-hidden="true" />
                  {saving ? "Updating..." : "Update Client"}
                </button>
              </div>
            </form>
          )}

        </main>
      </div>
    </div>
  );
}

export default EditClient;
