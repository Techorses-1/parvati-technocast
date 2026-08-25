const express = require("express");
const router = express.Router();
const Production = require("../models/productionModel");
const WorkOrder = require("../models/workorderModel");
const GlobalCounter = require("../models/globalCounter");

// ============================================
// HELPER: Generate Production ID
// ============================================
async function generateProductionId() {
    const counterId = "production";
    let counter = await GlobalCounter.findOne({ id: counterId });

    if (!counter) {
        counter = await GlobalCounter.create({ id: counterId, count: 1 });
    } else {
        counter.count += 1;
        await counter.save();
    }

    return `PROD${String(counter.count).padStart(4, "0")}`;
}

// ============================================
// HELPER: Calculate totals for a production document
// ============================================
function calculateItemTotals(item) {
    const totalProduced = item.productionHistory.reduce((sum, h) => sum + (h.producedToday || 0), 0);
    const remaining = item.toManufacture - totalProduced;
    return {
        totalProduced,
        remaining: Math.max(0, remaining)
    };
}

function calculateSummary(items) {
    let totalToManufacture = 0;
    let totalProduced = 0;
    let totalRemaining = 0;
    let totalFromStock = 0;

    items.forEach(item => {
        totalToManufacture += item.toManufacture || 0;
        totalProduced += item.totalProduced || 0;
        totalRemaining += item.remaining || 0;
        totalFromStock += item.fromProducedStock || 0;
    });

    return {
        totalItems: items.length,
        totalToManufacture,
        totalProduced,
        totalRemaining,
        totalFromStock,
        isFullyProduced: totalRemaining === 0
    };
}

// ============================================
// HELPER: Initialize items from Work Order
// ============================================
function initializeItemsFromWorkOrder(workOrder) {
    return workOrder.items.map(item => ({
        bomId: item.bomId,
        productName: item.name,
        description: item.description || "",
        hsn: item.hsn || "",
        unit: item.units || "",
        totalQuantity: item.quantity,
        fromProducedStock: item.fromProducedStock || 0,
        toManufacture: (item.quantity || 0) - (item.fromProducedStock || 0),
        productionHistory: [],
        totalProduced: 0,
        remaining: (item.quantity || 0) - (item.fromProducedStock || 0)
    }));
}

// ============================================
// ROUTE 1: Get Production Data for a Work Order
// ============================================

router.get("/get-workorder-production-data/:workOrderNumber", async (req, res) => {
    try {
        const { workOrderNumber } = req.params;

        const workOrder = await WorkOrder.findOne({ workOrderNumber });
        if (!workOrder) {
            return res.status(404).json({
                success: false,
                message: "Work Order not found"
            });
        }

        // Find existing production document for this WO
        let production = await Production.findOne({ workOrderNumber });
        let items = [];
        let productionHistory = [];
        let summary = null;
        let isFullyProduced = false;

        if (production) {
            // ✅ FIX: Convert Mongoose document to a plain JS object
            // so subdocument fields spread correctly below.
            production = production.toObject();

            items = production.items;
            summary = production.summary;
            isFullyProduced = summary?.isFullyProduced || false;

            // Get all production history dates
            production.items.forEach(item => {
                item.productionHistory.forEach(history => {
                    productionHistory.push({
                        date: history.date,
                        producedToday: history.producedToday,
                        notes: history.notes
                    });
                });
            });
        } else {
            // Initialize from Work Order
            items = initializeItemsFromWorkOrder(workOrder);
            summary = calculateSummary(items);
            isFullyProduced = summary.isFullyProduced;
        }

        res.status(200).json({
            success: true,
            data: {
                workOrder: {
                    workOrderNumber: workOrder.workOrderNumber,
                    workOrderDate: workOrder.workOrderDate,
                    receiver: workOrder.receiver,
                    consignee: workOrder.consignee
                },
                summary: summary,
                items: items.map(item => ({
                    ...item,
                    producedSoFar: item.totalProduced || 0, // ✅ FIX: frontend expects `producedSoFar`, schema only has `totalProduced`
                    canProduceToday: item.remaining > 0,
                    maxToday: item.remaining
                })),
                productionHistory: productionHistory,
                isFullyProduced: isFullyProduced,
                hasProduction: !!production,
                productionId: production?.productionId || null
            }
        });

    } catch (error) {
        console.error("Error getting work order production data:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get work order production data",
            error: error.message
        });
    }
});

