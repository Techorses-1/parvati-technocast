const mongoose = require("mongoose");

const restoreItemSchema = new mongoose.Schema({
  itemId: String,
  itemName: String,
  itemDescription: String,
  hsnCode: String,
  quantity: Number,
  originalDefectQuantity: Number
}, { _id: false });

const restoreDefectiveSchema = new mongoose.Schema({
  restoreNumber: { type: String, required: true, unique: true },
  date: { type: String, required: true },
  defectiveReferenceId: { type: mongoose.Schema.Types.ObjectId, ref: "Defective", required: true },
  defectiveReferenceNumber: { type: String, required: true },
  items: [restoreItemSchema],
  notes: { type: String }
}, { timestamps: true });

module.exports = mongoose.model("RestoreDefective", restoreDefectiveSchema);
