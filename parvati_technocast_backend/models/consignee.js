const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const consigneeAddressSchema = new mongoose.Schema({
    addressId: {
        type: String,
        default: uuidv4,
    },
    address: {
        type: String,
        required: true,
        maxlength: 80
    },
    address2: {
        type: String,
        maxlength: 80
    },
    city: {
        type: String,
        required: true
    },
    pincode: {
        type: String,
        required: true,
        match: /^[0-9]{6}$/
    }
}, { _id: false });

const consigneeSchema = new mongoose.Schema({
    customerId: {
        type: String,
        required: true,
        unique: true, // One consignee per customer
        ref: "Customer"
    },
    customerName: {
        type: String,
        required: true
    },
    // Fixed consignee details (one set per customer)
    companyName: String,
    name: String,
    gstin: String,
    contact: String,
    email: String,
    // Multiple addresses
    addresses: [consigneeAddressSchema]
}, {
    timestamps: true
});

module.exports = mongoose.model("Consignee", consigneeSchema);