// ============================================
// ROUTE 2: Save/Update Production Entry (CREATE or UPDATE)
// ============================================
router.post("/save-production", async (req, res) => {
    try {
        const {
            workOrderNumber,
            productionDate,
            items,
            notes,
            createdBy
        } = req.body;

        // Validate required fields
        if (!workOrderNumber) {
            return res.status(400).json({
                success: false,
                message: "Work Order Number is required"
            });
        }

        if (!productionDate) {
            return res.status(400).json({
                success: false,
                message: "Production Date is required"
            });
        }

        if (!items || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "At least one item with production quantity is required"
            });
        }

        // Check if Work Order exists
        const workOrder = await WorkOrder.findOne({ workOrderNumber });
        if (!workOrder) {
            return res.status(404).json({
                success: false,
                message: "Work Order not found"
            });
        }

        // Find existing production document for this WO
        let production = await Production.findOne({ workOrderNumber });

        if (!production) {
            // CREATE: No production exists, create new document
            const productionId = await generateProductionId();

            // Initialize items from Work Order
            const initialItems = initializeItemsFromWorkOrder(workOrder);

            // Add production history for each item
            initialItems.forEach(initItem => {
                const inputItem = items.find(i => i.bomId === initItem.bomId);
                if (inputItem && inputItem.producedToday > 0) {
                    initItem.productionHistory.push({
                        date: productionDate,
                        producedToday: inputItem.producedToday,
                        notes: notes || ""
                    });
                    const totals = calculateItemTotals(initItem);
                    initItem.totalProduced = totals.totalProduced;
                    initItem.remaining = totals.remaining;
                }
            });

            // Calculate summary
            const summary = calculateSummary(initialItems);

            // Create new production document
            production = new Production({
                productionId,
                workOrderNumber,
                workOrderDate: workOrder.workOrderDate,
                items: initialItems,
                summary: summary,
                notes: notes || "",
                createdBy: createdBy || "System",
                updatedBy: createdBy || "System"
            });

            await production.save();

            res.status(201).json({
                success: true,
                message: `Production entry saved for ${productionDate}`,
                data: {
                    production: production,
                    summary: summary
                }
            });

        } else {
            // UPDATE: Production exists, add new history entry
            let hasProduction = false;

            // Update each item
            production.items.forEach(item => {
                const inputItem = items.find(i => i.bomId === item.bomId);
                if (inputItem && inputItem.producedToday > 0) {
                    hasProduction = true;

                    // Check if history already exists for this date
                    const existingHistory = item.productionHistory.find(h => h.date === productionDate);

                    if (existingHistory) {
                        // Update existing history
                        existingHistory.producedToday = inputItem.producedToday;
                        existingHistory.notes = notes || existingHistory.notes || "";
                    } else {
                        // Add new history entry
                        item.productionHistory.push({
                            date: productionDate,
                            producedToday: inputItem.producedToday,
                            notes: notes || ""
                        });
                    }

                    // Recalculate totals
                    const totals = calculateItemTotals(item);
                    item.totalProduced = totals.totalProduced;
                    item.remaining = totals.remaining;
                }
            });

            if (!hasProduction) {
                return res.status(400).json({
                    success: false,
                    message: "At least one item with production quantity is required"
                });
            }

            // Recalculate summary
            production.summary = calculateSummary(production.items);
            production.notes = notes || production.notes || "";
            production.updatedBy = createdBy || "System";

            await production.save();

            res.status(200).json({
                success: true,
                message: `Production entry saved for ${productionDate}`,
                data: {
                    production: production,
                    summary: production.summary
                }
            });
        }

    } catch (error) {
        console.error("Error saving production:", error);
        res.status(500).json({
            success: false,
            message: "Failed to save production entry",
            error: error.message
        });
    }
});

