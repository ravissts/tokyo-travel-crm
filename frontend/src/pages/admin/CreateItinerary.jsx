import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";

import AdminHeader from "../../components/layout/AdminHeader";
import AdminSidebar from "../../components/layout/AdminSidebar";
import PackageDetails from "./PackageDetails";
import { createItinerary, getItineraryById, updateItinerary } from "../../services/itineraryService";
import { getClientItinerary, updateClientItinerary } from "../../services/clientService";
import useSaveNavigation from "../../utils/useSaveNavigation";
import ItineraryAccommodation from "./itinerary/ItineraryAccommodation";
import ItineraryFlights from "./itinerary/ItineraryFlights";
import ItineraryGeneralFields from "./itinerary/ItineraryGeneralFields";
import ItineraryDayBuilder from "./itinerary/ItineraryDayBuilder";
import { mealTypes } from "./itinerary/ItineraryDayCard";
import { buttonClass, cardClass, Field, isImageUrl, maxImageFiles, primaryClass, RichDescription } from "./itinerary/ItineraryFields";

const packageFields = [["inclusions", "Inclusions"], ["exclusions", "Exclusions"], ["importantPoints", "Important Points"]];
export const assignedPackageDetails = (record) => record.customPackageDetails ??
  (packageFields.some(([field]) => record[field]) ? record : undefined);

const dateText = (value) => value?.slice(0, 10) ?? "";
const dayMs = 86_400_000;
const dateTime = (value) => Date.parse(value + "T00:00:00.000Z");
const rangeDays = (startDate, endDate) => (dateTime(endDate) - dateTime(startDate)) / dayMs + 1;
const dateAt = (startDate, index) => new Date(dateTime(startDate) + index * dayMs).toISOString().slice(0, 10);
const emptyDay = () => ({
  key: crypto.randomUUID(), dayTitle: "", description: "", transferType: "", meal: "", remarks: "", images: [],
});
const imageUrls = (images, cover, gallery = []) =>
  (images ?? [cover, ...(gallery ?? []).map((image) => image?.url)]).filter(isImageUrl);

const savedMeal = (day) => day.meal ?? mealTypes.filter(([key]) =>
  day.meals?.[key.toLowerCase()] === true || day.mealEntries?.some(({ mealType }) => mealType === key)
).map(([, label]) => label).join(", ");

const savedDateRange = (record, inferDateRange) => {
  const startDate = dateText(record?.startDate);
  const endDate = dateText(record?.endDate);
  const days = record?.days ?? [];
  if (!inferDateRange || startDate || endDate || !days.length) return { startDate, endDate };

  const first = dateText(days[0].date);
  const last = dateText(days.at(-1).date);
  if (rangeDays(first, last) === days.length &&
      days.every((day, index) => dateText(day.date) === dateAt(first, index))) {
    return { startDate: first, endDate: last };
  }
  return { startDate, endDate };
};

const hydrate = (record, inferDateRange) => ({
  itineraryName: record?.itineraryName ?? record?.title ?? "",
  destination: record?.destination ?? [
    ...(record?.destinations?.cities ?? []),
    ...(record?.destinations?.countries ?? []),
  ].join(", "),
  tourDescription: record?.tourDescription ?? record?.overview ?? "",
  ...savedDateRange(record, inferDateRange),
  hotelId: record?.hotelId ?? "",
  hotelNights: Object.fromEntries((record?.hotelNights ?? []).map((night) => [night.date, night])),
  ...Object.fromEntries(packageFields.map(([field]) => [field, record?.[field] ?? ""])),
  days: (record?.days ?? []).map((day, index) => ({
    key: crypto.randomUUID(),
    previousDayNumber: index + 1,
    date: dateText(day.date),
    dayTitle: day.dayTitle ?? day.title ?? "",
    description: day.description ?? "",
    transferType: day.transferType ?? "",
    meal: savedMeal(day),
    remarks: day.remarks ?? day.notes ?? "",
    images: imageUrls(day.images, day.coverImage, day.galleryImages),
  })),
});

