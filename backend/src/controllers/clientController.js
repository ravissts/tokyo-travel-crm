
const Client = require("../models/Client");
const ClientCounter = require("../models/ClientCounter");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const { isObjectIdOrHexString } = require("mongoose");
const { assignmentSummaries, withAssignmentTransaction, applyAssignments } = require("./clientItineraryController");

// ======================================
// CREATE CLIENT
// ======================================

const duplicateContactMessages = {
  email: "A client with this email address already exists.",
  mobileNumber: "A client with this mobile number already exists.",
};

const duplicateClientResponse = (res, fields) => res.status(409).json({
  success: false,
  message: "A client with these contact details already exists.",
  errors: Object.fromEntries(fields.map((field) => [field, duplicateContactMessages[field]])),
});

const normalizeContacts = (email, mobile) => ({
  email: typeof email === "string" ? email.trim().toLowerCase() : "",
  mobileNumber: ["number", "string"].includes(typeof mobile) ? String(mobile).trim() : "",
});

const findDuplicateContacts = async (email, mobileDigits, session) => {
  const query = Client.aggregate([
    { $project: {
      email: { $eq: [{ $toLower: { $trim: { input: { $ifNull: ["$email", ""] } } } }, { $literal: email }] },
      mobileNumber: { $eq: [{ $reduce: {
        input: { $regexFindAll: { input: { $toString: { $ifNull: ["$mobileNumber", ""] } }, regex: "[0-9]+" } },
        initialValue: "", in: { $concat: ["$$value", "$$this.match"] },
      } }, mobileDigits] },
    } },
    { $match: { $or: [{ email: true }, { mobileNumber: true }] } },
    { $group: { _id: null, email: { $max: "$email" }, mobileNumber: { $max: "$mobileNumber" } } },
  ]);
  const [duplicates] = await (session ? query.session(session) : query);
  return duplicates ? Object.keys(duplicateContactMessages).filter((field) => duplicates[field]) : [];
};

const checkClientContacts = async (req, res) => {
  const { email, mobileNumber } = normalizeContacts(req.body?.email, req.body?.mobileNumber);
  const mobileDigits = mobileNumber.replace(/\D/g, "");
  if (!email || !mobileDigits) return res.status(400).json({ success: false, message: "Provide an email and mobile number." });
  try {
    const fields = await findDuplicateContacts(email, mobileDigits);
    if (fields.length) return duplicateClientResponse(res, fields);
    return res.json({ success: true });
  } catch (error) {
    console.error("Check Client Contacts Error:", error);
    return res.status(500).json({ success: false, message: "Unable to check client contact details." });
  }
};

const createClient = async (req, res) => {
  try {
    const {
      fullName,
      email: submittedEmail,
      mobileNumber: submittedMobile,
      alternateNumber,
      address,
      city,
      numberOfAdults,
      numberOfChildren,
      numberOfInfants,
      assignedAgent,
      status,
      specialRequirements,
      internalNotes,
    } = req.body;

    const { email, mobileNumber } = normalizeContacts(submittedEmail, submittedMobile);
    const mobileDigits = mobileNumber.replace(/\D/g, "");

    // Required field validation
    if (
      typeof fullName !== "string" || !fullName.trim() ||
      !/^[^\s@]+@[^\s@]+$/.test(email) ||
      !mobileDigits ||
      [numberOfAdults, numberOfChildren, numberOfInfants].some((value) =>
        !["string", "number"].includes(typeof value) || String(value).trim() === "" ||
        !Number.isInteger(Number(value)) || Number(value) < 0) ||
      !assignedAgent
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields",
      });
    }

    // Check assigned user
    const agent = await User.findById(assignedAgent);

    if (!agent) {
      return res.status(404).json({
        success: false,
        message: "Assigned agent not found",
      });
    }

    const client = await Client.db.transaction(async (session) => {
      // Write the shared counter first so concurrent creates cannot both pass the duplicate check.
      const counter = await ClientCounter.findOneAndUpdate(
        { name: "client" },
        { $inc: { sequence: 1 }, $setOnInsert: { name: "client" } },
        { returnDocument: "after", upsert: true, session }
      );

      const fields = await findDuplicateContacts(email, mobileDigits, session);
      if (fields.length) {
        throw Object.assign(new Error("Duplicate client contact details"), { duplicateContactFields: fields });
      }

      return new Client({
        clientId: `CL-${String(counter.sequence).padStart(5, "0")}`,
        fullName,
        email,
        mobileNumber,
        alternateNumber,
        address,
        city,
        numberOfAdults,
        numberOfChildren,
        numberOfInfants,
        assignedAgent,
        status,
        specialRequirements,
        internalNotes,
      }).save({ session });
    });

    res.status(201).json({
      success: true,
      message: "Client created successfully",
      client,
    });
  } catch (error) {
    if (error.duplicateContactFields) return duplicateClientResponse(res, error.duplicateContactFields);
    if (error.code === 11000) {
      const keys = error.keyPattern ?? error.keyValue ?? {};
      const fields = Object.keys(duplicateContactMessages).filter((field) => Object.hasOwn(keys, field));
      if (fields.length) return duplicateClientResponse(res, fields);
      return res.status(409).json({
        success: false,
        message: "A client record conflicted during creation. Please try again.",
      });
    }
    console.error("Create Client Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create client",
      error: error.message,
    });
  }
};

