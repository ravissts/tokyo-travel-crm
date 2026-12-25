const { isObjectIdOrHexString } = require("mongoose");
const sanitizeHtml = require("sanitize-html");
const Hotel = require("../models/Hotel");
const cloudinary = require("../config/cloudinary");
const { isValidHotelPhoneNumber, hotelPhoneNumberMessage } = require("../utils/phoneNumber");
const { isValidEmailAddress } = require("../utils/emailAddress");

const editableFields = [
  "hotelName",
  "address",
  "contactNumber",
  "email",
  "description",
  "images",
  "category",
  "starRating",
  "destinationCity",
  "country",
  "location",
  "googleMapsUrl",
];

const hotelProjection = "-amenities -cancellationPolicy";

const cleanDescription = (value) => sanitizeHtml(value, {
  allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "h1", "h2", "h3", "ul", "ol", "li", "a", "span", "blockquote", "pre", "code", "hr"],
  allowedAttributes: { a: ["href"], p: ["style"], h1: ["style"], h2: ["style"], h3: ["style"], span: ["style"], ol: ["start"] },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
  allowedStyles: {
    "*": { "text-align": [/^(left|center|right|justify)$/] },
    span: { color: [/^#[0-9a-f]{3,8}$/i, /^rgba?\([0-9.,\s]+\)$/i] },
  },
});

const hotelResponse = (hotel) => {
  const data = hotel.toObject();
  return {
    ...data,
    location: data.location ?? [data.destinationCity, data.country].filter(Boolean).join(", "),
    description: cleanDescription(data.description ?? ""),
  };
};

const getHotelFields = (req) => {
  const body = req.body ?? {};
  const fields = {};

  for (const field of editableFields) {
    if (Object.hasOwn(body, field)) {
      fields[field] = body[field];
    }
  }

  if (Object.hasOwn(fields, "contactNumber") && !isValidHotelPhoneNumber(fields.contactNumber)) {
    throw new SyntaxError("Contact Number: " + hotelPhoneNumberMessage);
  }
  if (Object.hasOwn(fields, "email") && !isValidEmailAddress(fields.email)) {
    throw new SyntaxError("Enter a valid hotel email address.");
  }

  if (Object.hasOwn(fields, "location") && typeof fields.location !== "string") {
    throw new SyntaxError("Location must be text");
  }
  if (Object.hasOwn(fields, "description")) {
    if (typeof fields.description !== "string") throw new SyntaxError("Description must be text");
    fields.description = cleanDescription(fields.description);
  }
  if (req.is("multipart/form-data")) {
    if (Object.hasOwn(fields, "images")) fields.images = JSON.parse(fields.images);
    if (fields.category === "") fields.category = null;
  }
  if (Object.hasOwn(fields, "images") &&
    (!Array.isArray(fields.images) || fields.images.some((url) => typeof url !== "string"))) {
    throw new SyntaxError("Images must be an array of URLs");
  }

  return fields;
};

const uploadHotelImages = async (files, uploaded) => {
  if (!files?.length) return [];

  const config = cloudinary.config();
  if (!config.cloud_name || !config.api_key || !config.api_secret) {
    throw Object.assign(new Error("Hotel file uploads require Cloudinary configuration"), { status: 503 });
  }

  for (const file of files) {
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream({ folder: "hotels", resource_type: "image" }, (error, asset) => {
        if (error) reject(error);
        else resolve(asset);
      }).end(file.buffer);
    });
    uploaded.push(result);
  }

  return uploaded.map(({ secure_url }) => secure_url);
};

const handleSaveError = async (error, res, uploaded) => {
  await Promise.allSettled(uploaded.map(({ public_id }) => cloudinary.uploader.destroy(public_id)));
  if (error instanceof SyntaxError || error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ success: false, message: error.message });
  }
  if (error.status === 503) {
    return res.status(503).json({ success: false, message: error.message });
  }
  if (error.http_code === 403) {
    return res.status(502).json({ success: false, message: "Cloudinary denied the upload. Check the API key's permission to create assets." });
  }

  console.error("Save Hotel Error:", error.message);
  return res.status(500).json({ success: false, message: "Failed to save hotel" });
};

// Create Hotel
const createHotel = async (req, res) => {
  const uploaded = [];
  try {
    const hotel = new Hotel(getHotelFields(req));
    await hotel.validate();
    hotel.images.push(...await uploadHotelImages(req.files, uploaded));
    await hotel.save();

    res.status(201).json({
      success: true,
      message: "Hotel created successfully",
      hotel: hotelResponse(hotel),
    });
  } catch (error) {
    return handleSaveError(error, res, uploaded);
  }
};

// Get All Active Hotels
const getHotels = async (req, res) => {
  try {
    const { search, destinationCity, category } = req.query;
    const filter = { isDeleted: false };

    if (typeof search === "string" && search.trim()) {
      filter.hotelName = { $regex: RegExp.escape(search.trim()), $options: "i" };
    }

    if (typeof destinationCity === "string" && destinationCity.trim()) {
      filter.destinationCity = {
        $regex: `^${RegExp.escape(destinationCity.trim())}$`,
        $options: "i",
      };
    }

    if (typeof category === "string" && category.trim()) {
      filter.category = category.trim();
    }

    const hotels = await Hotel.find(filter, hotelProjection).sort({ createdAt: -1, _id: -1 });

    res.status(200).json({ success: true, total: hotels.length, hotels: hotels.map(hotelResponse) });
  } catch (error) {
    console.error("Get Hotels Error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch hotels" });
  }
};

// Get Single Hotel
const getHotelById = async (req, res) => {
  const { id } = req.params;

  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: "Invalid hotel ID" });
  }

  try {
    const hotel = await Hotel.findOne({ _id: id, isDeleted: false }, hotelProjection);

    if (!hotel) {
      return res.status(404).json({ success: false, message: "Hotel not found" });
    }

    res.status(200).json({ success: true, hotel: hotelResponse(hotel) });
  } catch (error) {
    console.error("Get Hotel Error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch hotel" });
  }
};

// Update Hotel
const updateHotel = async (req, res) => {
  const { id } = req.params;
  const uploaded = [];

  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: "Invalid hotel ID" });
  }

  try {
    const updates = getHotelFields(req);
    const hotel = await Hotel.findOne(
      { _id: id, isDeleted: false },
      hotelProjection
    );

    if (!hotel) {
      return res.status(404).json({ success: false, message: "Hotel not found" });
    }

    hotel.set(updates);
    await hotel.validate();
    const urls = await uploadHotelImages(req.files, uploaded);
    if (urls.length) hotel.images.push(...urls);
    await hotel.save();

    res.status(200).json({
      success: true,
      message: "Hotel updated successfully",
      hotel: hotelResponse(hotel),
    });
  } catch (error) {
    return handleSaveError(error, res, uploaded);
  }
};

// Delete Hotel (Soft Delete)
const deleteHotel = async (req, res) => {
  const { id } = req.params;

  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: "Invalid hotel ID" });
  }

  try {
    const result = await Hotel.updateOne(
      { _id: id, isDeleted: false },
      { $set: { isDeleted: true } }
    );

    if (!result.matchedCount) {
      return res.status(404).json({ success: false, message: "Hotel not found" });
    }

    res.status(200).json({ success: true, message: "Hotel deleted successfully" });
  } catch (error) {
    console.error("Delete Hotel Error:", error);
    res.status(500).json({ success: false, message: "Failed to delete hotel" });
  }
};

module.exports = {
  createHotel,
  getHotels,
  getHotelById,
  updateHotel,
  deleteHotel,
};
