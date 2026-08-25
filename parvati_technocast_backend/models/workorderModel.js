const mongoose = require("mongoose");

const receiverSchema = new mongoose.Schema({
  customerId: String,
  companyName: String,
  name: String,
  gstin: String,
  address: String,
  address2: String,
  city: String,
  pincode: String,
  contact: String,
  email: String,
}, { _id: false });

const consigneeSchema = new mongoose.Schema({
  companyName: String,
  name: String,
  gstin: String,
  address: String,
  address2: String,  
  city: String,
  pincode: String,
  contact: String,
  email: String,
}, { _id: false });

const workOrderItemSchema = new mongoose.Schema({
  bomId: String,
  name: String,
  description: String,
  hsn: String,
  quantity: Number,
  unitPrice: Number,
  units: String,
  // ✅ NEW FIELDS
  fromProducedStock: { 
    type: Number, 
    default: 0 
  },
  producedProductId: { 
    type: String 
  }
}, { _id: false });

const workOrderSchema = new mongoose.Schema({
  workOrderNumber: { type: String, required: true, unique: true },
  workOrderDate: String,
  poNumber: String,
  poDate: String,
  receiver: receiverSchema,
  consignee: consigneeSchema,
  items: [workOrderItemSchema],
  taxSlab: { type: Number, default: 18 },
  subtotal: Number,
  cgst: Number,
  sgst: Number,
  igst: Number,
  total: Number,
  status: String,
}, { timestamps: true });

module.exports = mongoose.model("WorkOrder", workOrderSchema);