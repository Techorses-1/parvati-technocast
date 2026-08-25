const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const inventorySchema = new mongoose.Schema(
  {
    inventoryId: {
      type: String,
      default: uuidv4, // similar to DynamoDB
      unique: true,
    },
    itemId: {
      type: String,
      required: true,
    },
    itemName: {
      type: String,
      required: true,
    },
    hsnCode: String,
    unit: String,
    description: String,
    minimumQty: Number,

    // Stock fields
    currentStock: {
      type: Number,
      default: 0,
    },
    defect: {
      type: Number,
      default: 0,
    },
    inUse: {
      type: Number,
      default: 0,
    },
    averagePrice: {
      type: Number,
      default: 0,
    },

    totalRateSum: {
      type: Number,
      default: 0,
    },
    rateCount: {
      type: Number,
      default: 0,
    },

    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Inventory", inventorySchema);
