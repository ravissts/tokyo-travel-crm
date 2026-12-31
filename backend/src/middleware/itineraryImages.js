const multer = require("multer");

const imageField = /^days\[[1-9]\d*\]\[images\]$/;
const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!imageField.test(file.fieldname) || !file.mimetype.startsWith("image/")) {
      return callback(new Error("Use image files in days[dayNumber][images]"));
    }
    callback(null, true);
  },
}).any();

const itineraryImages = (versionField = "__v") => (req, res, next) => {
  if (!req.is("multipart/form-data")) return next();

  uploadImages(req, res, (error) => {
    if (error) return res.status(400).json({ success: false, message: error.message });
    try {
      if (req.body.days !== undefined) req.body.days = JSON.parse(req.body.days);
      if (req.body[versionField] !== undefined) req.body[versionField] = JSON.parse(req.body[versionField]);
      next();
    } catch {
      res.status(400).json({ success: false, message: "Invalid multipart itinerary data" });
    }
  });
};

module.exports = itineraryImages;
