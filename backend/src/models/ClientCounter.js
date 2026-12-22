
const mongoose = require("mongoose");

const clientCounterSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
  },
  sequence: {
    type: Number,
    default: 0,
  },
  contactRevision: {
    type: Number,
    default: 0,
  },
});

const ClientCounter = mongoose.model(
  "ClientCounter",
  clientCounterSchema
);

module.exports = ClientCounter;
