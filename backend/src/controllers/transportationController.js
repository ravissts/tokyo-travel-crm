
const { isObjectIdOrHexString } = require("mongoose");
const Transportation = require("../models/Transportation");
const cloudinary = require("../config/cloudinary");
const { isValidPhoneNumber, phoneNumberMessage } = require("../utils/phoneNumber");

// Upload image to Cloudinary
const uploadToCloudinary = (file) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "tokio-travel/transportation" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      }
    );

    stream.end(file.buffer);
  });
};

// Parse manually entered image URLs
const getImageUrls = (value) => {
  if (!value) return [];

  const urls = typeof value === "string" ? JSON.parse(value) : value;

  if (!Array.isArray(urls)) {
    throw new Error("Vehicle images must be an array");
  }

  return urls.map((url) => {
    if (typeof url !== "string" || !/^https?:\/\//i.test(url) || !URL.canParse(url)) {
      throw new Error("Invalid vehicle image URL");
    }

    return url.trim();
  });
};

// Get editable fields
const getTransportationFields = (body = {}) => {
  if (Object.hasOwn(body, "supplierContact") && !isValidPhoneNumber(body.supplierContact)) {
    throw new SyntaxError("Supplier Contact: " + phoneNumberMessage);
  }
  if (Object.hasOwn(body, "details")) {
    let details = body.details;
    if (typeof details === "string") {
      try { details = JSON.parse(details); } catch { details = null; }
    }
    if (details && Object.hasOwn(details, "driverContactNumber") && !isValidPhoneNumber(details.driverContactNumber)) {
      throw new SyntaxError("Driver Contact Number: " + phoneNumberMessage);
    }
  }
  const fields = {};
  const editableFields = [
    "transportationName",
    "transportationType",
    "vehicleType",
    "supplierName",
    "supplierContact",
    "description",
  ];

  editableFields.forEach((field) => {
    if (Object.hasOwn(body, field)) {
      fields[field] = body[field];
    }
  });

  if (Object.hasOwn(body, "seatingCapacity")) {
    fields.seatingCapacity = Number(body.seatingCapacity);
  }

  if (Object.hasOwn(body, "defaultPrice")) {
    fields.defaultPrice = Number(body.defaultPrice);
  }

  if (Object.hasOwn(body, "isActive")) {
    if (body.isActive === "true" || body.isActive === true) {
      fields.isActive = true;
    } else if (body.isActive === "false" || body.isActive === false) {
      fields.isActive = false;
    } else {
      throw new Error("Invalid status value");
    }
  }

  return fields;
};

// Create Transportation
const createTransportation = async (req, res) => {
  try {
    const fields = getTransportationFields(req.body);
    const manualImages = getImageUrls(req.body.vehicleImages);
    const uploadedImages = await Promise.all(
      (req.files || []).map(uploadToCloudinary)
    );

    const transportation = await Transportation.create({
      ...fields,
      vehicleImages: [...manualImages, ...uploadedImages],
    });

    res.status(201).json({
      success: true,
      message: "Transportation created successfully",
      transportation,
    });
  } catch (error) {
    if (error.name === "ValidationError" || error.name === "CastError" ||
        error.message === "Invalid vehicle image URL" ||
        error.message === "Invalid status value" ||
        error.message === "Vehicle images must be an array" ||
        error instanceof SyntaxError) {
      return res.status(400).json({ success: false, message: error.message });
    }

    console.error("Create Transportation Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create transportation",
    });
  }
};

// Get All Transportation
const getTransportations = async (req, res) => {
  try {
    const { search, status, transportationType } = req.query;
    const filter = {};

    if (typeof search === "string" && search.trim()) {
      filter.transportationName = {
        $regex: RegExp.escape(search.trim()),
        $options: "i",
      };
    }

    if (status === "active") filter.isActive = true;
    if (status === "inactive") filter.isActive = false;

    if (
      typeof transportationType === "string" &&
      transportationType.trim()
    ) {
      filter.transportationType = transportationType.trim();
    }

    const transportations = await Transportation.find(filter).sort({
      createdAt: -1,
      _id: -1,
    });

    res.status(200).json({
      success: true,
      total: transportations.length,
      transportations,
    });
  } catch (error) {
    console.error("Get Transportations Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch transportations",
    });
  }
};

// Get Single Transportation
const getTransportationById = async (req, res) => {
  const { id } = req.params;

  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid transportation ID",
    });
  }

  try {
    const transportation = await Transportation.findById(id);

    if (!transportation) {
      return res.status(404).json({
        success: false,
        message: "Transportation not found",
      });
    }

    res.status(200).json({ success: true, transportation });
  } catch (error) {
    console.error("Get Transportation Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch transportation",
    });
  }
};

// Update Transportation
const updateTransportation = async (req, res) => {
  const { id } = req.params;

  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid transportation ID",
    });
  }

  try {
    const transportation = await Transportation.findById(id);

    if (!transportation) {
      return res.status(404).json({
        success: false,
        message: "Transportation not found",
      });
    }

    const updates = getTransportationFields(req.body);

    const manualImages = Object.hasOwn(req.body, "vehicleImages")
      ? getImageUrls(req.body.vehicleImages)
      : transportation.vehicleImages;

    const uploadedImages = await Promise.all(
      (req.files || []).map(uploadToCloudinary)
    );

    Object.assign(transportation, updates);
    transportation.vehicleImages = [
      ...manualImages,
      ...uploadedImages,
    ];

    await transportation.save();

    res.status(200).json({
      success: true,
      message: "Transportation updated successfully",
      transportation,
    });
  } catch (error) {
    if (
      error.name === "ValidationError" ||
      error.name === "CastError" ||
      error.message === "Invalid vehicle image URL" ||
      error.message === "Invalid status value" ||
      error.message === "Vehicle images must be an array" ||
      error instanceof SyntaxError
    ) {
      return res.status(400).json({ success: false, message: error.message });
    }

    console.error("Update Transportation Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update transportation",
    });
  }
};

// Delete Transportation
const deleteTransportation = async (req, res) => {
  const { id } = req.params;

  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid transportation ID",
    });
  }

  try {
    const transportation = await Transportation.findByIdAndDelete(id);

    if (!transportation) {
      return res.status(404).json({
        success: false,
        message: "Transportation not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Transportation deleted successfully",
    });
  } catch (error) {
    console.error("Delete Transportation Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete transportation",
    });
  }
};

module.exports = {
  createTransportation,
  getTransportations,
  getTransportationById,
  updateTransportation,
  deleteTransportation,
};