// ======================================
// GET ALL CLIENTS
// ======================================


const getClients = async (req, res) => {
  try {
    const {
      search,
      status,
      assignedAgent,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {
      isDeleted: false,
    };

    // Search
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
        { mobileNumber: { $regex: search, $options: "i" } },
        { clientId: { $regex: search, $options: "i" } },
      ];
    }

    // Status Filter
    if (status) {
      filter.status = status;
    }

    // Assigned Agent Filter
    if (assignedAgent) {
      filter.assignedAgent = assignedAgent;
    }

    const currentPage = Math.max(1, Number(page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(limit) || 10));

    // Filtered Total
    const total = await Client.countDocuments(filter);

    // Fetch Current Page
    const clients = await Client.find(filter)
      .populate("assignedAgent", "name email")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * perPage)
      .limit(perPage);

    // Overall Dashboard Statistics
    const activeFilter = { isDeleted: false };

    const [
      totalClients,
      newEnquiries,
      interested,
      confirmed,
    ] = await Promise.all([
      Client.countDocuments(activeFilter),
      Client.countDocuments({
        ...activeFilter,
        status: "NEW_ENQUIRY",
      }),
      Client.countDocuments({
        ...activeFilter,
        status: "INTERESTED",
      }),
      Client.countDocuments({
        ...activeFilter,
        status: "CONFIRMED",
      }),
    ]);

    res.status(200).json({
      success: true,
      total,
      currentPage,
      totalPages: Math.ceil(total / perPage),
      clients: await assignmentSummaries(clients),
      stats: {
        totalClients,
        newEnquiries,
        interested,
        confirmed,
      },
    });
  } catch (error) {
    console.error("Get Clients Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch clients",
    });
  }
};


// ======================================
// GET SINGLE CLIENT
// ======================================

const getClientById = async (req, res) => {
  try {
    const client = await Client.findOne({
      _id: req.params.id,
      isDeleted: false,
    }).select("+heroImageUrl +heroImageUrls").populate("assignedAgent", "name email");

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Client not found",
      });
    }

    res.status(200).json({
      success: true,
      client: (await assignmentSummaries([client]))[0],
    });
  } catch (error) {
    console.error("Get Client Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch client",
    });
  }
};

// ======================================
// UPDATE CLIENT
// ======================================

const uploadClientHero = (file) => {
  const { cloud_name, api_key, api_secret } = cloudinary.config();
  if (!cloud_name || !api_key || !api_secret) {
    throw Object.assign(new Error("Hero image uploads require Cloudinary configuration."), { status: 503 });
  }

  return new Promise((resolve, reject) => {
    const options = {
      folder: "client-heroes",
      resource_type: "image",
      allowed_formats: ["jpg", "jpeg", "png", "webp", "gif"],
    };
    cloudinary.uploader.upload_stream(options, (error, asset) => {
      if (error) reject(Object.assign(new Error("Unable to upload the hero image."), { status: 502 }));
      else resolve(asset);
    }).end(file.buffer);
  });
};

