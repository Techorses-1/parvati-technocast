const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const unitSchema = new mongoose.Schema(
  {
    unitId: {
      type: String,
      default: uuidv4,
      unique: true,
    },
    unitName: {
      type: String,
      required: true,
      lowercase: true, // Automatically converts to lowercase
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Unit", unitSchema);