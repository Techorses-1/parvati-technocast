const mongoose = require("mongoose");

const cancelledWorkOrderSchema = new mongoose.Schema({
    cancellationId: {
        type: String,
        required: true,
        unique: true
    },
    workOrderNumber: {
        type: String,
        required: true
    },
    originalWorkOrder: {
        type: Object,
        required: true
    },
    cancellationDate: {
        type: Date,
        default: Date.now
    },
    cancellationType: {
        type: String,
        required: true,
        enum: ["Full", "Partial"]
    },
    cancelledBy: String,
    salesExisted: {
        type: Boolean,
        default: false
    },
    soldProductsSummary: [{
        bomId: String,
        productName: String,
        soldQuantity: Number
    }],
    productsCreated: [{
        bomId: String,
        productName: String,
        quantity: Number,
        producedProductId: String
    }],
    productsRestored: [{
        bomId: String,
        productName: String,
        quantity: Number,
        restoredItems: [{
            itemName: String,
            quantityRestored: Number
        }]
    }],
    updatedWorkOrderRemaining: {
        type: Object,
        default: null
    },
    reason: String
}, { timestamps: true });

module.exports = mongoose.model("CancelledWorkOrder", cancelledWorkOrderSchema);