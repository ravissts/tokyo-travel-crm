import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import formatRichText from "../utils/formatRichText";

import heroPhotoOne from "../assets/images/1.jfif?url";
import heroPhotoTwo from "../assets/images/2.jfif?url";
import heroPhotoThree from "../assets/images/3.jfif?url";
import { fetchSharedClient } from "../services/itineraryService";

import Navbar from "../components/Navbar";
import DayNavigation from "../components/DayNavigation";
import ItineraryDay from "../components/ItineraryDay";
import StaySection from "../components/StaySection";
import ArrivalDeparture from "../components/ArrivalDeparture";
import PackageDetails from "../components/PackageDetails";

const tripDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const heroImageUrls = [heroPhotoOne, heroPhotoTwo, heroPhotoThree];

function loadPrintImages() {
  const images = Array.from(document.querySelectorAll("#root img")).filter(
    (image) => !image.closest(".print\\:hidden")
  );
  for (const image of images) image.loading = "eager";
  return images;
}

function waitForPrintImage(image) {
  if (image.complete) return Promise.resolve();

  return new Promise((resolve) => {
    const finish = () => {
      image.removeEventListener("load", finish);
      image.removeEventListener("error", finish);
      window.clearTimeout(timeout);
      resolve();
    };
    const timeout = window.setTimeout(finish, 10000);
    image.addEventListener("load", finish, { once: true });
    image.addEventListener("error", finish, { once: true });
    if (image.complete) finish();
  });
}

