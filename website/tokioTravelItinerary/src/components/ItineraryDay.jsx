
import formatRichText from "../utils/formatRichText";
import { Bus, Utensils } from "lucide-react";
import PhotoCarousel from "./PhotoCarousel";

function ItineraryDay({ day, dayId }) {
  if (!day) return null;

  const dayNumber = day.dayNumber;

  const images = (day.images || [])
    .map((image) =>
      typeof image === "string"
        ? image
        : image?.url || image?.secure_url
    )
    .filter((url) => typeof url === "string" && url.trim())
    .map((url) => url.trim());

  const formatDate = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return date;

    return parsedDate.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  return (
    <article id={dayId} className="scroll-mt-24">

      {/* Day Date and Number */}
      <h4 className="mb-2 flex flex-wrap items-baseline gap-x-2 type-heading text-travel-card-title text-travel-navy">
        {day.date && (
          <>
            <span>{formatDate(day.date)}</span>
            <span aria-hidden="true" className="text-slate-400">
              |
            </span>
          </>
        )}
        <span>Day {dayNumber}</span>
      </h4>

      {/* Day Itinerary Card */}
      <div className="travel-card print-day-card grid gap-3 lg:gap-5 lg:has-[>[role=group]]:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] print:block">

        <div className="min-w-0 space-y-2.5">

          {/* Day Summary and Title */}
          {day.dayTitle && (
            <header className="travel-meta flex flex-col items-start gap-1">
              <p className="type-label font-semibold tracking-wider text-slate-600 uppercase">
                Day Summary
              </p>

              <h5 className="wrap-break-word type-heading text-travel-subtitle text-[#063d54]">
                {day.dayTitle}
              </h5>
            </header>
          )}

          {/* Day Description */}
          {day.description && (
            <div
              className="travel-rich-text type-copy text-black [&_p]:!text-black [&_li]:!text-black [&_strong]:font-semibold [&_strong]:!text-black [&_em]:!text-black [&_a]:!text-black [&_h1]:text-inherit [&_h2]:text-inherit [&_h3]:text-inherit [&_h4]:text-inherit [&_h5]:text-inherit [&_h6]:text-inherit [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6"
              dangerouslySetInnerHTML={{
                __html: formatRichText(day.description),
              }}
            />
          )}

          {/* Transfer Type and Meal */}
          {(day.transferType || day.meal) && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-y border-slate-200 py-1.5 type-copy text-slate-700 sm:gap-x-6">

              {day.transferType && (
                <p className="flex items-start gap-2">
                  <Bus
                    size={17}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#063d54]"
                  />
                  <span>
                    <strong className="text-[#063d54]">
                      Transfer Type:
                    </strong>{" "}
                    {day.transferType}
                  </span>
                </p>
              )}

              {day.meal && (
                <p className="flex items-start gap-2">
                  <Utensils
                    size={17}
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-[#063d54]"
                  />
                  <span>
                    <strong className="text-[#063d54]">
                      Meal:
                    </strong>{" "}
                    {day.meal}
                  </span>
                </p>
              )}

            </div>
          )}

          {/* Remarks */}
          {day.remarks && (
            <div>
              <h5 className="mb-0.5 type-copy font-semibold text-[#063d54]">
                Remarks:
              </h5>

              <div
                className="travel-rich-text type-copy text-slate-600 [&_strong]:font-semibold"
                dangerouslySetInnerHTML={{
                  __html: formatRichText(day.remarks),
                }}
              />
            </div>
          )}

        </div>

        {/* Day Images Carousel */}
        {images.length > 0 && (
          <PhotoCarousel
            images={images}
            label={`Day ${dayNumber}`}
          />
        )}

      </div>
    </article>
  );
}

export default ItineraryDay;