// ============================================
// ROUTE 3: Get All Productions (with filters)
// ============================================
router.get("/get-productions", async (req, res) => {
    try {
        const { workOrderNumber, startDate, endDate } = req.query;

        let filter = {};
        if (workOrderNumber) {
            filter.workOrderNumber = workOrderNumber;
        }

        const productions = await Production.find(filter)
            .sort({ createdAt: -1 });

        // Filter by date range if provided
        let filteredProductions = productions;
        if (startDate && endDate) {
            filteredProductions = productions.filter(prod => {
                // Check if any item has production history in date range
                let hasMatch = false;
                prod.items.forEach(item => {
                    item.productionHistory.forEach(history => {
                        if (history.date >= startDate && history.date <= endDate) {
                            hasMatch = true;
                        }
                    });
                });
                return hasMatch;
            });
        }

        res.status(200).json({
            success: true,
            count: filteredProductions.length,
            data: filteredProductions
        });

    } catch (error) {
        console.error("Error fetching productions:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch productions",
            error: error.message
        });
    }
});

// ============================================
// ROUTE 4: Get Single Production by ID
// ============================================
router.get("/get-production/:productionId", async (req, res) => {
    try {
        const { productionId } = req.params;

        const production = await Production.findOne({ productionId });
        if (!production) {
            return res.status(404).json({
                success: false,
                message: "Production record not found"
            });
        }

        res.status(200).json({
            success: true,
            data: production
        });

    } catch (error) {
        console.error("Error fetching production:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch production",
            error: error.message
        });
    }
});

// ============================================
// ROUTE 5: Get Production by Work Order
// ============================================
router.get("/get-production-by-wo/:workOrderNumber", async (req, res) => {
    try {
        const { workOrderNumber } = req.params;

        const production = await Production.findOne({ workOrderNumber });
        if (!production) {
            return res.status(200).json({
                success: true,
                exists: false,
                data: null,
                message: "No production found for this Work Order"
            });
        }

        res.status(200).json({
            success: true,
            exists: true,
            data: production
        });

    } catch (error) {
        console.error("Error getting production by WO:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get production",
            error: error.message
        });
    }
});

// ============================================
// ROUTE 6: Update Specific Date's Production
// ============================================
router.put("/update-production-date/:workOrderNumber", async (req, res) => {
    try {
        const { workOrderNumber } = req.params;
        const { productionDate, items, notes, updatedBy } = req.body;

        if (!productionDate) {
            return res.status(400).json({
                success: false,
                message: "Production Date is required"
            });
        }

        const production = await Production.findOne({ workOrderNumber });
        if (!production) {
            return res.status(404).json({
                success: false,
                message: "Production record not found for this Work Order"
            });
        }

        let hasUpdate = false;

        // Update each item's history for the specific date
        production.items.forEach(item => {
            const inputItem = items.find(i => i.bomId === item.bomId);
            if (inputItem) {
                const historyEntry = item.productionHistory.find(h => h.date === productionDate);
                if (historyEntry) {
                    historyEntry.producedToday = inputItem.producedToday || 0;
                    if (notes) historyEntry.notes = notes;
                    hasUpdate = true;
                }
            }
        });

        if (!hasUpdate) {
            return res.status(400).json({
                success: false,
                message: "No matching production entry found for this date"
            });
        }

        // Recalculate totals for all items
        production.items.forEach(item => {
            const totals = calculateItemTotals(item);
            item.totalProduced = totals.totalProduced;
            item.remaining = totals.remaining;
        });

        // Recalculate summary
        production.summary = calculateSummary(production.items);
        production.updatedBy = updatedBy || "System";

        await production.save();

        res.status(200).json({
            success: true,
            message: `Production entry updated for ${productionDate}`,
            data: production
        });

    } catch (error) {
        console.error("Error updating production date:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update production entry",
            error: error.message
        });
    }
});

