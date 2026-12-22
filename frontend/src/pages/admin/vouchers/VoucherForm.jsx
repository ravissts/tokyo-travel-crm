import { useEffect, useRef, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { getHotels } from "../../../services/hotelService";
import { getMealPlans } from "../../../services/mealPlanService";
import { createVoucher, updateVoucher } from "../../../services/voucherService";
import { buttonClass, cardClass, gridClass, inputClass, primaryClass, RichDescription } from "../itinerary/ItineraryFields";
import VoucherPage, { voucherPath } from "./VoucherPage";
import VoucherRecord from "./VoucherRecord";
import { countGuests, guestTypeLabels, guestTypes, nightsBetween, richSections } from "./voucherContent";
import { blankRoom, initialGuestAllocation } from "./voucherGuestForm";
import { isValidPhoneNumber, phoneInputProps, phoneNumberMessage } from "../../../utils/phoneNumber";
import useSaveNavigation from "../../../utils/useSaveNavigation";

const hotelFields = [
  ["hotelName", "Hotel Name", 250],
  ["hotelAddress", "Hotel Address", 1000],
  ["hotelPhone", "Telephone", undefined, "tel"],
  ["hotelEmail", "Hotel Email", 250, "email", false],
  ["bookingReference", "Booking Reference", 250],
];
const initialCounts = { adults: 1, children: 0, infants: 0 };

function Field({ label, value, onChange, type = "text", required, maxLength, list }) {
  const phoneInput = useRef(null);
  const changeValue = (event) => onChange(event.target.value);
  useEffect(() => {
    if (type === "tel") phoneInput.current?.setCustomValidity("");
  }, [type, value]);
  return (
    <label className="block min-w-0">
      <span className="mb-1.5! block text-sm font-semibold text-slate-800">{label}{required && " *"}</span>
      {type === "textarea" ? (
        <textarea className={inputClass} value={value ?? ""} onChange={(event) => onChange(event.target.value)} rows={3} maxLength={maxLength} required={required} />
      ) : (
        <input ref={type === "tel" ? phoneInput : undefined} className={inputClass} type={type} value={value ?? ""}
          {...(type === "tel" ? phoneInputProps(changeValue) : { onChange: changeValue })}
          required={required} maxLength={maxLength} min={type === "number" ? 0 : undefined} max={type === "number" ? 999 : undefined} list={list} />
      )}
    </label>
  );
}

function FormSection({ title, children }) {
  return (
    <section className={cardClass + " grid gap-4"}>
      <h3 className="text-lg font-bold text-[#063d54]">{title}</h3>
      {children}
    </section>
  );
}

function Counts({ values, onChange }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {Object.entries(guestTypes).map(([key, label]) => (
        <Field key={key} label={label} type="number" required value={values[key]} onChange={(value) => onChange(key, value)} />
      ))}
    </div>
  );
}

