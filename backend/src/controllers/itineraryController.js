
const Itinerary = require("../models/Itinerary");
const ItineraryCounter = require("../models/ItineraryCounter");

// CREATE ITINERARY
const createItinerary = async (req, res) => {
  try {
    const {
      title,
      client,
      assignedAgent,
      tourType,
      destinations,
      startDate,
      endDate,
      travelers,
      overview,
      highlights,
      coverImage,
      gallery,
    } = req.body;

    // Validate required fields
    if (
      !title ||
      !client ||
      !assignedAgent ||
      !tourType ||
      !startDate ||
      !endDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields",
      });
    }

    // Validate travel dates
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (
      isNaN(start.getTime()) ||
      isNaN(end.getTime()) ||
      end < start
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid travel dates",
      });
    }

    // Calculate total days and nights
    const startUTC = Date.UTC(
      start.getUTCFullYear(),
      start.getUTCMonth(),
      start.getUTCDate()
    );

    const endUTC = Date.UTC(
      end.getUTCFullYear(),
      end.getUTCMonth(),
      end.getUTCDate()
    );

    const totalNights = Math.round(
      (endUTC - startUTC) / (1000 * 60 * 60 * 24)
    );

    const totalDays = totalNights + 1;

    // Validate travelers
    const adults = Number(travelers?.adults || 0);
    const children = Number(travelers?.children || 0);
    const infants = Number(travelers?.infants || 0);

    if (
      adults < 0 ||
      children < 0 ||
      infants < 0 ||
      !Number.isInteger(adults) ||
      !Number.isInteger(children) ||
      !Number.isInteger(infants)
    ) {
      return res.status(400).json({
        success: false,
        message: "Traveler counts must be non-negative whole numbers",
      });
    }

    // Generate unique itinerary ID
    const itineraryId =
      await ItineraryCounter.generateItineraryId();

    // Generate itinerary days automatically
    const days = [];

    for (let i = 0; i < totalDays; i++) {
      const date = new Date(start);

      date.setUTCDate(date.getUTCDate() + i);

      days.push({
        dayNumber: i + 1,
        date,
        dayTitle: `Day ${i + 1}`,
        dayType: "REGULAR",
        activities: [],
      });
    }

    // Create itinerary
    const itinerary = await Itinerary.create({
      itineraryId,
      title,
      client,
      assignedAgent,
      tourType,
      destinations,
      startDate,
      endDate,
      totalDays,
      totalNights,

      travelers: {
        adults,
        children,
        infants,
        totalTravelers: adults + children + infants,
      },

      overview,
      highlights,
      coverImage,
      gallery,
      days,

      status: "DRAFT",
      createdBy: req.user?._id || req.user?.id,
    });

    const populatedItinerary = await Itinerary.findById(itinerary._id);

    return res.status(201).json({
      success: true,
      message: "Itinerary created successfully",
      data: populatedItinerary,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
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
      .sort({ createdAt: -1 })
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

// // UPDATE ITINERARY
const updateItinerary = async (req, res) => {
  try {
    const { id } = req.params;

    const itinerary = await Itinerary.findById(id);

    if (!itinerary) {
      return res.status(404).json({
        success: false,
        message: "Itinerary not found",
      });
    }

    const updatedItinerary = await Itinerary.findByIdAndUpdate(
      id,
      {
        ...req.body,
        updatedBy: req.user?._id || req.user?.id,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Itinerary updated successfully",
      data: updatedItinerary,
    });
  } catch (error) {
    return res.status(500).json({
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
