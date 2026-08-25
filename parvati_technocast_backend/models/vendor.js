// models/vendor.js (MongoDB / Mongoose Version)
const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const vendorSchema = new mongoose.Schema(
  {
    vendorId: {
      type: String,
      default: uuidv4,
      unique: true,
    },
    vendorName: String,
    companyName: String,
    gstNumber: String,
    email: String,
    email2: String,
    email3: String,
    contactNumber: String,
    contactNumber2: String,
    contactNumber3: String,
    address: String,
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Vendor", vendorSchema);
