const mongoose = require("mongoose");

const receiverSchema = new mongoose.Schema({
  companyName: String,
  name: String,
  gstin: String,
  address: String,
  address2: String,
  city: String,
  pincode: String,
  contact: String,
  email: String,
  customerId: String
}, { _id: false });

const consigneeSchema = new mongoose.Schema({
  name: String,
  gstin: String,
  address: String,
  address2: String,
  city: String,
  pincode: String,
  contact: String,
  email: String
}, { _id: false });

const saleItemSchema = new mongoose.Schema({
  name: String,
  description: String,
  hsn: String,
  quantity: Number,
  unitPrice: Number,
  units: String,
  bomId: String
}, { _id: false });

const ewayBillItemSchema = new mongoose.Schema({
  itemNo: Number,
  productName: String,
  productDesc: String,
  hsnCode: String,
  quantity: Number,
  qtyUnit: String,
  taxableAmount: Number,
  sgstRate: Number,
  cgstRate: Number,
  igstRate: Number,
  cessRate: Number,
  cessNonAdvol: Number
}, { _id: false });

const ewayBillSchema = new mongoose.Schema({
  fromGstin: String,
  fromTrdName: String,
  fromAddr1: String,
  fromAddr2: String,
  fromPlace: String,
  fromPincode: String,
  fromStateCode: Number,
  actualFromStateCode: Number,

  supplyType: String,
  subSupplyType: Number,
  transType: Number,
  vehicleType: String,
  transMode: Number,
  transDistance: Number,

  toGstin: String,
  toTrdName: String,
  toAddr1: String,
  toAddr2: String,
  toPlace: String,
  toPincode: Number,
  toStateCode: Number,
  actualToStateCode: Number,

  docType: String,
  docNo: String,
  docDate: String,

  transporterName: String,
  transDocNo: String,
  transDocDate: String,
  vehicleNo: String,

  totalValue: Number,
  cgstValue: Number,
  sgstValue: Number,
  igstValue: Number,
  totInvValue: Number,
  OthValue: Number,
  TotNonAdvolVal: Number,
  mainHsnCode: String,

  itemList: [ewayBillItemSchema]
}, { _id: false });

// ✅ NEW: Individual rejected/returned item entry
const rejectedItemSchema = new mongoose.Schema({
  bomId: String,
  productName: String,
  returnedQty: {
    type: Number,
    default: 0
  },
  restoreQty: { type: Number, default: 0 },
  refundAmount: {
    type: Number,
    default: 0
  },
  reason: {
    type: String,
    default: ""
  },
  rejectedBy: {
    type: String,
    default: "Admin"
  },
  rejectDate: {
    type: Date,
    default: Date.now
  }
}); // ✅ keep _id (default true) so each entry can be referenced individually later for edit/reduce

const salesSchema = new mongoose.Schema({
  invoiceNumber: { type: String, required: true, unique: true },
  workOrderNumber: String,
  invoiceDate: String,
  poNumber: String,
  poDate: String,
  receiver: receiverSchema,
  consignee: consigneeSchema,
  items: [saleItemSchema],
  lrNumber: String,
  lrDate: String,
  transporter: String,
  vehicleNumber: String,
  transportMobile: String,
  imageUrl: String,
  otherCharges: Number,
  extraNote: String,
  terms: String,
  ackDate: String,
  ackNo: String,
  irn: String,
  packetForwardingPercent: { type: Number, default: 0 },
  freightPercent: { type: Number, default: 0 },
  inspectionPercent: { type: Number, default: 0 },
  tcsPercent: { type: Number, default: 0 },
  subtotal: Number,
  taxSlab: Number,
  cgst: Number,
  sgst: Number,
  igst: Number,
  total: Number,
  pdfUrl: String,
  ewayBill: ewayBillSchema,
  rejectedItems: [rejectedItemSchema] // ✅ NEW
}, { timestamps: true });

const Sales = mongoose.model("Sales", salesSchema);
module.exports = Sales;