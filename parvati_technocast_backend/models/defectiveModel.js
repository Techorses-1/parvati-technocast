const mongoose = require("mongoose");

const defectiveItemSchema = new mongoose.Schema({
  itemId: String,
  itemName: String,
  itemDescription: String,
  hsnCode: String,
  quantity: Number,
  whenDefect: String,
  reason: String,
}, { _id: false });

const defectiveSchema = new mongoose.Schema({
  defectiveNumber: { type: String, required: true, unique: true },
  date: { type: String, required: true },
  type: { type: String, required: true, enum: ["defectFinds", "restoreDefects"] },
  defectiveReferenceId: { type: mongoose.Schema.Types.ObjectId, ref: "Defective" },
  items: [defectiveItemSchema]
}, { timestamps: true });

module.exports = mongoose.model("Defective", defectiveSchema);
