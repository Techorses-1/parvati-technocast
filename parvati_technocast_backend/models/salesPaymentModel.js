const mongoose = require("mongoose");

const salesPaymentTransactionSchema = new mongoose.Schema({
    amount: { type: Number, required: true },
    paymentDate: { type: Date, required: true },
    paymentMethod: { type: String, required: true },
    transactionId: { type: String },
    notes: { type: String },
    createdAt: { type: Date, default: Date.now }
}, { _id: true });

const salesPaymentSchema = new mongoose.Schema({
    invoiceNumber: { type: String, required: true, unique: true },
    customerId: { type: String, required: true },
    customerName: { type: String, required: true },
    companyName: { type: String, required: true },
    orderAmount: { type: Number, required: true },
    paidAmount: { type: Number, default: 0 },
    remainingAmount: { type: Number, required: true },
    paymentStatus: {
        type: String,
        enum: ['Full Paid', 'Not Paid', 'Partial Paid'],
        default: 'Not Paid'
    },
    paymentHistory: [salesPaymentTransactionSchema], // ✅ Store all payment transactions
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("SalesPayment", salesPaymentSchema);