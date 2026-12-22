import formatRichText from "../utils/formatRichText";

const without = (record, keys) => Object.fromEntries(
  Object.entries(record ?? {}).filter(([key]) => !keys.includes(key))
);

const hasValue = (value) => value != null && value !== "" &&
  (typeof value !== "object" || Object.values(value).some(hasValue));
const isRichText = (value) => typeof value === "string" && /<\/?[a-z][^>]*>/i.test(value);
const isWebUrl = (value) => typeof value === "string" && /^https?:\/\//i.test(value) && URL.canParse(value);

function fieldLabel(key) {
  if (key === "_id") return "ID";
  return key.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim()
    .replace(/^./, (letter) => letter.toUpperCase())
    .replace(/\b(id|pax|url)\b/gi, (word) => word.toUpperCase());
}

function ReportValue({ value }) {
  if (typeof value === "object") return <ReportFields record={value} />;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (isWebUrl(value)) {
    return <a className="underline" href={value}>{value}</a>;
  }
  if (isRichText(value)) {
    return <div className="travel-rich-text" dangerouslySetInnerHTML={{ __html: formatRichText(value) }} />;
  }
  return <span className="whitespace-pre-line">{value}</span>;
}

function HotelPhotos({ images }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {images.map((url, index) => (
        <li key={index} className="break-inside-avoid">
          {isWebUrl(url) ? (
            <a href={url}>
              <img className="hotel-report-photo" src={url} alt={`Hotel photo ${index + 1}`} loading="lazy" />
            </a>
          ) : <ReportValue value={url} />}
        </li>
      ))}
    </ul>
  );
}

function ReportFields({ record }) {
  return (
    <dl className="wrap-anywhere">
      {Object.entries(record).filter(([, value]) => hasValue(value)).map(([key, value]) => (
        <div key={key} className={typeof value !== "object" && !isRichText(value) ? "print-report-inline" : undefined}>
          <dt className="font-semibold text-travel-navy">{Array.isArray(record) ? Number(key) + 1 : fieldLabel(key)}</dt>
          <dd>{key === "hotelPhotos" && Array.isArray(value) ? <HotelPhotos images={value} /> : <ReportValue value={value} />}</dd>
        </div>
      ))}
    </dl>
  );
}

function supplementalFields(itinerary) {
  const fields = without(itinerary, ["_id", "itineraryName", "destination", "tourDescription", "hotelNights", "days", "arrivalDeparture"]);
  for (const name of ["inclusions", "exclusions", "importantPoints"]) {
    if (!itinerary.customPackageDetails?.[name] || itinerary.customPackageDetails[name] === itinerary[name]) delete fields[name];
  }
  fields.customPackageDetails = without(itinerary.customPackageDetails, ["inclusions", "exclusions", "importantPoints"]);
  const dateOnly = (date) => Date.parse(typeof date === "string" ? date.slice(0, 10) : "");
  const nights = (dateOnly(itinerary.endDate) - dateOnly(itinerary.startDate)) / 86_400_000;

  return {
    assignmentId: itinerary._id,
    totalDays: itinerary.totalDays ?? itinerary.days?.length ?? 0,
    totalNights: itinerary.totalNights ?? (nights >= 0 ? nights : undefined),
    ...without(fields, ["totalDays", "totalNights"]),
    days: (itinerary.days ?? []).map((day) =>
      without(day, ["dayNumber", "date", "dayTitle", "description", "transferType", "meal", "remarks"])
    ),
    hotelNights: (itinerary.hotelNights ?? []).map((night) => ({
      ...without(night, ["hotelId", "rooming"]),
      hotel: night.hotelId && typeof night.hotelId === "object"
        ? { ...without(night.hotelId, ["hotelName", "destinationCity", "address", "images"]), hotelPhotos: night.hotelId.images }
        : night.hotelId,
      rooming: without(night.rooming, ["checkInDate", "checkOutDate", "rooms", "roomType", "paxCount"]),
    })),
    arrivalDeparture: (itinerary.arrivalDeparture ?? []).map((flight) => without(flight, [
      "airlineName", "flightNumber", "departureAirport", "departureDate", "departureTime",
      "arrivalAirport", "arrivalDate", "arrivalTime", "type",
    ])),
  };
}

export default function ItineraryPrintDetails({ client, itineraries }) {
  return (
    <section className="itinerary-print-details travel-shell hidden space-y-3 py-4 type-copy print:block">
      <h2 className="travel-section-heading type-heading text-travel-section">Additional report details</h2>
      <section>
        <h3 className="type-heading text-travel-subtitle text-travel-navy">Client details</h3>
        <ReportFields record={without(client, ["_id", "fullName", "numberOfAdults", "numberOfChildren", "numberOfInfants", "heroImageUrl", "heroImageUrls"])} />
      </section>
      {itineraries.map((itinerary, index) => (
        <section key={itinerary._id || index} className="border-t border-slate-200 pt-2">
          <h3 className="type-heading text-travel-subtitle text-travel-navy">{itinerary.itineraryName || itinerary.title || `Itinerary ${index + 1}`}</h3>
          <ReportFields record={supplementalFields(itinerary)} />
        </section>
      ))}
    </section>
  );
}
