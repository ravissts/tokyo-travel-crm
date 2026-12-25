import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getClientItinerary, prepareLegacyItineraryForEdit } from "../../../services/clientService";
import ClientReportActions from "../ClientReportActions";
import { DayDetails, Images, Values } from "../ItineraryDetails";
import { buttonClass, cardClass, isImageUrl, RichDescription } from "./ItineraryFields";
import ItineraryFlights from "./ItineraryFlights";

const packageFields = [["inclusions", "Inclusions"], ["exclusions", "Exclusions"], ["importantPoints", "Important Points"]];
const hasPackageDetails = (itinerary) => packageFields.some(([field]) => itinerary[field]);
const savedPackageDetails = (itinerary) => itinerary.customPackageDetails ?? (hasPackageDetails(itinerary) ? itinerary : null);
const hotelStays = (itinerary) => itinerary.hotelNights?.length ? itinerary.hotelNights : itinerary.hotelId ? [{ hotelId: itinerary.hotelId }] : [];
const typeLabel = (type) => typeof type === "string" ? type.replaceAll("_", " ") : "";
const dateFormatter = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });
const formatDate = (date) => date && Number.isFinite(Date.parse(date)) ? dateFormatter.format(new Date(date)) : "";
const nightsBetween = (start, end) => {
  const nights = (Date.parse(end?.slice(0, 10)) - Date.parse(start?.slice(0, 10))) / 86_400_000;
  return nights >= 0 ? nights : undefined;
};

async function loadItineraries(clientId, assignments) {
  const copies = assignments.filter(({ assignmentId }) => assignmentId);
  const results = await Promise.allSettled(copies.map(({ assignmentId }) => getClientItinerary(clientId, assignmentId, { view: "complete" })));
  const itineraries = results.flatMap((result) => result.status === "fulfilled" ? [result.value.data] : []);
  return {
    itineraries,
    failed: results.some(({ status }) => status === "rejected"),
  };
}

const fieldLabel = (key) => key
  .replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim()
  .replace(/\b\w/g, (letter) => letter.toUpperCase())
  .replace(/\b(Id|Pax|Url)\b/g, (word) => word.toUpperCase());

function SavedValue({ value, image = false }) {
  if (value == null || value === "") return <span className="text-slate-500">—</span>;
  if (Array.isArray(value)) {
    return value.length ? (
      <ol className="grid list-decimal gap-2 ps-5!">
        {value.map((item, index) => <li key={index}><SavedValue value={item} image={image} /></li>)}
      </ol>
    ) : <span className="text-slate-500">None</span>;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value);
    return entries.length ? (
      <dl className="grid gap-2 border-slate-200 ps-3!">
        {entries.map(([field, item]) => (
          <div key={field} className="min-w-0">
            <dt className="font-medium text-slate-600">{fieldLabel(field)}</dt>
            <dd><SavedValue value={item} image={/image|gallery|photo/i.test(field) || (image && field === "url")} /></dd>
          </div>
        ))}
      </dl>
    ) : <span className="text-slate-500">None</span>;
  }
  if (image && isImageUrl(value)) {
    return <Images items={[{ url: value }]} label="Saved Image" />;
  }
  return <span className="wrap-anywhere whitespace-pre-wrap">{typeof value === "boolean" ? (value ? "Yes" : "No") : value}</span>;
}

function Accommodation({ stays }) {
  if (!stays.length) return null;
  return (
    <section className="grid gap-3">
      <h4 className="font-semibold text-[#073F52]">Accommodation</h4>
      {stays.map(({ date, hotelId, rooming, hotel, hotelName }, index) => {
        return (
          <div key={date ?? index} className="grid gap-3 rounded-xl border border-slate-200 p-3!">
            <h5 className="wrap-anywhere font-semibold text-[#073F52]">{hotel?.hotelName ?? hotelName ?? "Assigned hotel"}</h5>
            <Values entries={[
              ["Assigned Night", formatDate(date)], ["Hotel ID", hotelId],
              ["Address", hotel?.address], ["Location", [hotel?.location, hotel?.destinationCity, hotel?.country].filter(Boolean).join(", ")],
              ["Category", hotel?.category], ["Star Rating", hotel?.starRating], ["Contact", hotel?.contactNumber], ["Email", hotel?.email],
              ["Google Maps", isImageUrl(hotel?.googleMapsUrl) ? <a href={hotel.googleMapsUrl} target="_blank" rel="noreferrer" className="underline">Open map</a> : ""],
              ["Check-in Date", formatDate(rooming?.checkInDate)], ["Check-out Date", formatDate(rooming?.checkOutDate)],
              ["Total Nights", nightsBetween(rooming?.checkInDate, rooming?.checkOutDate)],
              ["Number of Rooms", rooming?.rooms], ["Room Type", rooming?.roomType], ["PAX", rooming?.paxCount],
              ["Meal Plan", typeof rooming?.mealPlan === "string" ? rooming.mealPlan : rooming?.mealPlan?.name],
              ["Meal Plan ID", rooming?.mealPlanId],
            ]} />
            <RichDescription label="Hotel Description" value={hotel?.description} />
            <Images items={(hotel?.images ?? []).map((url) => ({ url }))} label="Hotel Images" />
          </div>
        );
      })}
    </section>
  );
}

