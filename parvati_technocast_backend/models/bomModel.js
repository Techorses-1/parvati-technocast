const mongoose = require("mongoose");

const bomItemSchema = new mongoose.Schema({
  itemId: String,
  itemName: String,
  itemDescription: String,
  requiredQty: Number,
  unit: String,  // ✅ Just String - no enum, no validation
});

const bomSchema = new mongoose.Schema(
  {
    bomId: {
      type: String,
      required: true,
      unique: true,
    },
    productName: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    hsnCode: {
      type: String,
      required: true,
    },
    unit: {                       // ✅ Just String - no enum, no validation
      type: String,
      required: true,
    },
    items: [bomItemSchema],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("BOMs", bomSchema);