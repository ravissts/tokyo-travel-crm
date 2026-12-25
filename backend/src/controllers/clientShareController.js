const { createHmac, randomBytes } = require("node:crypto");
const jwt = require("jsonwebtoken");
const { isObjectIdOrHexString } = require("mongoose");
const Client = require("../models/Client");
const ClientAssignedItinerary = require("../models/ClientAssignedItinerary");
const Itinerary = require("../models/Itinerary");

const audience = "tokio-travel-client-share";
const signingKey = () => createHmac("sha256", process.env.JWT_SECRET).update(audience).digest();
const profileFields = "clientId fullName email mobileNumber alternateNumber city address numberOfAdults numberOfChildren numberOfInfants assignedAgent status specialRequirements createdAt";

const loadClientReport = async (clientId, { requireExistingMaster = false } = {}) => {
  const client = await Client.findOne({ _id: clientId, isDeleted: false })
    .select(profileFields).populate("assignedAgent", "name -_id").lean();
  if (!client) return null;
  const assignments = await ClientAssignedItinerary.find({ clientId })
    .select(requireExistingMaster ? "-clientId -revision -__v" : "-clientId -masterItineraryId -revision -__v")
    .populate("hotelNights.hotelId")
    .populate("hotelNights.rooming.mealPlanId")
    .sort({ _id: 1 })
    .lean();
  if (!requireExistingMaster || !assignments.length) return { client, itineraries: assignments };

  const masterIds = assignments.map(({ masterItineraryId }) => masterItineraryId);
  const masters = await Itinerary.find({ _id: { $in: masterIds }, isDeleted: { $ne: true } }).select("_id").lean();
  const existingMasterIds = new Set(masters.map(({ _id }) => String(_id)));
  const itineraries = assignments
    .filter(({ masterItineraryId }) => existingMasterIds.has(String(masterItineraryId)))
    .map(({ masterItineraryId, ...assignment }) => assignment);
  return { client, itineraries };
};

const protectResponse = (res) => res.set({
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
});
const notFound = (res) => res.status(404).json({ success: false, message: "Client not found." });

const getClientReport = async (req, res) => {
  protectResponse(res);
  if (!isObjectIdOrHexString(req.params.id)) return notFound(res);
  const data = await loadClientReport(req.params.id);
  if (!data) return notFound(res);
  return res.json({ success: true, data });
};



const getPublicClientReport = async (req, res) => {
  protectResponse(res);

  const clientCode = req.params.clientCode?.trim().toUpperCase();

  if (!clientCode) return notFound(res);

  const client = await Client.findOne({
    clientId: clientCode,
    isDeleted: false,
  }).select("_id heroImageUrl heroImageUrls").lean();

  if (!client) return notFound(res);

  const data = await loadClientReport(client._id, { requireExistingMaster: true });

  if (!data) return notFound(res);

  if (client.heroImageUrl) data.client.heroImageUrl = client.heroImageUrl;
  if (client.heroImageUrls?.length) data.client.heroImageUrls = client.heroImageUrls;
  return res.json({ success: true, data });
};

const createClientShare = async (req, res) => {
  protectResponse(res);
  const clientId = req.params.id;
  if (!isObjectIdOrHexString(clientId) || !await Client.exists({ _id: clientId, isDeleted: false })) return notFound(res);
  const token = jwt.sign({ clientId }, signingKey(), {
    algorithm: "HS256", audience, expiresIn: "7d", jwtid: randomBytes(24).toString("base64url"),
  });
  return res.status(201).json({ success: true, token });
};

const getSharedClient = async (req, res) => {
  protectResponse(res);
  let clientId;
  try {
    const token = req.get("X-Client-Share-Token");
    if (token && token.length <= 1024) {
      ({ clientId } = jwt.verify(token, signingKey(), { algorithms: ["HS256"], audience }));
    }
  } catch {
    // Invalid and expired tokens use the same response.
  }
  if (!isObjectIdOrHexString(clientId)) {
    return res.status(404).json({ success: false, message: "This share link is invalid or expired." });
  }
  const data = await loadClientReport(clientId);
  if (!data) return notFound(res);
  return res.json({ success: true, data });
};

module.exports = {
  getClientReport,
  createClientShare,
  getSharedClient,
  getPublicClientReport,
};