const assignedEditPath = (clientId, assignmentId) =>
  `/admin/clients/${encodeURIComponent(clientId)}/itineraries/${encodeURIComponent(assignmentId)}/edit`;

function LegacyAssignmentCard({ clientId, itinerary }) {
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const name = itinerary.itineraryName || "Untitled itinerary";

  const edit = async () => {
    setOpening(true);
    setError("");
    try {
      const { assignment } = await prepareLegacyItineraryForEdit(clientId, itinerary.masterItineraryId);
      navigate(assignedEditPath(clientId, assignment.assignmentId));
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to open the assigned itinerary.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <article className={cardClass + " grid gap-3"}>
      <h3 className="wrap-anywhere text-lg font-semibold text-[#073F52]">{name}</h3>
      {itinerary.unavailable ? <p className="text-sm text-slate-600">Itinerary details are unavailable.</p> : (
        <>
          <div className="flex flex-wrap items-start gap-2">
            <Link className={buttonClass} to={`/admin/itineraries/${encodeURIComponent(itinerary.masterItineraryId)}`}>View Details</Link>
            <button type="button" className={buttonClass} onClick={edit} disabled={opening}>{opening ? "Opening…" : "Edit"}</button>
            <button type="button" className={buttonClass} disabled>Share</button>
          </div>
          <p className="text-sm text-slate-600">Open Edit to prepare this older assignment for sharing.</p>
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </article>
  );
}

export function AssignedItineraryCards({ result, focusedHash, clientId }) {
  const focusedCard = useRef(null);
  const [expanded, setExpanded] = useState({});
  const { itineraries } = result;

  useEffect(() => {
    focusedCard.current?.scrollIntoView({ block: "start" });
  }, [focusedHash, itineraries]);

  return itineraries.map((itinerary) => {
    const { days = [], travelers, startDate, endDate } = itinerary;
    const packageDetails = savedPackageDetails(itinerary);
    const cardId = `assigned-itinerary-${encodeURIComponent(itinerary._id)}`;
    const focused = focusedHash === `#${cardId}`;
    const name = itinerary.itineraryName || itinerary.title || "Untitled itinerary";
    const details = (
        <div className="mt-4! grid gap-5">
          <Values entries={[
            ["Itinerary ID", itinerary.itineraryId ?? itinerary._id],
            ["Tour Type", typeLabel(itinerary.tourType)], ["Destination", itinerary.destination],
            ["Destination Countries", itinerary.destinations?.countries?.join(", ")], ["Destination Cities", itinerary.destinations?.cities?.join(", ")],
            ["Start Date", formatDate(startDate)], ["End Date", formatDate(endDate)],
            ["Total Days", itinerary.totalDays ?? days.length], ["Total Nights", itinerary.totalNights ?? nightsBetween(startDate, endDate)],
            ["Adults", travelers?.adults], ["Children", travelers?.children], ["Infants", travelers?.infants],
            ["Special Requirements", itinerary.specialRequirements], ["Status", typeLabel(itinerary.status)],
          ]} />
          <RichDescription label="Tour Description" value={itinerary.tourDescription ?? itinerary.overview} />
          <Images items={[...(itinerary.images ?? []).map((url) => ({ url })), { url: itinerary.coverImage }, ...(itinerary.destinationGallery ?? [])]} label="Tour Images" />
          <section className="grid gap-3">
            <h4 className="font-semibold text-[#073F52]">Day-wise Itinerary</h4>
            {days.length ? days.map((day, index) => (
              <DayDetails key={day._id ?? index} day={{ ...day, dayNumber: day.dayNumber ?? index + 1 }} legacy={Boolean(day.dayType)} />
            )) : <p className="text-sm text-slate-600">No day details saved.</p>}
          </section>
          <Accommodation stays={hotelStays(itinerary)} />
          {itinerary.arrivalDeparture?.length > 0 && <ItineraryFlights flights={itinerary.arrivalDeparture} />}
          {packageDetails && (
            <section className="grid gap-3">
              <h4 className="font-semibold text-[#073F52]">Package Details</h4>
              {hasPackageDetails(packageDetails) ? packageFields.map(([key, label]) => (
                typeof packageDetails[key] === "string" ? <RichDescription key={key} label={label} value={packageDetails[key]} /> :
                  packageDetails[key] != null && <div key={key}><h5 className="font-medium">{label}</h5><SavedValue value={packageDetails[key]} /></div>
              )) : <p className="text-sm text-slate-600">No package details entered.</p>}
            </section>
          )}
        </div>
    );

    if (!clientId) return (
      <details key={itinerary._id} id={cardId} className={cardClass + " scroll-mt-20"}>
        <summary className="cursor-pointer wrap-anywhere text-lg font-semibold text-[#073F52]">
          {name}
          <span className="ml-2! text-sm font-medium underline">View Details</span>
        </summary>
        {details}
      </details>
    );

    const open = expanded[cardId] ?? focused;
    const detailsId = cardId + "-details";
    return (
      <article key={itinerary._id} id={cardId} ref={focused ? focusedCard : undefined} className={cardClass + " scroll-mt-20"}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="wrap-anywhere text-lg font-semibold text-[#073F52]">{name}</h3>
          <div className="flex flex-wrap items-start gap-2">
            <button type="button" className={buttonClass} aria-label={"View details for " + name}
              aria-expanded={open} aria-controls={detailsId}
              onClick={() => setExpanded((current) => ({ ...current, [cardId]: !open }))}>View Details</button>
            <Link className={buttonClass} aria-label={"Edit " + name} to={assignedEditPath(clientId, itinerary._id)}>Edit</Link>
            <ClientReportActions clientId={clientId} name={name} assignmentId={itinerary._id} />
          </div>
        </div>
        <div id={detailsId} hidden={!open}>{details}</div>
      </article>
    );
  });
}

export default function ClientAssignedItineraries({ clientId, client, providedItineraries, focusedHash }) {
  const [loaded, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const { itineraries } = client;

  useEffect(() => {
    if (providedItineraries) return;
    let active = true;
    loadItineraries(clientId, itineraries ?? []).then((data) => {
      if (active) setResult(data);
    }).catch(() => {
      if (active) setResult({ failed: true, itineraries: [] });
    });
    return () => { active = false; };
  }, [clientId, itineraries, providedItineraries, retry]);

  const result = providedItineraries ? { itineraries: providedItineraries } : loaded;
  const legacy = providedItineraries ? [] : (itineraries ?? []).filter(({ assignmentId }) => !assignmentId);

  return (
    <section aria-labelledby="client-assigned-itineraries" className="grid min-w-0 gap-4">
      <h2 id="client-assigned-itineraries" className="text-lg font-semibold text-[#063d54]">Assigned Itineraries</h2>
      {!result ? <p role="status" className={cardClass}>Loading assigned itineraries...</p> : (
        <>
          {result.failed && (
            <div className={cardClass + " grid justify-items-start gap-2"}>
              <p role="alert" className="text-sm text-red-700">
                Some assigned itineraries could not be loaded.
              </p>
              <button type="button" className={buttonClass}
                onClick={() => { setResult(null); setRetry((value) => value + 1); }}>Try Again</button>
            </div>
          )}
          {!result.failed && result.itineraries.length === 0 && legacy.length === 0 && (
            <p className={cardClass + " text-sm text-slate-600"}>No itineraries assigned to this client yet.</p>
          )}
          <AssignedItineraryCards result={result} focusedHash={focusedHash} clientId={providedItineraries ? undefined : clientId} />
          {legacy.map((itinerary) => <LegacyAssignmentCard key={itinerary._id} clientId={clientId} itinerary={itinerary} />)}
        </>
      )}
    </section>
  );
}
