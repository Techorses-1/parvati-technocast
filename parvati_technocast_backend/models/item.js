// models/item.js (MongoDB / Mongoose)
const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const itemSchema = new mongoose.Schema(
  {
    itemId: {
      type: String,
      default: uuidv4,
      unique: true,
    },
    itemName: {
      type: String,
      required: true,
    },
    minimumQty: {
      type: Number,
      required: true,
    },
    hsnCode: String,
    unit: String,
    description: String,
    taxSlab: {
      type: Number,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Item", itemSchema);
