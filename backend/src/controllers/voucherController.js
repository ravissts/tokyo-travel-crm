const { isObjectIdOrHexString, Types } = require("mongoose");
const Voucher = require("../models/Voucher");
const { richFields, maxRichTextLength, voucherResponse, sanitizeVoucherText } = require("../utils/voucherRichText");
const { isValidHotelPhoneNumber, hotelPhoneNumberMessage } = require("../utils/phoneNumber");
const { isValidEmailAddress } = require("../utils/emailAddress");

const counts = ["adults", "children", "infants"];
const typeCounts = new Map([["adult", "adults"], ["child", "children"], ["infant", "infants"]]);
const textFields = {
  hotelName: 250, hotelAddress: 1000, hotelPhone: 160, hotelEmail: 250,
  bookingReference: 250, leadGuest: 250, checkIn: 10, checkOut: 10,
};
const invalid = (message) => Object.assign(new Error(message), { status: 400 });
const failure = (res, status, message) => res.status(status).json({ success: false, message });

function readText(value, name, limit, required = true) {
  if (!required && value === undefined) return "";
  if (typeof value !== "string" || (required && !value.trim()) || value.trim().length > limit) {
    throw invalid(`Enter a valid ${name} (up to ${limit} characters).`);
  }
  return value.trim();
}

function readCounts(source) {
  return Object.fromEntries(counts.map((key) => {
    const value = source[key];
    if (!Number.isSafeInteger(value) || value < 0 || value > 999) {
      throw invalid(`Enter a whole number from 0 to 999 for ${key}.`);
    }
    return [key, value];
  }));
}

function readDate(value) {
  const date = new Date(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) {
    throw invalid("Enter valid check-in and check-out dates.");
  }
}

function readGuests(entries, totals) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 2997) {
    throw invalid("Enter at least one guest, with a maximum of 999 guests per type.");
  }
  const guests = new Map();
  const actual = { adults: 0, children: 0, infants: 0 };
  entries.forEach((entry, index) => {
    const { id, fullName, type } = entry ?? {};
    if (!Number.isSafeInteger(id) || id < 1 || guests.has(id)) {
      throw invalid("Each guest entry must have a unique identifier.");
    }
    if (!typeCounts.has(type)) throw invalid(`Select a guest type for guest ${index + 1}.`);
    guests.set(id, { id, fullName: readText(fullName, `full name for guest ${index + 1}`, 250), type });
    actual[typeCounts.get(type)]++;
  });
  if (counts.some((key) => totals[key] !== actual[key])) {
    throw invalid("Guest entries must match the selected adult, child and infant totals.");
  }
  return guests;
}

function readVoucher(body) {
  const fields = Object.fromEntries(Object.entries(textFields).map(([key, limit]) =>
    [key, readText(body[key], key, limit, key !== "hotelEmail")]));
  for (const key of richFields) {
    fields[key] = sanitizeVoucherText(readText(body[key], key, maxRichTextLength, false));
    if (fields[key].length > maxRichTextLength) throw invalid("A rich-text section is too long.");
  }
  readDate(fields.checkIn);
  readDate(fields.checkOut);
  if (fields.checkOut <= fields.checkIn) throw invalid("Check-out must be after check-in.");
  if (!isValidEmailAddress(fields.hotelEmail)) {
    throw invalid("Enter a valid hotel email address.");
  }
  if (!Array.isArray(body.rooms) || body.rooms.length < 1 || body.rooms.length > 100) {
    throw invalid("Enter between 1 and 100 rooms.");
  }
  const totals = readCounts(body);
  const guests = readGuests(body.guests, totals);
  const allocated = new Set();
  const rooms = body.rooms.map((room, index) => {
    const label = `room ${index + 1}`;
    if (!room || typeof room !== "object" || Array.isArray(room)) throw invalid(`Invalid ${label}.`);
    if (!Array.isArray(room.guestIds) || !room.guestIds.length || room.guestIds.length > guests.size) {
      throw invalid(`Assign at least one guest to ${label}, within the total party size.`);
    }
    const occupancy = { adults: 0, children: 0, infants: 0 };
    const guestNames = room.guestIds.map((id) => {
      const guest = guests.get(id);
      if (!guest) throw invalid(`Select guests from Guest Details for ${label}.`);
      if (allocated.has(id)) throw invalid("Each guest can be assigned to only one room.");
      allocated.add(id);
      occupancy[typeCounts.get(guest.type)]++;
      return guest.fullName;
    });
    return {
      ...occupancy,
      guestIds: room.guestIds,
      guestNames,
      category: readText(room.category, `category for ${label}`, 250),
      mealType: readText(room.mealType, `meal type for ${label}`, 250),
    };
  });
  if (allocated.size !== guests.size) {
    throw invalid("Assign every guest to a room before saving.");
  }
  return { ...fields, ...totals, guests: [...guests.values()], rooms };
}

