// models/grnModel.js
const mongoose = require("mongoose");

const grnItemSchema = new mongoose.Schema({
  itemId: String,
  name: String,
  description: String,
  hsn: String,
  qty: { type: Number, default: 0 },
  rate: { type: Number, default: 0 },
  unit: String
}, { _id: false });

const grnSchema = new mongoose.Schema({
  grnNumber: { type: String, required: true, unique: true },
  grnDate: String,
  poNumber: String,
  poDate: String,
  lrNumber: String,
  transporter: String,
  vehicleNo: String,
  companyName: String,
  vendorName: String,
  vendorGST: String,
  vendorAddress: String,
  vendorContact: String,
  vendorEmail: String,
  vendorId: String,
  items: { type: [grnItemSchema], default: [] },
  comments: String,
  otherCharges: Number,
  subtotal: Number,
  cgst: Number,
  sgst: Number,
  igst: Number,
  total: Number,
  gstType: String,
  taxSlab: { type: Number, default: 18 }  

}, { timestamps: true });

const GRN = mongoose.model("GRN", grnSchema);
module.exports = GRN;
