import { lazy, Suspense, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader from "../../components/layout/AdminHeader";
import { createHotel } from "../../services/hotelService";
import HotelImageFields, { isHotelImageUrl } from "./HotelImageFields";
import { isValidHotelPhoneNumber, hotelPhoneNumberMessage } from "../../utils/phoneNumber";
import useSaveNavigation from "../../utils/useSaveNavigation";

const HotelDescriptionEditor = lazy(() => import("./HotelDescriptionEditor"));

export const hotelCategories = ["Budget", "Standard", "Deluxe", "Luxury"];

const inputClass =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5! py-2.5! text-base text-slate-900 outline-none transition-colors placeholder:text-slate-500 focus:border-[#063d54] focus:ring-4 focus:ring-[#063d54]/10 sm:text-sm";
const labelClass = "mb-2! block text-sm font-semibold text-slate-800";
const contactErrorPrefix = "Contact Number: ";

const fields = [
  { name: "hotelName", label: "Hotel Name", required: true },
  { name: "address", label: "Address", required: true },
  { name: "destinationCity", label: "Destination City" },
  { name: "location", label: "Location", placeholder: "Jaipur, Rajasthan, India" },
  { name: "contactNumber", label: "Contact Number", type: "tel", placeholder: "03-1234-5678 or +81 90 1234 5678" },
  { name: "email", label: "Email", type: "email" },
  { name: "googleMapsUrl", label: "Google Maps URL", type: "url" },
];

export function HotelForm({ hotel, onSave }) {
  const finishSave = useSaveNavigation();
  const [formData, setFormData] = useState(() => ({
    ...Object.fromEntries(fields.map(({ name }) => [name, hotel?.[name] ?? ""])),
    category: hotel?.category ?? "",
    starRating: hotel?.starRating ?? "",
  }));
  const [description, setDescription] = useState(hotel?.description ?? "");
  const [images, setImages] = useState(hotel?.images ?? []);
  const [files, setFiles] = useState([]);
  const [imageUrl, setImageUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const contactError = error.startsWith(contactErrorPrefix) ? error.slice(contactErrorPrefix.length) : "";
  const backPath = hotel ? `/admin/hotels/${hotel._id}` : "/admin/hotels";

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (name === "contactNumber" && isValidHotelPhoneNumber(value)) {
      setError((current) => current.startsWith(contactErrorPrefix) ? "" : current);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const hotelName = formData.hotelName.trim();
    const address = formData.address.trim();
    const googleMapsUrl = formData.googleMapsUrl.trim();
    const pendingUrl = imageUrl.trim();

    if (!hotelName || !address) {
      setError("Enter a hotel name and address.");
      return;
    }

    if (!isValidHotelPhoneNumber(formData.contactNumber)) {
      setError(contactErrorPrefix + hotelPhoneNumberMessage);
      return;
    }

    if ((pendingUrl && !isHotelImageUrl(pendingUrl)) || (googleMapsUrl && !isHotelImageUrl(googleMapsUrl))) {
      setError("Enter valid HTTP or HTTPS URLs for hotel images and Google Maps.");
      return;
    }

    const fieldsToSave = {
      ...formData,
      hotelName,
      address,
      googleMapsUrl,
    };
    const hotelData = new FormData();
    for (const [name, value] of Object.entries(fieldsToSave)) {
      if (name !== "starRating" || value !== "") hotelData.append(name, String(value).trim());
    }
    if (!hotel || description !== hotel.description) hotelData.append("description", description);
    const urls = pendingUrl && !images.includes(pendingUrl) ? [...images, pendingUrl] : images;
    if (!hotel || JSON.stringify(urls) !== JSON.stringify(hotel.images ?? [])) {
      hotelData.append("images", JSON.stringify(urls));
    }
    for (const file of files) hotelData.append("images", file);

    try {
      setSaving(true);
      const response = await onSave(hotelData);
      finishSave("/admin/hotels", response.message || (hotel ? "Hotel updated." : "Hotel created."));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save hotel. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid min-w-0 gap-4 sm:gap-5">
      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
        <h3 className="mb-5! border-b border-slate-200 pb-4! text-lg font-semibold text-[#063d54]">
          Hotel Information
        </h3>

        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          {fields.map(({ name, label, type = "text", required, placeholder }) => (
            <div key={name}>
              <label htmlFor={`hotel-${name}`} className={labelClass}>
                {label} {required && <span aria-hidden="true" className="text-red-700">*</span>}
              </label>
              <input
                id={`hotel-${name}`}
                type={type}
                name={name}
                value={formData[name]}
                onChange={handleChange}
                className={inputClass + " aria-invalid:border-red-500 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-500/15"}
                placeholder={placeholder}
                required={required}
                aria-invalid={name === "contactNumber" && Boolean(contactError) ? true : undefined}
                aria-describedby={name === "contactNumber" && contactError ? "hotel-contact-error" : undefined}
              />
              {name === "contactNumber" && contactError && (
                <p id="hotel-contact-error" role="alert" className="mt-1.5! text-sm text-red-700">{contactError}</p>
              )}
            </div>
          ))}

          <div>
            <label htmlFor="hotel-category" className={labelClass}>Category</label>
            <select id="hotel-category" name="category" value={formData.category} onChange={handleChange} className={inputClass}>
              <option value="">Select category</option>
              {hotelCategories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </div>

          <div>
            <label htmlFor="hotel-rating" className={labelClass}>Star Rating</label>
            <select id="hotel-rating" name="starRating" value={formData.starRating} onChange={handleChange} className={inputClass}>
              <option value="" disabled={Boolean(hotel?.starRating)}>Select rating</option>
              {[1, 2, 3, 4, 5].map((rating) => <option key={rating}>{rating}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <p id="hotel-description-label" className={labelClass}>Description</p>
            <Suspense fallback={<p role="status" className="text-sm text-slate-600">Loading description editor...</p>}>
              <HotelDescriptionEditor description={hotel?.description ?? ""} onChange={setDescription} />
            </Suspense>
          </div>
        </div>
      </section>

      <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!">
        <h3 className="mb-4! text-lg font-semibold text-[#073F52]">Hotel Images</h3>
        <HotelImageFields images={images} setImages={setImages} files={files} setFiles={setFiles} imageUrl={imageUrl} setImageUrl={setImageUrl} />
      </section>

      {error && !contactError && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <Link to={backPath} className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 bg-white px-4! py-2.5! text-sm font-semibold text-[#063d54] hover:bg-[#E9F6F9]">
          Cancel
        </Link>
        <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#063d54] px-4! py-2.5! text-sm font-semibold text-white hover:bg-[#0d546a] disabled:opacity-60">
          <Save size={17} aria-hidden="true" />
          {saving ? "Saving..." : hotel ? "Save Changes" : "Save Hotel"}
        </button>
      </div>
    </form>
  );
}

function AddHotel() {
  return (
    <div className="min-h-dvh bg-[#f3f7f9] lg:flex">
      <AdminSidebar dashboard />
      <div className="min-w-0 flex-1">
        <AdminHeader dashboard />
        <main className="mx-auto! grid w-full max-w-5xl gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8!">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <h2 className="text-2xl font-bold tracking-tight text-[#063d54] sm:text-3xl">Add New Hotel</h2>
            <Link to="/admin/hotels" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4! py-2.5! text-sm font-semibold text-[#063d54] hover:bg-[#E9F6F9]">
              <ArrowLeft size={17} aria-hidden="true" />
              Back to Hotels
            </Link>
          </div>
          <HotelForm onSave={createHotel} />
        </main>
      </div>
    </div>
  );
}

export default AddHotel;