function changesOnlyFocusedDay(form, saved, focusedDay) {
  const { days, ...fields } = form;
  const { days: savedDays, ...savedFields } = hydrate(saved);
  // The day table also opens the full editor. Stay only for edits to the selected day itself.
  if (days.length !== savedDays.length || days.some((day, index) => day.previousDayNumber !== index + 1) ||
      JSON.stringify(fields) !== JSON.stringify(savedFields)) return false;

  const changedDays = days.flatMap(({ key, files, ...day }, index) => {
    const { key: savedKey, ...savedDay } = savedDays[index];
    return files?.length || JSON.stringify(day) !== JSON.stringify(savedDay) ? [index + 1] : [];
  });
  return changedDays.length === 1 && changedDays[0] === focusedDay;
}

const requestBody = (form, saved, fileCount, versionField, includePackageDetails, showDateRange, hotelNights) => {
  const { itineraryName, destination, tourDescription } = form;
  const fields = { itineraryName: itineraryName.trim(), destination: destination.trim(), tourDescription };
  if (form.hotelId !== (saved?.hotelId ?? "")) fields.hotelId = form.hotelId;
  if (showDateRange && (form.startDate || form.endDate || saved?.startDate || saved?.endDate)) {
    fields.startDate = form.startDate;
    fields.endDate = form.endDate;
  }
  if (includePackageDetails) {
    for (const [field] of packageFields) {
      if (!saved || form[field] !== (saved[field] ?? "")) fields[field] = form[field];
    }
  }
  const days = form.days.map(({ key, files, ...day }, index) => ({ ...day, dayNumber: index + 1 }));
  const version = saved?.[versionField];
  const nights = hotelNights !== undefined && (saved?.hotelId || JSON.stringify(hotelNights) !== JSON.stringify(saved?.hotelNights ?? []))
    ? hotelNights : undefined;
  if (!fileCount) return { ...fields, days, [versionField]: version, ...(nights === undefined ? {} : { hotelNights: nights }) };

  const multipart = new FormData();
  Object.entries(fields).forEach(([name, value]) => multipart.append(name, value));
  multipart.append("days", JSON.stringify(days));
  if (nights !== undefined) multipart.append("hotelNights", JSON.stringify(nights));
  if (version !== undefined) multipart.append(versionField, JSON.stringify(version));
  form.days.forEach(({ files }, index) => {
    files?.forEach((file) => multipart.append("days[" + (index + 1) + "][images]", file));
  });
  return multipart;
};