// ============================================
// ROUTE 7: Delete Specific Date's Production
// ============================================
router.delete("/delete-production-date/:workOrderNumber/:productionDate", async (req, res) => {
    try {
        const { workOrderNumber, productionDate } = req.params;

        const production = await Production.findOne({ workOrderNumber });
        if (!production) {
            return res.status(404).json({
                success: false,
                message: "Production record not found"
            });
        }

        let hasDeleted = false;

        // Remove history entry for the date
        production.items.forEach(item => {
            const index = item.productionHistory.findIndex(h => h.date === productionDate);
            if (index !== -1) {
                item.productionHistory.splice(index, 1);
                hasDeleted = true;

                // Recalculate totals
                const totals = calculateItemTotals(item);
                item.totalProduced = totals.totalProduced;
                item.remaining = totals.remaining;
            }
        });

        if (!hasDeleted) {
            return res.status(404).json({
                success: false,
                message: `No production entry found for ${productionDate}`
            });
        }

        // Recalculate summary
        production.summary = calculateSummary(production.items);

        // If no history left, delete the entire document
        const hasAnyHistory = production.items.some(item => item.productionHistory.length > 0);
        if (!hasAnyHistory) {
            await Production.deleteOne({ workOrderNumber });
            return res.status(200).json({
                success: true,
                message: `Production entry for ${productionDate} deleted. No production history remains.`,
                deleted: true,
                data: null
            });
        }

        await production.save();

        res.status(200).json({
            success: true,
            message: `Production entry for ${productionDate} deleted successfully`,
            data: production
        });

    } catch (error) {
        console.error("Error deleting production date:", error);
        res.status(500).json({
            success: false,
            message: "Failed to delete production entry",
            error: error.message
        });
    }
});

// ============================================
// ROUTE 8: Delete Entire Production Document
// ============================================
router.delete("/delete-production/:workOrderNumber", async (req, res) => {
    try {
        const { workOrderNumber } = req.params;

        const production = await Production.findOne({ workOrderNumber });
        if (!production) {
            return res.status(404).json({
                success: false,
                message: "Production record not found"
            });
        }

        await Production.deleteOne({ workOrderNumber });

        res.status(200).json({
            success: true,
            message: `Production record for ${workOrderNumber} deleted successfully`,
            data: null
        });

    } catch (error) {
        console.error("Error deleting production:", error);
        res.status(500).json({
            success: false,
            message: "Failed to delete production",
            error: error.message
        });
    }
});

// ============================================
// ROUTE 9: Get Production Summary for a Work Order
// ============================================
router.get("/get-production-summary/:workOrderNumber", async (req, res) => {
    try {
        const { workOrderNumber } = req.params;

        const production = await Production.findOne({ workOrderNumber });
        if (!production) {
            return res.status(200).json({
                success: true,
                hasProduction: false,
                data: null,
                message: "No production found"
            });
        }

        res.status(200).json({
            success: true,
            hasProduction: true,
            data: {
                productionId: production.productionId,
                summary: production.summary,
                items: production.items.map(item => ({
                    productName: item.productName,
                    totalQuantity: item.totalQuantity,
                    fromProducedStock: item.fromProducedStock,
                    toManufacture: item.toManufacture,
                    totalProduced: item.totalProduced,
                    remaining: item.remaining,
                    history: item.productionHistory
                }))
            }
        });

    } catch (error) {
        console.error("Error getting production summary:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get production summary",
            error: error.message
        });
    }
});

module.exports = router;