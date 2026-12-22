
const express = require("express");
const multer = require("multer");
const itineraryImages = require("../middleware/itineraryImages");

const {
  getClientItinerary,
  updateClientItinerary,
} = require("../controllers/clientItineraryController");


const {
  getClientReport,
  createClientShare,
  getSharedClient,
  getPublicClientReport,
} = require("../controllers/clientShareController");

const {
  createClient,
  checkClientContacts,
  getClients,
  getClientById,
  updateClient,
  deleteClient,
  assignItinerary,
} = require("../controllers/clientController");

const {
  protect,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

const uploadHeroImage = multer({
  storage: multer.memoryStorage(),
  limits: { files: 10, fileSize: 5 * 1024 * 1024, fields: 1 },
  fileFilter: (_req, file, callback) => {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      return callback(new Error("Choose a JPEG, PNG, WebP, or GIF image."));
    }
    callback(null, true);
  },
}).array("heroImage", 10);

const parseHeroImage = (req, res, next) => {
  if (!req.is("multipart/form-data")) return next();

  uploadHeroImage(req, res, (error) => {
    if (error) {
      const message = error.code === "LIMIT_FILE_SIZE"
        ? "Each hero image must be 5 MB or smaller."
        : error.code === "LIMIT_FILE_COUNT" ? "Select up to 10 hero images." : error.message;
      return res.status(400).json({ success: false, message });
    }
    try {
      const data = JSON.parse(req.body.clientData);
      if (!data || typeof data !== "object" || Array.isArray(data) || !req.files?.length) {
        throw new Error("Client details and a hero image are required.");
      }
      req.body = data;
      next();
    } catch {
      res.status(400).json({ success: false, message: "Client details and a hero image are required." });
    }
  });
};

// Public share route: token verification happens inside getSharedClient
router.get("/shared", getSharedClient);

router.get("/public/:clientCode", getPublicClientReport);

// Admin protected routes
router.use(protect, authorizeRoles("ADMIN"));

router.get("/", getClients);
router.post("/check-contacts", checkClientContacts);
router.post("/", createClient);

router.get("/:id/report", getClientReport);
router.post("/:id/share", createClientShare);

router.post("/:id/itineraries", assignItinerary);

router.get("/:id/itineraries/:assignmentId", getClientItinerary);
router.patch(
  "/:id/itineraries/:assignmentId",
  itineraryImages("revision"),
  updateClientItinerary
);

router.get("/:id", getClientById);
router.patch("/:id", parseHeroImage, updateClient);
router.delete("/:id", deleteClient);

module.exports = router;