export function ItineraryForm({ initial, notice, focusedDay, clientId, assignmentId, includePackageDetails = true,
  showDateRange = Boolean(clientId && initial?.startDate), showAccommodation = false, onSaved }) {
  const finishSave = useSaveNavigation();
  const [saved, setSaved] = useState(initial);
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState(() => hydrate(initial, showAccommodation));
  const [error, setError] = useState("");
  const [message, setMessage] = useState(notice ?? "");
  const [saving, setSaving] = useState(false);
  const editPackageDetails = includePackageDetails && !clientId;

  const totalDays = showDateRange ? rangeDays(form.startDate, form.endDate) : NaN;
  const scheduled = totalDays > 0;
  const days = scheduled ? form.days.slice(0, totalDays) : form.days;
  const hotelNights = showAccommodation && scheduled ? Array.from({ length: totalDays - 1 }, (_, index) => {
    const date = dateAt(form.startDate, index);
    const savedNight = form.hotelNights[date];
    const rooming = savedNight?.rooming ?? { checkInDate: date, checkOutDate: dateAt(date, 1) };
    return {
      date,
      hotelId: savedNight?.hotelId ?? form.hotelId,
      rooming: { ...rooming, paxCount: rooming.paxCount ?? 1 },
    };
  }) : [];
  const dateError = showDateRange && (form.startDate || form.endDate) && !scheduled
    ? (form.startDate && form.endDate ? "End date cannot be earlier than start date." : "Enter both the start and end dates.")
    : "";
  const invalidStay = hotelNights.find(({ hotelId, rooming }) => hotelId &&
    (!(rangeDays(rooming.checkInDate, rooming.checkOutDate) > 1) ||
      rooming.checkInDate < form.startDate || rooming.checkOutDate > form.endDate));
  const fileCount = days.reduce((count, day) => count + (day.files?.length ?? 0), 0);
  const remainingFiles = Math.max(0, maxImageFiles - fileCount);

  const setField = (name, value) => {
    setMessage("");
    setForm((current) => ({ ...current, [name]: value }));
  };

  const updateHotelNight = (night) => {
    setMessage("");
    setError("");
    setForm((current) => ({
      ...current, hotelNights: { ...current.hotelNights, [night.date]: night },
    }));
  };

  const setRangeDate = (name, value) => {
    setMessage("");
    setError("");
    setForm((current) => {
      const next = { ...current, [name]: value };
      const count = rangeDays(next.startDate, next.endDate);
      if (!(count > 0)) return next;

      // Keep hidden trailing days in the draft so extending the range restores their content.
      const updatedDays = Array.from({ length: count }, (_, index) => ({
        ...(current.days[index] ?? emptyDay()),
        date: dateAt(next.startDate, index),
      }));
      return { ...next, days: [...updatedDays, ...current.days.slice(count)] };
    });
  };

  const updateDay = (key, name, value) => {
    setMessage("");
    setForm((current) => ({
      ...current,
      days: current.days.map((day) => day.key === key ? { ...day, [name]: value } : day),
    }));
  };

  const addDay = () => {
    const day = emptyDay();
    setMessage("");
    setForm((current) => ({ ...current, days: [...current.days, day] }));
  };

  const removeDay = (key) => {
    setMessage("");
    setForm((current) => ({ ...current, days: current.days.filter((day) => day.key !== key) }));
  };

  const saveAssignedSection = async (fields) => {
    setSaving(true);
    setMessage("");
    try {
      const { data } = await updateClientItinerary(clientId, assignmentId, { ...fields, revision: saved.revision });
      setSaved(data);
    } finally {
      setSaving(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (dateError) return;
    if (invalidStay) {
      setError("Check-out must be later than check-in and both dates must be within the itinerary for the hotel assigned on " + invalidStay.date + ".");
      return;
    }
    if (!form.itineraryName.trim() || !form.destination.trim()) {
      setError("Enter the itinerary name and destination.");
      return;
    }
    if (fileCount > maxImageFiles) {
      setError("Remove images to leave at most 10 new files per save.");
      return;
    }
    try {
      setSaving(true);
      const selectedNights = showAccommodation && hotelNights.length ? hotelNights.filter(({ hotelId }) => hotelId) : undefined;
      const body = requestBody({ ...form, days }, saved, fileCount, clientId ? "revision" : "__v", editPackageDetails,
        showDateRange, selectedNights);
      const response = clientId ? await updateClientItinerary(clientId, assignmentId, body) :
        saved ? await updateItinerary(saved._id, body) : await createItinerary(body);
      const { data } = response;
      if (response.success !== true || !data) {
        setError(response.message || "Unable to save the itinerary.");
        return;
      }
      const confirmation = saved ? "Itinerary updated." : "Itinerary created.";
      if (clientId && assignmentId) {
        onSaved?.(data);
        finishSave(`/admin/clients/${encodeURIComponent(clientId)}#assigned-itinerary-${encodeURIComponent(assignmentId)}`, confirmation);
      } else if (focusedDay && changesOnlyFocusedDay(form, saved, focusedDay)) {
        setSaved(data);
        setForm(hydrate(data));
        setRevision((value) => value + 1);
        setMessage(confirmation);
        onSaved?.(data);
      } else {
        finishSave("/admin/itineraries", confirmation);
      }
    } catch (requestError) {
      setError(requestError.response?.status === 413 ? "The itinerary exceeds the request size limit." :
        requestError.response?.data?.message || "Unable to save the itinerary.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="grid min-w-0 gap-5" onSubmit={submit}>
      {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3! text-sm font-medium text-emerald-800">{message}</p>}
      <fieldset disabled={saving} className="grid min-w-0 gap-5">
        <ItineraryGeneralFields key={revision} form={form} setField={setField} />
        {showDateRange && (
          <section aria-label="Itinerary dates" className={cardClass + " grid gap-3"}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start Date" type="date" value={form.startDate} onChange={(value) => setRangeDate("startDate", value)} />
              <Field label="End Date" type="date" value={form.endDate} onChange={(value) => setRangeDate("endDate", value)} />
            </div>
            {scheduled && <p role="status" className="text-sm text-slate-700">
              Total days: {totalDays}{showAccommodation && <> · Total nights: {totalDays - 1}</>}
            </p>}
            {dateError && <p role="alert" className="text-sm text-red-700">{dateError}</p>}
          </section>
        )}
        <ItineraryDayBuilder days={days} onChange={updateDay} onAdd={scheduled ? undefined : addDay}
          onRemove={scheduled ? undefined : removeDay} remainingFiles={remainingFiles} focusedDay={focusedDay}
          showDate={Boolean(clientId)} readOnlyDate={scheduled} />
        {showAccommodation && (
          <ItineraryAccommodation hotelId={form.hotelId} nights={hotelNights}
            startDate={form.startDate} endDate={form.endDate} scheduled={scheduled}
            onChangeLegacy={(value) => setField("hotelId", value)} onChangeNight={updateHotelNight} />
        )}
        {clientId && assignmentId && <ItineraryFlights flights={saved.arrivalDeparture ?? []}
          onSave={(arrivalDeparture) => saveAssignedSection({ arrivalDeparture })} />}
        {clientId && assignmentId && <PackageDetails customDetails={assignedPackageDetails(saved)} saving={saving}
          onSaveAssigned={(customPackageDetails) => saveAssignedSection({ customPackageDetails })} />}
        {editPackageDetails && <section key={"package-" + revision} aria-labelledby="itinerary-package-details" className={cardClass + " grid gap-5"} inert={saving ? true : undefined}>
          <h2 id="itinerary-package-details" className="text-lg font-semibold text-[#073F52]">Package Details</h2>
          {packageFields.map(([field, label]) => (
            <RichDescription key={field} label={label} value={form[field]} onChange={(value) => setField(field, value)} />
          ))}
        </section>}
        <div className={cardClass + " grid gap-3"}>
          {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            {saved && !clientId && <Link to={"/admin/itineraries/" + saved._id} className={buttonClass}>View Itinerary</Link>}
            <button type="submit" className={primaryClass} disabled={Boolean(dateError)}>
              <Save size={17} aria-hidden="true" /> {saving ? "Saving..." : "Save Itinerary"}
            </button>
          </div>
        </div>
      </fieldset>
    </form>
  );
}

export default function CreateItinerary() {
  const { id, clientId, assignmentId } = useParams();
  const { state } = useLocation();
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const recordId = assignmentId ?? id;
  const loadKey = (clientId ?? "master") + ":" + (recordId ?? "new") + ":" + retry;

  useEffect(() => {
    if (!recordId) return;
    let active = true;
    const request = clientId ? getClientItinerary(clientId, recordId) : getItineraryById(recordId);
    request.then(({ data }) => {
      if (active) setResult({ key: loadKey, record: data });
    }).catch((error) => {
      if (active) setResult({ key: loadKey, error: error.response?.data?.message || "Unable to load saved details." });
    });
    return () => { active = false; };
  }, [clientId, recordId, loadKey]);

  const current = result?.key === loadKey ? result : null;
  const selectedDay = id ? state?.selectedDay : undefined;
  const focusedDay = selectedDay?.version === current?.record?.__v ? selectedDay?.position : undefined;
  return (
    <div className="min-h-dvh bg-[#F5F7FA] lg:flex">
      <AdminSidebar dashboard />
      <div className="min-w-0 flex-1">
        <AdminHeader dashboard />
        <main className="mx-auto! grid w-full max-w-6xl gap-5 px-4! pt-5! pb-20! sm:px-6! lg:px-8!">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[#073F52] sm:text-3xl">{clientId ? "Edit Assigned Itinerary" : id ? "Edit Itinerary" : "Add Itinerary"}</h1>
            <Link to={clientId ? "/admin/clients/" + encodeURIComponent(clientId) + "/edit" : "/admin/itineraries"} className={buttonClass}>
              <ArrowLeft size={17} aria-hidden="true" /> {clientId ? "Back to Edit Client" : "Back to Itineraries"}
            </Link>
          </header>
          {recordId && !current ? <p role="status">Loading itinerary details...</p> : current?.error ? (
            <div className={cardClass + " grid gap-3"}>
              <p role="alert" className="text-red-700">{current.error}</p>
              <button type="button" className={buttonClass + " justify-self-start"} onClick={() => setRetry((value) => value + 1)}>Try Again</button>
            </div>
          ) : (
            <>
              {selectedDay && !focusedDay && <p role="status" className="text-sm text-slate-700">The itinerary changed. Return to the day table to select the day again.</p>}
              <ItineraryForm key={loadKey} initial={current?.record} notice={state?.message} focusedDay={focusedDay}
                clientId={clientId} assignmentId={assignmentId}
                showDateRange={Boolean(clientId)} showAccommodation={Boolean(clientId)} />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
