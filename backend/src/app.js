
const express = require("express");
const cors = require("cors");
const { existsSync } = require("node:fs");
const path = require("node:path");

const userRoutes = require("./routes/userRoutes");
const clientRoutes = require("./routes/clientRoutes");
const itineraryRoutes = require("./routes/itineraryRoutes");
const hotelRoutes = require("./routes/hotelRoutes");
const mealPlanRoutes = require("./routes/mealPlanRoutes");
const transportationRoutes = require("./routes/transportationRoutes");
const voucherRoutes = require("./routes/voucherRoutes");
const packageDetailsRoutes = require("./routes/packageDetailsRoutes");

const app = express();

// Middleware
app.use(cors());
app.use("/api/vouchers", voucherRoutes);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));


// Routes
app.use("/api/users", userRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/itineraries", itineraryRoutes);
app.use("/api/hotels", hotelRoutes);
app.use("/api/meal-plans", mealPlanRoutes);
app.use("/api/transportations", transportationRoutes);
app.use("/api/package-details", packageDetailsRoutes);

const apiHealth = (req, res) => {
  res.status(200).json({
    success: true,
    message: "Tokio Travel API is running",
  });
};

app.get("/api/health", apiHealth);

const frontend = path.resolve(__dirname, "../dist");
const frontendEntry = path.join(frontend, "index.html");

if (existsSync(frontendEntry)) {
  app.use(express.static(frontend, { index: false }));
  const itineraryEntry = path.join(frontend, "tokiotravel", "index.html");
  if (existsSync(itineraryEntry)) {
    app.get("/tokiotravel/:slug/:clientCode", (req, res) => {
      res.sendFile(itineraryEntry);
    });
  }
  app.get(["/", "/admin", "/admin/*path", "/share/client"], (req, res) => {
    res.sendFile(frontendEntry);
  });
} else {
  app.get("/", apiHealth);
}

module.exports = app;
