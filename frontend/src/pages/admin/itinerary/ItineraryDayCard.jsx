import { CalendarDays, Trash2 } from "lucide-react";
import { cardClass, Field, gridClass, ImageFields, RichDescription } from "./ItineraryFields";

// Existing itineraries still use these labels in the details view.
export const dayTypes = [["REGULAR", "Regular Day"], ["LEISURE", "Leisure Day"], ["FREE_DAY", "Free Day"]];
export const mealTypes = [["BREAKFAST", "Breakfast"], ["LUNCH", "Lunch"], ["DINNER", "Dinner"]];

const noMeal = "No Meal";
const mealLabels = [...mealTypes.map(([, label]) => label), noMeal];

function MealCheckboxes({ value = "", onChange }) {
  const parts = value.split(/\s*(?:[,;+/&|]|\band\b)\s*/i).map((part) => part.trim().toLowerCase().replaceAll("_", " ")).filter(Boolean);
  const selected = new Set(mealLabels.filter((label) => parts.includes(label.toLowerCase())));
  const hasLegacyText = parts.some((part) => !mealLabels.some((label) => label.toLowerCase() === part)) ||
    (selected.has(noMeal) && selected.size > 1);
  if (selected.size > 1) selected.delete(noMeal);

  const toggle = (label, checked) => {
    if (checked) {
      if (label === noMeal) selected.clear();
      else selected.delete(noMeal);
      selected.add(label);
    } else {
      selected.delete(label);
    }
    onChange(mealLabels.filter((option) => selected.has(option)).join(", "));
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5! text-sm font-semibold text-slate-800">Meal</legend>
      <div className="flex min-h-11 min-w-0 items-center gap-3 overflow-x-auto px-1! py-2!">
        {mealLabels.map((label) => (
          <label key={label} className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm text-slate-800">
            <input type="checkbox" checked={selected.has(label)} onChange={(event) => toggle(label, event.target.checked)}
              className="size-4 accent-[#073F52]" />
            {label}
          </label>
        ))}
      </div>
      {hasLegacyText && <p className="wrap-anywhere text-xs text-slate-600">Saved meal text: {value}. Changing a checkbox replaces this text.</p>}
    </fieldset>
  );
}

export default function ItineraryDayCard({ day, update, remove, number, showDate, readOnlyDate }) {
  return (
    <section aria-labelledby={"itinerary-day-" + day.key} className={cardClass + " grid gap-4"}>
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 pb-3!">
        <span className="grid size-9 place-items-center rounded-lg bg-[#E9F6F9] text-[#073F52]">
          <CalendarDays size={18} aria-hidden="true" />
        </span>
        <h3 id={"itinerary-day-" + day.key} className="font-semibold text-[#073F52]">Day {number}</h3>
        {remove && <button type="button" onClick={remove} aria-label={"Remove Day " + number}
          className="ml-auto! inline-flex min-h-10 items-center gap-1 rounded-lg px-2! text-sm font-semibold text-red-700 hover:bg-red-50">
          <Trash2 size={16} aria-hidden="true" /> Remove Day
        </button>}
      </header>
      {showDate && <Field label="Date" type="date" value={day.date ?? ""} readOnly={readOnlyDate}
        onChange={(value) => update("date", value)} />}
      <Field label="Day Summary" value={day.dayTitle} onChange={(value) => update("dayTitle", value)} />
      <RichDescription label="Day Description" value={day.description} onChange={(value) => update("description", value)} />
      <div className={gridClass}>
       <div className="min-w-0">
  <label className="mb-1.5 block text-sm font-semibold text-slate-800">
    Transfer Type
  </label>

  <select
    value={day.transferType?.toUpperCase() || ""}
    onChange={(event) => update("transferType", event.target.value)}
    className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3! text-sm text-slate-800 outline-none focus:border-[#073F52] focus:ring-2 focus:ring-[#073F52]/10"
  >
    <option value="">Select Transfer Type</option>
    <option value="PUBLIC">Public</option>
    <option value="PRIVATE">Private</option>
  </select>
</div>
        <MealCheckboxes value={day.meal} onChange={(value) => update("meal", value)} />
      </div>
      <RichDescription label="Remarks" value={day.remarks} onChange={(value) => update("remarks", value)} />
      <ImageFields label="Day Images" images={day.images} files={day.files}
        setImages={(value) => update("images", value)} setFiles={(value) => update("files", value)} />
    </section>
  );
}
