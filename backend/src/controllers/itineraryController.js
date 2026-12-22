
const Itinerary = require("../models/Itinerary");
const { buildItinerary, uploadImages, cleanupUploads } = require("../utils/itineraryContent");

// CREATE ITINERARY
const createItinerary = async (req, res) => {
  const uploaded = [];
  try {
    const { content } = buildItinerary(req.body ?? {});
    const itinerary = new Itinerary(content);
    await itinerary.validate();
    await uploadImages(req.files ?? [], itinerary, uploaded);
    await itinerary.save();

    return res.status(201).json({
      success: true,
      message: "Itinerary created successfully",
      data: itinerary,
    });
  } catch (error) {
    await cleanupUploads(uploaded);
    const status = error.status || (error instanceof SyntaxError || error.name === "ValidationError" ? 400 : 500);
    return res.status(status).json({ success: false, message: error.message });
  }
};


// GET ALL ITINERARIES WITH SEARCH, FILTER & PAGINATION
const getAllItineraries = async (req, res) => {
  try {
    const {
      search,
      status,
      tourType,
      page = 1,
      limit = 10,
    } = req.query;

    // Build filter query
    const filter = {};

    // Search by itinerary title or itinerary ID
    if (search) {
      filter.$or = [
        {
          title: {
            $regex: search,
            $options: "i",
          },
        },
        {
          itineraryId: {
            $regex: search,
            $options: "i",
          },
        },
      ];
    }

    // Filter by status
    if (status) {
      filter.status = status.toUpperCase();
    }

    // Filter by tour type
    if (tourType) {
      filter.tourType = tourType.toUpperCase();
    }

    // Pagination
    const currentPage = Math.max(1, parseInt(page, 10) || 1);
    const itemsPerPage = Math.min(
      100,
      Math.max(1, parseInt(limit, 10) || 10)
    );

    const skip = (currentPage - 1) * itemsPerPage;

    // Get total matching records
    const total = await Itinerary.countDocuments(filter);

    // Fetch itineraries
    const itineraries = await Itinerary.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(itemsPerPage);

    return res.status(200).json({
      success: true,
      total,
      currentPage,
      totalPages: Math.ceil(total / itemsPerPage),
      limit: itemsPerPage,
      data: itineraries,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// GET SINGLE ITINERARY
const getItineraryById = async (req, res) => {
  try {
    const { id } = req.params;

    const itinerary = await Itinerary.findById(id);

    if (!itinerary) {
      return res.status(404).json({
        success: false,
        message: "Itinerary not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: itinerary,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE ITINERARY
const updateItinerary = async (req, res) => {
  const uploaded = [];
  try {
    const { id } = req.params;
    const body = req.body ?? {};
    if (!Number.isSafeInteger(body.__v) || body.__v < 0) {
      return res.status(400).json({ success: false, message: "A valid itinerary version is required." });
    }
    const itinerary = await Itinerary.findById(id).lean();

    if (!itinerary) {
      return res.status(404).json({
        success: false,
        message: "Itinerary not found",
      });
    }

    if (itinerary.__v !== body.__v) {
      return res.status(409).json({ success: false, message: "This itinerary changed. Reload it before saving again." });
    }

    const { content } = buildItinerary(body, itinerary);
    const draft = new Itinerary(content);
    await draft.validate();
    await uploadImages(req.files ?? [], draft, uploaded);
    const fields = draft.toObject();
    delete fields._id;
    const updatedItinerary = await Itinerary.findOneAndUpdate(
      { _id: id, __v: body.__v },
      { $set: fields, $inc: { __v: 1 } },
      { new: true, runValidators: true }
    );
    if (!updatedItinerary) {
      await cleanupUploads(uploaded);
      return res.status(409).json({ success: false, message: "This itinerary changed. Reload it before saving again." });
    }

    return res.status(200).json({
      success: true,
      message: "Itinerary updated successfully",
      data: updatedItinerary,
    });
  } catch (error) {
    await cleanupUploads(uploaded);
    const status = error.status || (error instanceof SyntaxError || error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
    return res.status(status).json({
      success: false,
      message: error.message,
    });
  }
};


// DELETE ITINERARY
const deleteItinerary = async (req, res) => {
  try {
    const { id } = req.params;

    const itinerary = await Itinerary.findById(id);

    if (!itinerary) {
      return res.status(404).json({
        success: false,
        message: "Itinerary not found",
      });
    }

    await Itinerary.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: "Itinerary deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
module.exports = {
  createItinerary,
  getAllItineraries,
  getItineraryById,
  updateItinerary,
  deleteItinerary,
};
