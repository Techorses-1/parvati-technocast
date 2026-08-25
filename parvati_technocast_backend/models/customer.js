const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const customerSchema = new mongoose.Schema(
  {
    customerId: {
      type: String,
      default: uuidv4,
      unique: true,
    },
    customerName: String,
    companyName: String,
    gstNumber: String,
    email: {
      type: String,
      required: true,
    },
    email2: String,
    email3: String,
    contactNumber: String,
    contactNumber2: String,
    contactNumber3: String,
    address: String,
    address2: String,        // ✅ NEW FIELD - Optional address line 2
    city: String,
    pincode: String,
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Customer", customerSchema);