function handleError(error, res) {
  if (error.status === 400) return failure(res, 400, error.message);
  if (error.name === "VersionError") return failure(res, 409, "This voucher changed. Reload it before editing.");
  if (error.name === "ValidationError") return failure(res, 400, "The voucher contains invalid fields.");
  console.error("E-Voucher error:", error.name, error.code);
  return failure(res, 500, "Unable to process the voucher.");
}

async function getVouchers(req, res) {
  const { page = "1", search = "" } = req.query;
  const pageNumber = Number(page);
  if (typeof page !== "string" || !/^\d+$/.test(page) || !Number.isSafeInteger(pageNumber)
    || pageNumber < 1 || pageNumber > 1_000_000 || typeof search !== "string" || search.length > 250) {
    return failure(res, 400, "Invalid voucher search or page.");
  }
  try {
    const filter = {};
    if (search.trim()) {
      const pattern = { $regex: RegExp.escape(search.trim()), $options: "i" };
      filter.$or = ["voucherNumber", "hotelName", "leadGuest", "bookingReference"].map((key) => ({ [key]: pattern }));
    }
    const pageSize = 20;
    const [vouchers, total] = await Promise.all([
      Voucher.find(filter).select("voucherNumber hotelName bookingReference leadGuest checkIn checkOut")
        .sort({ createdAt: -1, _id: -1 }).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
      Voucher.countDocuments(filter),
    ]);
    return res.json({ success: true, vouchers, total, pageSize });
  } catch (error) {
    return handleError(error, res);
  }
}

async function createVoucher(req, res) {
  try {
    const body = req.body ?? {};
    validateHotelPhone(body.hotelPhone);
    const _id = new Types.ObjectId();
    const voucher = await Voucher.create({
      ...readVoucher(body),
      _id,
      voucherNumber: `EV-${_id.toHexString().toUpperCase()}`,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });
    return res.status(201).json({ success: true, voucher: voucherResponse(voucher.toObject()) });
  } catch (error) {
    return handleError(error, res);
  }
}

function validateHotelPhone(value) {
  if (typeof value !== "string" || !isValidHotelPhoneNumber(value, true)) {
    throw invalid("Telephone: " + hotelPhoneNumberMessage);
  }
}

async function withVoucher(req, res, update = false) {
  if (!isObjectIdOrHexString(req.params.id)) return failure(res, 400, "Invalid voucher ID.");
  try {
    const voucher = await Voucher.findById(req.params.id);
    if (!voucher) return failure(res, 404, "Voucher not found.");
    if (update) {
      const body = req.body ?? {};
      if (!Number.isSafeInteger(body.__v)) throw invalid("A voucher version is required.");
      if (body.__v !== voucher.__v) return failure(res, 409, "This voucher changed. Reload it before editing.");
      if (Object.hasOwn(body, "hotelPhone")) validateHotelPhone(body.hotelPhone);
      voucher.set({ ...readVoucher({ ...voucherResponse(voucher.toObject()), ...body }), updatedBy: req.user._id });
      await voucher.save();
    }
    return res.json({ success: true, voucher: voucherResponse(voucher.toObject()) });
  } catch (error) {
    return handleError(error, res);
  }
}

module.exports = {
  getVouchers, createVoucher,
  getVoucher: (req, res) => withVoucher(req, res),
  updateVoucher: (req, res) => withVoucher(req, res, true),
};
