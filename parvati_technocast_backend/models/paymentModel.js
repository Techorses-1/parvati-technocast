const mongoose = require("mongoose");

const paymentTransactionSchema = new mongoose.Schema({
    amount: {
        type: Number,
        required: true
    },
    paymentDate: {
        type: Date,
        required: true
    },
    paymentMethod: {
        type: String,
        required: true
    },
    transactionId: {
        type: String
    },
    grnNumber: {
        type: String,
        ref: "GRN"
    },
    notes: {
        type: String
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
}, { _id: true });

const paymentSchema = new mongoose.Schema({
    poNumber: {
        type: String,
        required: true
    },
    // ✅ ADDED: grnNumber field
    grnNumber: {
        type: String,
        required: true,
        unique: true,
        ref: "GRN"
    },
    vendorId: {
        type: String,
        required: true
    },
    vendorName: {
        type: String,
        required: true
    },
    companyName: {
        type: String,
        required: true
    },
    orderAmount: {
        type: Number,
        required: true
    },
    paidAmount: {
        type: Number,
        default: 0
    },
    remainingAmount: {
        type: Number,
        required: true
    },
    paymentStatus: {
        type: String,
        enum: ['Full Paid', 'Not Paid', 'Partial Paid'],
        default: 'Not Paid'
    },
    paymentHistory: [paymentTransactionSchema],
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model("Payment", paymentSchema);