function JourneyHero({ client, destination, tripDates }) {
  const [failedUrls, setFailedUrls] = useState(() => new Set());
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const customImages = client.heroImageUrls?.length ? client.heroImageUrls : [client.heroImageUrl];
  const availableCustomImages = customImages.filter((url) => url && !failedUrls.has(url));
  const images = availableCustomImages.length
    ? availableCustomImages
    : heroImageUrls.filter((url) => !failedUrls.has(url));
  const slideCount = images.length;
  const activeSlide = slideCount > 0 ? slide % slideCount : 0;

  useEffect(() => {
    if (paused || slideCount < 2) return;

    const timer = window.setTimeout(() => {
      setSlide((slide + 1) % slideCount);
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [paused, slide, slideCount]);

  const labelStyles = "type-label font-semibold uppercase tracking-[0.17em] text-[#f2d6ad]";

  return (
    <section
      aria-labelledby="journey-heading"
      className="relative isolate overflow-hidden bg-[#063d54] bg-[radial-gradient(ellipse_at_top_right,#396270,transparent_65%)] text-white"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        {images.map((url, index) => (
          <img
            key={url}
            src={url}
            alt=""
            decoding="async"
            onError={() => setFailedUrls((failed) => new Set(failed).add(url))}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 motion-reduce:transition-none ${index === activeSlide ? "opacity-100" : "opacity-0"} ${index === 0 ? "print:opacity-100! print:transition-none" : "print:hidden"}`}
          />
        ))}
        <div className="absolute inset-0 bg-linear-to-r from-travel-navy/75 via-travel-navy/45 to-travel-navy/25 lg:from-travel-navy/65 lg:via-travel-navy/35 lg:to-travel-navy/10" />
      </div>

      <div className="travel-shell flex min-h-[360px] flex-col items-center justify-center py-7 text-center [text-shadow:0_1px_3px_#031e2b,0_2px_12px_#031e2b] sm:py-8 lg:min-h-[400px] print:[text-shadow:none]">
        <p className={`${labelStyles} flex items-center gap-2`}>
          <span aria-hidden="true" className="h-px w-8 bg-current" />
          YOUR JOURNEY BEGINS
        </p>

        <h1 id="journey-heading" className="mt-2.5 max-w-4xl wrap-break-word font-serif text-travel-hero text-balance">
          {destination ? `A JOURNEY THROUGH ${destination.toUpperCase()}` : "YOUR TRAVEL ITINERARY"}
        </h1>

        {client.fullName && <p className="mt-2.5 text-travel-emphasis font-semibold">Welcome, {client.fullName}</p>}
        <p className="mt-1 type-copy text-white/90">
          Explore the experiences and details of your upcoming trip.
        </p>

        <dl className="mt-4 grid max-w-4xl gap-1.5 divide-y divide-white/25 rounded-2xl border border-white/30 bg-travel-navy/80 px-3 py-2 backdrop-blur-sm sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-y-0 sm:p-3 print:bg-travel-navy">
          <div className="travel-meta justify-center sm:pr-3">
            <dt className={labelStyles}>Destination</dt>
            <dd className="type-copy font-medium">{destination || "Unavailable"}</dd>
          </div>
          <div className="travel-meta justify-center pt-1.5 sm:px-3 sm:pt-0">
            <dt className={labelStyles}>Travellers</dt>
            <dd className="type-copy font-medium">
              {client.numberOfAdults ?? 0} Adults, {client.numberOfChildren ?? 0} Children, {client.numberOfInfants ?? 0} Infants
            </dd>
          </div>
          <div className="travel-meta justify-center pt-1.5 sm:pl-3 sm:pt-0">
            <dt className={labelStyles}>Trip Dates</dt>
            <dd className="type-copy font-medium">{tripDates}</dd>
          </div>
        </dl>

        {slideCount > 1 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2 print:hidden">
            <div role="group" aria-label="Journey photos" className="flex min-w-0 flex-wrap justify-center">
              {images.map((url, index) => (
                <button
                  key={url}
                  type="button"
                  aria-label={`Show photo ${index + 1}`}
                  aria-current={index === activeSlide ? "true" : undefined}
                  onClick={() => setSlide(index)}
                  className="group grid size-8 cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-[#f2d6ad]"
                >
                  <span className={`size-2 rounded-full ring-1 ring-white transition-colors group-hover:bg-[#f2d6ad] motion-reduce:transition-none ${index === activeSlide ? "bg-[#f2d6ad]" : "bg-white/35"}`} />
                </button>
              ))}
            </div>
            <span className="text-xs tabular-nums text-white/90" aria-label={`Photo ${activeSlide + 1} of ${slideCount}`}>
              {activeSlide + 1} / {slideCount}
            </span>
            <button
              type="button"
              onClick={() => setPaused((current) => !current)}
              className="min-h-9 rounded-md px-2 type-label text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f2d6ad]"
            >
              {paused ? "Play slides" : "Pause slides"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function ItineraryPage() {
  const [clientData, setClientData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const preparingPrint = useRef(false);
  const clientCode = decodeURIComponent(
    window.location.pathname.split("/").filter(Boolean).at(-1) || ""
  );
  const assignmentId = new URLSearchParams(window.location.search).get("itinerary");

  useEffect(() => {
    window.addEventListener("beforeprint", loadPrintImages);
    return () => window.removeEventListener("beforeprint", loadPrintImages);
  }, []);

  const handleDownloadPDF = useCallback(async () => {
    if (preparingPrint.current) return;
    preparingPrint.current = true;
    const title = document.title;

    try {
      await Promise.allSettled([
        document.fonts.ready,
        ...loadPrintImages().map(waitForPrintImage),
      ]);
      // Browser-generated print headers use the document title.
      document.title = "Tokio Travel Bureau";
      window.print();
    } finally {
      document.title = title;
      preparingPrint.current = false;
    }
  }, []);

  useEffect(() => {
    if (!clientData || window.location.hash !== "#print-itinerary") return;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    void handleDownloadPDF();
  }, [clientData, handleDownloadPDF]);

  useEffect(() => {
    const loadItinerary = async () => {
      if (!clientCode) {
        setError("Client ID is missing from the URL.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetchSharedClient(clientCode);
        setClientData(response.data);
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load itinerary."
        );
      } finally {
        setLoading(false);
      }
    };

    loadItinerary();
  }, [clientCode]);

  const itineraries = useMemo(() => {
    const assignments = clientData?.itineraries ?? [];
    // The public API returns valid assignments oldest first by their assignment ObjectIds.
    return assignmentId === null ? assignments.slice(-1) : assignments.filter(({ _id }) => _id === assignmentId);
  }, [clientData, assignmentId]);

  const getPackageDetails = (item) => ({
    ...(item.customPackageDetails || {}),
    inclusions:
      item.customPackageDetails?.inclusions || item.inclusions,
    exclusions:
      item.customPackageDetails?.exclusions || item.exclusions,
    importantPoints:
      item.customPackageDetails?.importantPoints ||
      item.importantPoints,
  });

  const hasPackageDetails = (item) => {
    const details = getPackageDetails(item);

    return Boolean(
      details.inclusions?.trim() ||
      details.exclusions?.trim() ||
      details.importantPoints?.trim()
    );
  };

  const sections = useMemo(
    () => ({
      itinerary: itineraries.some((item) => item.days?.length),

      stay: itineraries.some((item) =>
        item.hotelNights?.some((night) => night.hotelId)
      ),

      arrivals: itineraries.some(
        (item) => item.arrivalDeparture?.length
      ),

      package: itineraries.some((item) => {
        const details = {
          ...(item.customPackageDetails || {}),
          inclusions:
            item.customPackageDetails?.inclusions || item.inclusions,
          exclusions:
            item.customPackageDetails?.exclusions || item.exclusions,
          importantPoints:
            item.customPackageDetails?.importantPoints ||
            item.importantPoints,
        };

        return Boolean(
          details.inclusions?.trim() ||
          details.exclusions?.trim() ||
          details.importantPoints?.trim()
        );
      }),
    }),
    [itineraries]
  );

  const firstStayIndex = itineraries.findIndex((item) =>
    item.hotelNights?.some((night) => night.hotelId)
  );

  const firstArrivalIndex = itineraries.findIndex(
    (item) => item.arrivalDeparture?.length
  );

  const firstPackageIndex = itineraries.findIndex(hasPackageDetails);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center type-copy text-[#063d54]">
        Loading your itinerary...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <p className="text-center type-copy text-red-600">{error}</p>
      </div>
    );
  }

  const client = clientData?.client;
  const destinations = new Set();
  let earliestStart = Infinity;
  let latestEnd = -Infinity;

  for (const item of itineraries) {
    const destination = item.destination?.trim();
    if (destination) destinations.add(destination);

    const start = Date.parse(item.startDate);
    const end = Date.parse(item.endDate);
    if (Number.isFinite(start)) earliestStart = Math.min(earliestStart, start);
    if (Number.isFinite(end)) latestEnd = Math.max(latestEnd, end);
  }

  const tripStart = Number.isFinite(earliestStart)
    ? tripDateFormatter.format(earliestStart)
    : "Start date unavailable";
  const tripEnd = Number.isFinite(latestEnd)
    ? tripDateFormatter.format(latestEnd)
    : "End date unavailable";
  const tripDates = Number.isFinite(earliestStart) || Number.isFinite(latestEnd)
    ? `${tripStart} – ${tripEnd}`
    : "Unavailable";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-700 antialiased">
      <Navbar
        sections={sections}
        onDownloadPDF={handleDownloadPDF}
      />

      {client && (
        <JourneyHero
          client={client}
          destination={[...destinations].join(", ")}
          tripDates={tripDates}
        />
      )}

      <main className="pb-6 sm:pb-8">
        {/* Selected itinerary */}
        {itineraries.length > 0 && (
          <section id="itinerary" className="scroll-mt-20 space-y-6 sm:space-y-9">
            {itineraries.map((item, index) => {
              const itineraryId = `itinerary-${index + 1}`;

              const hasStay = item.hotelNights?.some(
                (night) => night.hotelId
              );

              const hasArrivals = item.arrivalDeparture?.length > 0;

              const hasPackage = hasPackageDetails(item);

              return (
                <article key={item._id || index}>
                  {/* Itinerary Overview */}
                  <header className="border-y border-slate-200/70 bg-linear-to-b from-travel-mist to-white py-5 text-center sm:py-7">
                    <div className="travel-shell">
                      {item.destination && (
                        <p className="mb-2 wrap-break-word type-heading text-travel-title text-travel-navy uppercase">
                          {item.destination}
                        </p>
                      )}

                      <h2 className="mx-auto max-w-5xl rounded-xl border border-slate-200 bg-white px-3 py-2 font-sans text-travel-title font-bold wrap-break-word text-travel-navy shadow-travel-card sm:px-5 sm:py-2.5">
                        {item.itineraryName}
                      </h2>

                      {item.tourDescription && (
                        <>
                          <h3 className="mt-3 type-heading text-travel-section text-[#063d54]">
                            Trip Overview
                          </h3>
                          <div
                            className="travel-rich-text mx-auto mt-2 max-w-4xl type-copy text-slate-700 [&_div]:text-center! [&_p]:text-center! [&_strong]:font-semibold [&_strong]:text-slate-800"
                            dangerouslySetInnerHTML={{
                              __html: formatRichText(item.tourDescription),
                            }}
                          />
                        </>
                      )}
                    </div>
                  </header>

                  {/* Day Navigation */}
                  {item.days?.length > 0 && (
                    <div className="travel-shell py-4 text-center sm:py-5 print:py-2">
                      <h3 id={`${itineraryId}-days`} className="type-heading text-travel-section text-[#063d54]">
                        Itinerary
                      </h3>

                      <DayNavigation days={item.days} itineraryId={itineraryId} />
                    </div>
                  )}

                  <div className="travel-shell space-y-5 sm:space-y-7">
                  {/* Day Details */}
                  {item.days?.length > 0 && (
                    <div className="space-y-4 sm:space-y-5">
                      {item.days.map((day, dayIndex) => (
                        <ItineraryDay
                          key={
                            day._id || dayIndex
                          }
                          day={{
                            ...day,
                            dayNumber: day.dayNumber ?? dayIndex + 1,
                          }}
                          dayId={`${itineraryId}-day-${dayIndex + 1}`}
                        />
                      ))}
                    </div>
                  )}

                  {/* Accommodation */}
                  {hasStay && (
                    <section
                      id={index === firstStayIndex ? "stay" : undefined}
                      className="travel-section"
                    >
                      <h3 className="type-heading text-travel-section travel-section-heading">
                        Accommodation
                      </h3>

                      <StaySection
                        hotelNights={item.hotelNights || []}
                      />
                    </section>
                  )}

                  {/* Arrivals & Departures */}
                  {hasArrivals && (
                    <section
                      id={
                        index === firstArrivalIndex
                          ? "arrivals"
                          : undefined
                      }
                      className="travel-section flight-banner rounded-2xl border border-slate-200 px-3 pb-3 sm:px-5 sm:pb-5"
                    >
                      <h3 className="type-heading text-travel-section travel-section-heading">
                        Arrivals &amp; Departures
                      </h3>

                      <ArrivalDeparture
                        flights={item.arrivalDeparture || []}
                      />
                    </section>
                  )}

                  {/* Package Details */}
                  {hasPackage && (
                    <section
                      id={
                        index === firstPackageIndex
                          ? "package"
                          : undefined
                      }
                      className="travel-section rounded-2xl border border-slate-200 bg-linear-to-b from-travel-mist/60 to-white px-3 pb-3 sm:px-5 sm:pb-5"
                    >
                      <h3 className="type-heading text-travel-section travel-section-heading">
                        Package Details
                      </h3>

                      <PackageDetails
                        details={getPackageDetails(item)}
                      />
                    </section>
                  )}
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* Empty State */}
        {itineraries.length === 0 && (
          <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
            <div className="travel-card text-center">
              <h2 className="type-heading text-travel-title text-[#063d54]">
                No Itinerary Available
              </h2>

              <p className="mt-2 type-copy text-slate-500">
                No itineraries have been assigned to you yet.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default ItineraryPage;
