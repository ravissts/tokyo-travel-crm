import { useEffect, useRef } from "react";
import { Plus } from "lucide-react";
import ItineraryDayCard from "./ItineraryDayCard";
import { buttonClass } from "./ItineraryFields";

export default function ItineraryDayBuilder({ days, onChange, onAdd, onRemove, focusedDay, showDate, readOnlyDate }) {
  const section = useRef(null);
  useEffect(() => {
    if (!focusedDay) return;
    const card = section.current?.querySelectorAll(':scope > section[aria-labelledby^="itinerary-day-"]')[focusedDay - 1];
    card?.scrollIntoView({ block: "center" });
    card?.querySelector("input")?.focus({ preventScroll: true });
  }, [focusedDay]);

  return (
    <section ref={section} aria-labelledby="itinerary-days-title" className="grid min-w-0 gap-4">
      <h2 id="itinerary-days-title" className="text-lg font-semibold text-[#073F52]">Day-wise Itinerary Details</h2>
      {days.map((day, index) => (
        <ItineraryDayCard key={day.key} day={day} number={index + 1}
          update={(name, value) => onChange(day.key, name, value)}
          remove={onRemove ? () => onRemove(day.key) : undefined}
          showDate={showDate} readOnlyDate={readOnlyDate} />
      ))}
      {onAdd && <button type="button" onClick={onAdd} className={buttonClass + " justify-self-start"}>
        <Plus size={17} aria-hidden="true" /> Add Day
      </button>}
    </section>
  );
}
