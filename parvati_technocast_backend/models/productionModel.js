const mongoose = require("mongoose");

// Individual production history entry for a date
const productionHistorySchema = new mongoose.Schema({
    date: {
        type: String, // YYYY-MM-DD
        required: true
    },
    producedToday: {
        type: Number,
        default: 0
    },
    notes: {
        type: String,
        default: ""
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
}, { _id: false });

// Item details with production history
const productionItemSchema = new mongoose.Schema({
    bomId: {
        type: String,
        required: true
    },
    productName: {
        type: String,
        required: true
    },
    description: String,
    hsn: String,
    unit: String,

    // From Work Order (READONLY - taken from WO)
    totalQuantity: {
        type: Number,
        required: true
    },
    fromProducedStock: {
        type: Number,
        default: 0
    },
    toManufacture: {
        type: Number,
        required: true
    },

    // Production history for each date
    productionHistory: [productionHistorySchema],

    // Calculated fields
    totalProduced: {
        type: Number,
        default: 0
    },
    remaining: {
        type: Number,
        default: 0
    }
}, { _id: false });

// Main Production Document - ONE per Work Order
const productionSchema = new mongoose.Schema({
    productionId: {
        type: String,
        required: true,
        unique: true
    },
    workOrderNumber: {
        type: String,
        required: true,
        ref: "WorkOrder",
        unique: true // ✅ ONE document per Work Order
    },
    workOrderDate: {
        type: String
    },
    items: [productionItemSchema],
    summary: {
        totalItems: Number,
        totalToManufacture: Number,
        totalProduced: Number,
        totalRemaining: Number,
        totalFromStock: Number,
        isFullyProduced: {
            type: Boolean,
            default: false
        }
    },
    notes: {
        type: String,
        default: ""
    },
    createdBy: {
        type: String,
        default: "System"
    },
    updatedBy: {
        type: String,
        default: "System"
    }
}, {
    timestamps: true
});

module.exports = mongoose.model("Production", productionSchema);