const updateClient = async (req, res) => {
  const uploadedHeroes = [];
  const heroFiles = req.files ?? [];
  let saved = false;
  try {
    const {
      fullName,
      email,
      mobileNumber,
      alternateNumber,
      address,
      city,
      numberOfAdults,
      numberOfChildren,
      numberOfInfants,
      assignedAgent,
      status,
      specialRequirements,
      internalNotes,
      itineraryChanges,
      removeHeroImage,
    } = req.body;

    if (removeHeroImage !== undefined && removeHeroImage !== true) {
      return res.status(400).json({ success: false, message: "Invalid hero image removal request." });
    }

    let add = [];
    let remove = [];
    if (itineraryChanges !== undefined) {
      const changes = itineraryChanges ?? {};
      if (![changes.add, changes.remove].every((ids) => Array.isArray(ids) && ids.every(isObjectIdOrHexString))) {
        return res.status(400).json({ success: false, message: "Valid itinerary IDs are required." });
      }
      add = [...new Set(changes.add.map((id) => id.toLowerCase()))];
      remove = [...new Set(changes.remove.map((id) => id.toLowerCase()))];
      if (add.some((id) => remove.includes(id))) {
        return res.status(400).json({ success: false, message: "An itinerary cannot be added and removed in the same update." });
      }
    }

    // Validate assigned agent if provided
    if (assignedAgent) {
      const agent = await User.findById(assignedAgent);

      if (!agent) {
        return res.status(404).json({
          success: false,
          message: "Assigned agent not found",
        });
      }
    }

    // Update only allowed fields
    const updates = {
      fullName,
      email,
      mobileNumber,
      alternateNumber,
      address,
      city,
      numberOfAdults,
      numberOfChildren,
      numberOfInfants,
      assignedAgent,
      status,
      specialRequirements,
      internalNotes,
    };

    const filter = { _id: req.params.id, isDeleted: false };
    const save = async (session) => {
      const query = Client.findOne(filter).session(session ?? null);
      if (heroFiles.length || removeHeroImage) query.select("+heroImageUrl +heroImageUrls");
      const client = await query;
      if (!client) throw Object.assign(new Error("Client not found"), { status: 404 });
      for (const [key, value] of Object.entries(updates)) {
        if (value !== undefined) client[key] = value;
      }
      if (heroFiles.length) {
        const existingImages = removeHeroImage ? [] : (
          client.heroImageUrls?.length ? client.heroImageUrls : [client.heroImageUrl].filter(Boolean)
        );
        if (existingImages.length + heroFiles.length > 10) {
          throw Object.assign(new Error("You can add up to 10 hero images in total."), { status: 400 });
        }
        await client.validate();
        for (const file of heroFiles.slice(uploadedHeroes.length)) {
          uploadedHeroes.push(await uploadClientHero(file));
        }
        client.heroImageUrls = [...existingImages, ...uploadedHeroes.map((asset) => asset.secure_url)];
        client.heroImageUrl = undefined;
      } else if (removeHeroImage) {
        client.heroImageUrls = undefined;
        client.heroImageUrl = undefined;
      }
      await client.save(session ? { session } : undefined);
      if (session) {
        await applyAssignments(client, add, remove, session);
        const retired = new Set([...add, ...remove]);
        client.itineraries = client.itineraries.filter((id) => !retired.has(String(id)));
      }
      return client;
    };

    const client = add.length || remove.length ? await withAssignmentTransaction(save) : await save();
    saved = true;

    res.status(200).json({
      success: true,
      message: "Client updated successfully",
      client: (await assignmentSummaries([client]))[0],
    });
  } catch (error) {
    if (!saved && uploadedHeroes.length && !error.hasErrorLabel?.("UnknownTransactionCommitResult")) {
      const cleanup = await Promise.allSettled(uploadedHeroes.map((asset) => cloudinary.uploader.destroy(asset.public_id)));
      if (cleanup.some(({ status }) => status === "rejected")) {
        console.error("Could not clean up unsaved client hero images");
      }
    }
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    if (error.code === 11000) return res.status(409).json({ success: false, message: "This itinerary is already assigned to the client." });
    if (error.name === "DocumentNotFoundError" || error.name === "VersionError") {
      return res.status(409).json({ success: false, message: "This client changed while saving. Reload the client and try again." });
    }
    console.error("Update Client Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update client",
      error: error.message,
    });
  }
};

// ======================================
// DELETE CLIENT (SOFT DELETE)
// ======================================

const deleteClient = async (req, res) => {
  try {
    const client = await Client.findOne({
      _id: req.params.id,
      isDeleted: false,
    });

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Client not found",
      });
    }

    client.isDeleted = true;
    await client.save();

    res.status(200).json({
      success: true,
      message: "Client deleted successfully",
    });
  } catch (error) {
    console.error("Delete Client Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete client",
      error: error.message,
    });
  }
};

// ======================================
// EXPORT CONTROLLERS
// ======================================

const assignItinerary = async (req, res) => {
  const { id } = req.params;
  const { itineraryId } = req.body ?? {};
  if (!isObjectIdOrHexString(id) || !isObjectIdOrHexString(itineraryId)) {
    return res.status(400).json({ success: false, message: "A valid client ID and itinerary ID are required." });
  }

  try {
    const client = await withAssignmentTransaction(async (session) => {
      const current = await Client.findOne({ _id: id, isDeleted: false }).select("itineraries").session(session);
      if (!current) throw Object.assign(new Error("Client not found."), { status: 404 });
      const sourceId = itineraryId.toLowerCase();
      await applyAssignments(current, [sourceId], [], session);
      current.itineraries = current.itineraries.filter((id) => String(id) !== sourceId);
      return current;
    });
    const [summary] = await assignmentSummaries([client]);
    return res.status(200).json({ success: true, message: "Itinerary assigned.", itineraries: summary.itineraries });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    if (error.code === 11000) return res.status(409).json({ success: false, message: "This itinerary is already assigned to the client." });
    console.error("Assign Itinerary Error:", error);
    return res.status(500).json({ success: false, message: "Failed to assign itinerary." });
  }
};

module.exports = {
  checkClientContacts,
  createClient,
  getClients,
  getClientById,
  updateClient,
  deleteClient,
  assignItinerary,
};