function VoucherFields({ voucher }) {
  const finishSave = useSaveNavigation();
  const roomKey = useRef(voucher?.rooms.length ?? 1);
  const submitting = useRef(false);
  const [fields, setFields] = useState(() => ({ ...initialCounts, ...voucher, ...initialGuestAllocation(voucher) }));
  const guestId = useRef(Math.max(0, ...fields.guests.map(({ id }) => id)) + 1);
  const [masters, setMasters] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.allSettled([getHotels({}, controller.signal), getMealPlans({ status: "active" }, controller.signal)]).then(([hotels, meals]) => {
      if (!controller.signal.aborted) setMasters({
        hotels: hotels.value?.hotels,
        meals: meals.value?.mealPlans,
        error: hotels.status === "rejected" || meals.status === "rejected",
      });
    });
    return () => controller.abort();
  }, []);

  const setField = (key, value) => setFields((current) => ({ ...current, [key]: value }));
  const setRoom = (id, key, value) => setFields((current) => ({
    ...current, rooms: current.rooms.map((room) => room.key === id ? { ...room, [key]: value } : room),
  }));
  const applyHotel = (id) => {
    const hotel = masters.hotels?.find((item) => item._id === id);
    if (hotel) setFields((current) => ({
      ...current, hotelName: hotel.hotelName, hotelAddress: hotel.address,
      hotelPhone: hotel.contactNumber, hotelEmail: hotel.email,
    }));
  };
  const addRoom = () => {
    const key = roomKey.current++;
    setFields((current) => ({ ...current, rooms: [...current.rooms, { ...blankRoom, key }] }));
  };
  const removeRoom = (id) => setFields((current) => ({ ...current, rooms: current.rooms.filter((room) => room.key !== id) }));
  const addGuest = () => {
    const id = guestId.current++;
    setFields((current) => ({ ...current, guests: [...current.guests, { id, fullName: "", type: "adult" }] }));
  };
  const setGuest = (id, key, value) => setFields((current) => ({
    ...current, guests: current.guests.map((guest) => guest.id === id ? { ...guest, [key]: value } : guest),
  }));
  const removeGuest = (id) => setFields((current) => ({
    ...current,
    guests: current.guests.filter((guest) => guest.id !== id),
    rooms: current.rooms.map((room) => ({ ...room, guestIds: room.guestIds.filter((guestId) => guestId !== id) })),
  }));
  const allocated = new Set(fields.rooms.flatMap((room) => room.guestIds));
  const guestOptions = fields.guests.map((guest, index) => ({
    ...guest,
    label: [`Guest ${index + 1}`, guest.fullName.trim(), guestTypeLabels[guest.type]].filter(Boolean).join(" · "),
  }));
  const guestById = new Map(guestOptions.map((guest) => [guest.id, guest]));
  const unassigned = guestOptions.filter(({ id }) => !allocated.has(id));
  const enteredCounts = countGuests(fields.guests);
  const leadGuest = fields.leadGuest ?? fields.guests[0].fullName;
  const namesAndCounts = (record) => Object.fromEntries(Object.keys(guestTypes).map((key) => [key, Number(record[key])]));
  const nights = nightsBetween(fields.checkIn, fields.checkOut);

  async function save(event) {
    event.preventDefault();
    if (submitting.current) return;
    if (!isValidPhoneNumber(fields.hotelPhone, true)) {
      setError("Telephone: " + phoneNumberMessage);
      return;
    }
    const totals = namesAndCounts(fields);
    if (Object.keys(guestTypes).some((key) => enteredCounts[key] !== totals[key])) {
      setError("Guest entries must match the selected adult, child and infant totals.");
      return;
    }
    if (unassigned.length || fields.rooms.some((room) => !room.guestIds.length)) {
      setError("Assign every guest to a room and add at least one guest to each room.");
      return;
    }
    submitting.current = true;
    setSaving(true);
    setError("");
    const booking = Object.fromEntries([
      ...hotelFields.map(([key]) => key), "checkIn", "checkOut", ...richSections.map(([key]) => key),
    ].map((key) => [key, fields[key]]));
    const payload = {
      ...booking,
      ...totals,
      leadGuest,
      guests: fields.guests,
      rooms: fields.rooms.map(({ guestIds, category, mealType }) => ({ guestIds, category, mealType })),
    };
    try {
      if (voucher) await updateVoucher(voucher._id, { ...payload, __v: voucher.__v });
      else await createVoucher(payload);
      finishSave(voucherPath, voucher ? "E-Voucher updated." : "E-Voucher created.", { showOnListing: true });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Unable to save the voucher.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save}>
      <fieldset disabled={saving} className="grid min-w-0 gap-5">
        <FormSection title="Accommodation Details">
          {masters.hotels?.length > 0 && (
            <label className="block max-w-md text-sm font-semibold text-slate-800">
              <span className="mb-1.5! block">Prefill from Hotel Master</span>
              <select className={inputClass} value="" onChange={(event) => applyHotel(event.target.value)}>
                <option value="">Select a hotel</option>
                {masters.hotels.map((hotel) => <option key={hotel._id} value={hotel._id}>{hotel.hotelName} {hotel.destinationCity && " · " + hotel.destinationCity}</option>)}
              </select>
            </label>
          )}
          {masters.error && <p role="status" className="text-sm text-slate-600">Some master records could not be loaded. You can enter hotel and meal details directly.</p>}
          <div className={gridClass}>
            {hotelFields.map(([key, label, limit, type, required = true]) => (
              <Field key={key} label={label} maxLength={limit} type={type} required={required} value={fields[key]} onChange={(value) => setField(key, value)} />
            ))}
          </div>
        </FormSection>
        <FormSection title="Guest Details">
          <Field label="Lead Guest Name" required maxLength={250} value={leadGuest} onChange={(value) => setField("leadGuest", value)} />
          <Counts values={fields} onChange={setField} />
          <p className="text-sm text-slate-600">
            Entered guests: {Object.entries(guestTypes).map(([key, label]) => `${enteredCounts[key]} ${label.toLowerCase()}`).join(", ")}.
          </p>
          {voucher && !voucher.guests?.length && <p className="text-sm text-slate-600">Review the guests carried over from the saved rooms and complete any missing names or types.</p>}
          {fields.guests.map((guest, index) => (
            <fieldset key={guest.id} className="grid min-w-0 gap-3 rounded-xl border border-slate-200 p-4!">
              <legend className="px-2! text-sm font-semibold text-[#063d54]">Guest {index + 1}</legend>
              <div className={gridClass}>
                <Field label="Guest Full Name" required maxLength={250} value={guest.fullName} onChange={(value) => setGuest(guest.id, "fullName", value)} />
                <label className="block min-w-0">
                  <span className="mb-1.5! block text-sm font-semibold text-slate-800">Guest Type *</span>
                  <select className={inputClass} required value={guest.type} onChange={(event) => setGuest(guest.id, "type", event.target.value)}>
                    <option value="">Select guest type</option>
                    {Object.entries(guestTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              </div>
              <button type="button" className={buttonClass + " w-fit"} disabled={fields.guests.length <= 1} onClick={() => removeGuest(guest.id)}>
                <Trash2 size={16} aria-hidden="true" /> Remove Guest {index + 1}
              </button>
            </fieldset>
          ))}
          <button type="button" className={buttonClass + " w-fit"} disabled={fields.guests.length >= 2997} onClick={addGuest}>
            <Plus size={17} aria-hidden="true" /> Add Guest
          </button>
        </FormSection>
        <FormSection title="Stay Details">
          <div className={gridClass}>
            <Field label="Check in Date" type="date" required value={fields.checkIn} onChange={(value) => setField("checkIn", value)} />
            <Field label="Check out Date" type="date" required value={fields.checkOut} onChange={(value) => setField("checkOut", value)} />
          </div>
          <div className="flex flex-wrap gap-6 text-sm font-semibold text-slate-700">
            <span>No of Nights: {nights > 0 ? nights : "—"}</span>
            <span>No of Rooms: {fields.rooms.length}</span>
          </div>
        </FormSection>
        <FormSection title="Room Allocation">
          <p className="text-sm text-slate-600">{unassigned.length} of {fields.guests.length} guests left to assign.</p>
          <datalist id="voucher-meal-types">{masters.meals?.map((meal) => <option key={meal._id} value={meal.name} />)}</datalist>
          {fields.rooms.map((room, index) => (
            <fieldset key={room.key} className="grid min-w-0 gap-4 rounded-xl border border-slate-200 p-4!">
              <legend className="px-2! text-sm font-semibold text-[#063d54]">Room {index + 1}</legend>
              <ul className="grid gap-2 text-sm text-slate-700">
                {room.guestIds.map((id) => (
                  <li key={id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="wrap-anywhere">{guestById.get(id)?.label}</span>
                    <button type="button" className={buttonClass} onClick={() => setRoom(room.key, "guestIds", room.guestIds.filter((guestId) => guestId !== id))}>
                      Unassign Guest
                    </button>
                  </li>
                ))}
              </ul>
              <label className="block min-w-0">
                <span className="mb-1.5! block text-sm font-semibold text-slate-800">Assign Guest to Room {index + 1}</span>
                <select className={inputClass} value="" disabled={!unassigned.length} onChange={(event) => setRoom(room.key, "guestIds", [...room.guestIds, Number(event.target.value)])}>
                  <option value="" disabled>{unassigned.length ? "Select a guest" : "No unassigned guests"}</option>
                  {unassigned.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <div className={gridClass}>
                <Field label="Room Category" required maxLength={250} value={room.category} onChange={(value) => setRoom(room.key, "category", value)} />
                <Field label="Meal Type" list="voucher-meal-types" required maxLength={250} value={room.mealType} onChange={(value) => setRoom(room.key, "mealType", value)} />
              </div>
              {fields.rooms.length > 1 && <button type="button" className={buttonClass + " w-fit"} onClick={() => removeRoom(room.key)}><Trash2 size={16} aria-hidden="true" /> Remove Room {index + 1}</button>}
            </fieldset>
          ))}
          <button type="button" className={buttonClass + " w-fit"} disabled={fields.rooms.length >= 100} onClick={addRoom}><Plus size={17} aria-hidden="true" /> Add Room</button>
        </FormSection>
        {richSections.map(([key, label]) => (
          <section key={key} className={cardClass} inert={saving}>
            <RichDescription label={label} value={fields[key]} onChange={(value) => setField(key, value)} />
          </section>
        ))}
        {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <Link className={buttonClass} to={voucherPath}>Cancel</Link>
          <button type="submit" className={primaryClass} disabled={saving}><Save size={17} aria-hidden="true" /> {saving ? "Saving..." : voucher ? "Save Changes" : "Save E-Voucher"}</button>
        </div>
      </fieldset>
    </form>
  );
}

export default function VoucherForm() {
  const { id } = useParams();
  return (
    <VoucherPage title={id ? "Edit E-Voucher" : "Add E-Voucher"}>
      {id ? <VoucherRecord id={id}>{({ voucher }) => <VoucherFields key={id} voucher={voucher} />}</VoucherRecord> : <VoucherFields />}
    </VoucherPage>
  );
}
