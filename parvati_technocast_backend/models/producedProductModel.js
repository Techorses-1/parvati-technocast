const mongoose = require("mongoose");

// ============================================
// Reserved-for-WorkOrder entries (UNCHANGED — still work order specific,
// since only Work Orders "reserve" produced stock before consuming it)
// ============================================
const reservedForWorkOrderSchema = new mongoose.Schema({
    workOrderNumber: {
        type: String,
        required: true
    },
    quantity: {
        type: Number,
        required: true
    },
    reservedDate: {
        type: Date,
        default: Date.now
    },
    status: {
        type: String,
        enum: ["Reserved", "Released", "Consumed"],
        default: "Reserved"
    }
}, { _id: false });

// ============================================
// ✅ GENERALIZED: Source entry — where a batch of finished-goods stock came from.
// Now supports BOTH Work Order cancellation AND Sales rejection/return,
// instead of being hard-wired to only "Full Cancellation" / "Partial Cancellation".
// ============================================
const sourceEntrySchema = new mongoose.Schema({
    // ✅ Broadened enum — old values kept exactly as-is (backward compatible
    // with existing CancelledWorkOrder-driven entries), new value added for Sales.
    source: {
        type: String,
        enum: ["Full Cancellation", "Partial Cancellation", "Sales Rejection"],
        required: true
    },

    quantity: {
        type: Number,
        required: true
    },

    producedDate: {
        type: Date,
        default: Date.now
    },

    // ✅ Work Order reference fields — only present when source is a cancellation.
    // No longer globally `required: true`; required only in that context (enforced in route logic).
    workOrderNumber: {
        type: String,
        default: null
    },
    cancellationId: {
        type: String,
        default: null
    },

    // ✅ NEW: Sales reference fields — only present when source is "Sales Rejection".
    invoiceNumber: {
        type: String,
        default: null
    },
    rejectId: {
        type: String, // corresponds to the _id of the rejectedItems[] entry in Sales
        default: null
    }
}, { _id: false });

const producedProductSchema = new mongoose.Schema({
    producedProductId: {
        type: String,
        required: true,
        unique: true
    },
    bomId: {
        type: String,
        required: true,
        unique: true
    },
    productName: {
        type: String,
        required: true
    },
    description: String,
    hsnCode: String,
    unit: String,

    totalQuantity: {
        type: Number,
        required: true,
        default: 0
    },

    availableQuantity: {
        type: Number,
        required: true,
        default: 0
    },

    // ✅ RENAMED from `sourceWorkOrders` to `sourceEntries` — generalized to hold
    // entries from any source type (Work Order cancellation OR Sales rejection).
    sourceEntries: [sourceEntrySchema],

    // Kept unchanged — only Work Orders reserve stock before consuming it.
    reservedForWorkOrders: [reservedForWorkOrderSchema],

    status: {
        type: String,
        default: "In Stock",
        enum: ["In Stock", "Low Stock", "Out of Stock", "Sold"]
    }
}, { timestamps: true });

// Helper method to update status based on availableQuantity
producedProductSchema.pre('save', function (next) {
    if (this.availableQuantity === 0) {
        this.status = "Out of Stock";
    } else if (this.availableQuantity < 5) {
        this.status = "Low Stock";
    } else {
        this.status = "In Stock";
    }
    next();
});

module.exports = mongoose.model("ProducedProduct", producedProductSchema);