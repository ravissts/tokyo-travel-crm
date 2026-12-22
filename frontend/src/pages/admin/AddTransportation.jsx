import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

import AdminSidebar from "../../components/layout/AdminSidebar";
import AdminHeader from "../../components/layout/AdminHeader";
import { createTransportation } from "../../services/transportationService";
import { isValidPhoneNumber, phoneInputProps, phoneNumberMessage } from "../../utils/phoneNumber";
import useSaveNavigation from "../../utils/useSaveNavigation";

export const transportationTypes = ["Flight", "Transfer", "Train", "Bus", "Ferry"];
export const bookingStatuses = { PENDING: "Pending", CONFIRMED: "Confirmed", CANCELLED: "Cancelled" };
export const transportationPath = "/admin/transportations";
export const cardClass = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4! shadow-sm sm:p-6!";
export const inputClass = "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3! py-2.5! text-base text-slate-800 outline-none focus:border-[#073F52] focus:ring-2 focus:ring-[#073F52]/15 sm:text-sm";
export const primaryClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#073F52] px-4! py-2.5! text-sm font-semibold text-white hover:bg-[#0d546a] disabled:opacity-60";
export const secondaryClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4! py-2.5! text-sm font-semibold text-[#073F52] hover:bg-[#E9F6F9]";
const labelClass = "mb-2! block text-sm font-semibold text-slate-800";
const transferTypes = ["Pickup", "Drop-off", "Intercity"];
const zones = ["UTC", "Asia/Kolkata", ...(Intl.supportedValuesOf?.("timeZone") ?? [])]
  .filter((zone, index, all) => all.indexOf(zone) === index);

const flightFields = [
  ["airlineName", "Airline Name", "text", true],
  ["flightNumber", "Flight Number", "text", true],
  ["departureAirport", "Departure Airport", "text", true],
  ["arrivalAirport", "Arrival Airport", "text", true],
];

const serviceFields = [
  ["operatorName","Operator Name","text",true],
  ["serviceNumber","Service Number","text",true],
  ["departurePoint","Departure Point","text",true],
  ["arrivalPoint","Arrival Point","text",true],
];

const timingFields = [
  ["departureLocal","Departure Date & Time","datetime-local",true],
  ["departureTimeZone","Departure Time Zone","zone",true],
  ["arrivalLocal","Arrival Date & Time","datetime-local",true],
  ["arrivalTimeZone","Arrival Time Zone","zone",true],
];

const serviceExtraFields = [
  ["seatClassDetails","Seat / Class Details"],
];

const sharedFields = [
  ["passengerNames","Passenger Names","names"],
  ["bookingReference","Booking Reference"],
  ["bookingStatus","Booking Status","status"],
  ["cost","Travel Cost","decimal"],
  ["baggageInformation","Baggage Information","textarea"],
  ["instructions","Important Instructions","textarea"],
];

const transferFields = [
  ["transferType","Transfer Type","transferType",true],
  ["transferDate","Transfer Date","date",true],
  ["pickupTime","Pickup Time","time",true],
  ["pickupLocation","Pickup Location","text",true],
  ["dropOffLocation","Drop-off Location","text",true],
  ["vehicleType","Vehicle Type"],
  ["seatingCapacity","Seating Capacity","integer"],
  ["driverName","Driver Name"],
  ["driverContactNumber","Driver Contact Number","tel"],
  ["estimatedDistance","Estimated Distance (km)","decimal"],
  ["estimatedDuration","Estimated Duration (minutes)","integer"],
  ["bookingReference","Booking Reference"],
  ["cost","Transfer Cost","decimal"],
  ["instructions","Special Instructions","textarea"],
];

export const getTransportationFields = (type) => {
  if (type === "Transfer") return transferFields;
  if (type === "Flight") return flightFields;
  return [...serviceFields, ...timingFields, ...serviceExtraFields, ...sharedFields];
};

export function TransportationPage({ title, children, action, wide = false }) {
  return (
    <div className="min-h-dvh bg-[#F5F7FA] lg:flex">
      <AdminSidebar dashboard />
      <div className="min-w-0 flex-1">
        <AdminHeader dashboard />
        <main className={"mx-auto! grid w-full gap-5 px-4! py-5! sm:gap-6 sm:px-6! sm:py-8! lg:px-8! " + (wide ? "max-w-7xl" : "max-w-5xl")}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-bold tracking-tight text-[#073F52] sm:text-3xl">{title}</h2>
            {action ?? <Link to={transportationPath} className={secondaryClass}><ArrowLeft size={17} aria-hidden="true" /> Back to Transportation</Link>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

function TransportationField({ field, value, onChange }) {
  const [name, label, kind = "text", required] = field;
  const id = "transportation-" + name;
  const options = kind === "transferType" ? transferTypes.map((option) => [option, option])
    : kind === "status" ? Object.entries(bookingStatuses) : null;
  const multiline = kind === "textarea" || kind === "names";
  const numeric = kind === "decimal" || kind === "integer";

  return (
    <div className={multiline ? "sm:col-span-2" : undefined}>
      <label htmlFor={id} className={labelClass}>{label}{required && <span aria-hidden="true" className="text-red-700"> *</span>}</label>
      {options ? (
        <select id={id} value={value} onChange={onChange} required={required} className={inputClass}>
          {kind === "transferType" && <option value="">Select transfer type</option>}
          {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      ) : multiline ? (
        <textarea id={id} value={value} onChange={onChange} rows={3} placeholder={kind === "names" ? "Enter one passenger name per line" : undefined} className={inputClass} />
      ) : (
        <input id={id} value={value} required={required} className={inputClass}
          {...(kind === "tel" ? phoneInputProps(onChange) : { onChange })}
          type={numeric ? "number" : kind === "zone" ? "text" : kind}
          min={numeric ? 0 : undefined} step={kind === "decimal" ? "any" : numeric ? "1" : undefined}
          list={kind === "zone" ? "transportation-time-zones" : undefined}
          placeholder={kind === "zone" ? "e.g. Asia/Tokyo" : undefined} />
      )}
    </div>
  );
}

export function TransportationForm({ transportation, onSave }) {
  const finishSave = useSaveNavigation();
  const [type, setType] = useState(transportation?.type ?? "Flight");
  const [drafts, setDrafts] = useState(() => {
    if (!transportation) return {};
    const { type, details } = transportation;
    if (type === "Flight") return { Flight: details };
    return { [type]: { ...details, passengerNames: details.passengerNames?.join("\n") ?? "" } };
  });
  const [isActive, setIsActive] = useState(transportation?.isActive ?? true);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [fileError, setFileError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fields = getTransportationFields(type);
  const draft = drafts[type] ?? {};
  const backPath = transportation ? transportationPath + "/" + transportation._id : transportationPath;

  useEffect(() => {
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const setField = (name, value) => {
    setDrafts((current) => ({ ...current, [type]: { ...current[type], [name]: value } }));
  };

  const chooseFile = (event) => {
    const selected = event.target.files[0];
    event.target.value = "";
    if (!selected) return;
    if (!selected.type.startsWith("image/") || selected.size > 5 * 1024 * 1024) {
      setFileError("Select an image file up to 5 MB.");
      return;
    }
    setFileError("");
    setFile(selected);
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (type === "Transfer" && !isValidPhoneNumber(draft.driverContactNumber)) {
      setError("Driver Contact Number: " + phoneNumberMessage);
      return;
    }

    const details = {};
    for (const [name, , kind] of fields) {
      const value = draft[name] ?? "";
      if (kind === "names") details[name] = value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
      else if (kind === "decimal" || kind === "integer") details[name] = value === "" ? null : Number(value);
      else if (kind === "status") details[name] = value || "PENDING";
      else details[name] = String(value).trim();
    }

    if (type === "Transfer") {
      details.vehicleImage = draft.vehicleImage?.trim() ?? "";
      if (details.vehicleImage && (!/^https?:\/\//i.test(details.vehicleImage) || !URL.canParse(details.vehicleImage))) {
        setError("Enter a valid HTTP or HTTPS vehicle image URL.");
        return;
      }
    }

    let body = type === "Flight" ? { type, details } : { type, details, isActive };
    if (type === "Transfer" && file) {
      body = new FormData();
      body.append("type", type);
      body.append("details", JSON.stringify(details));
      body.append("isActive", String(isActive));
      body.append("vehicleImage", file);
    }

    try {
      setSaving(true);
      await onSave(body);
      finishSave(transportationPath, transportation ? "Transportation updated." : "Transportation created.");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save transportation. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const imageUrl = draft.vehicleImage?.trim();
  const currentImage = file ? preview : imageUrl && /^https?:\/\//i.test(imageUrl) && URL.canParse(imageUrl) ? imageUrl : "";

  return (
    <form onSubmit={submit} className="grid min-w-0 gap-4 sm:gap-5">
      <section className={cardClass}>
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          <div>
            <label htmlFor="transportation-type" className={labelClass}>Transportation Type</label>
            <select id="transportation-type" value={type} onChange={(event) => setType(event.target.value)} className={inputClass}>
              {transportationTypes.map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
          {type !== "Flight" && (
            <div>
              <label htmlFor="transportation-active" className={labelClass}>Active Status</label>
              <select id="transportation-active" value={String(isActive)} onChange={(event) => setIsActive(event.target.value === "true")} className={inputClass}>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          )}
        </div>
      </section>

      <section className={cardClass}>
        <h3 className="mb-4! text-lg font-semibold text-[#073F52]">{type} Information</h3>
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          {fields.map((field) => <TransportationField key={field[0]} field={field} value={draft[field[0]] ?? (field[2] === "status" ? "PENDING" : "")} onChange={(event) => setField(field[0], event.target.value)} />)}
        </div>
        {type !== "Transfer" && type !== "Flight" && <datalist id="transportation-time-zones">{zones.map((zone) => <option key={zone} value={zone} />)}</datalist>}
      </section>

      {type === "Transfer" && (
        <section className={cardClass}>
          <h3 className="mb-4! text-lg font-semibold text-[#073F52]">Vehicle Image</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vehicle-image-url" className={labelClass}>Image URL</label>
              <input id="vehicle-image-url" type="url" placeholder="https://" value={draft.vehicleImage ?? ""} onChange={(event) => setField("vehicleImage", event.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="vehicle-image-file" className={labelClass}>Upload image</label>
              <input id="vehicle-image-file" type="file" accept="image/*" onChange={chooseFile} aria-describedby="vehicle-image-help" className="w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#E9F6F9] file:px-3 file:py-2 file:font-semibold file:text-[#073F52]" />
              <p id="vehicle-image-help" className="mt-1! text-sm text-slate-600">Up to 5 MB. An uploaded file replaces the image URL.</p>
            </div>
          </div>
          {fileError && <p role="alert" className="mt-2! text-sm text-red-700">{fileError}</p>}
          {currentImage && <img src={currentImage} alt="Vehicle preview" className="mt-4! aspect-video w-full max-w-64 rounded-xl bg-slate-100 object-cover" />}
          {(file || imageUrl) && (
            <button type="button" className="min-h-10 text-sm font-semibold text-red-700 hover:underline" onClick={() => {
              if (file) { setFile(null); setPreview(""); }
              else setField("vehicleImage", "");
            }}>{file ? "Remove selected file" : "Remove image"}</button>
          )}
        </section>
      )}

      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <Link to={backPath} className={secondaryClass}>Cancel</Link>
        <button type="submit" disabled={saving} className={primaryClass}><Save size={17} aria-hidden="true" /> {saving ? "Saving..." : "Save Transportation"}</button>
      </div>
    </form>
  );
}

export default function AddTransportation() {
  return (
    <TransportationPage title="Add Transportation">
      <TransportationForm onSave={createTransportation} />
    </TransportationPage>
  );
}
