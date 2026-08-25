const express = require("express");
const router = express.Router();
const PurchaseOrder = require("../models/purchaseOrderModel");
const Payment = require("../models/paymentModel");
const GlobalCounter = require("../models/globalCounter");
const GRN = require("../models/grnModel");

// ============================================
// CREATE PO (NO PAYMENT CREATION)
// ============================================
router.post("/create-po", async (req, res) => {
  try {
    const counterId = "purchaseOrder";

    // Atomic increment or create
    const counter = await GlobalCounter.findOneAndUpdate(
      { id: counterId },
      { $inc: { count: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const newPONumber = `PO2025${String(counter.count).padStart(4, "0")}`;

    const newPO = new PurchaseOrder({
      ...req.body,
      poNumber: newPONumber,
    });

    await newPO.save();

    // ❌ REMOVED: Auto-create payment record
    // Payment will be created when GRN is created

    res.status(201).json({
      success: true,
      message: "Purchase Order created successfully",
      data: newPO
    });
  } catch (error) {
    console.error("Error saving purchase order:", error);
    res.status(500).json({
      success: false,
      message: "Error saving purchase order",
      error: error.message,
    });
  }
});

// ============================================
// UPDATE PO
// ============================================
router.put("/update-po/:poNumber", async (req, res) => {
  try {
    const { poNumber } = req.params;
    const { poNumber: ignore, _id, createdAt, updatedAt, ...updateData } = req.body;

    // Find GRNs for this PO
    const existingGRNs = await GRN.find({ poNumber }).lean();

    if (existingGRNs.length > 0 && updateData.items) {
      const currentPO = await PurchaseOrder.findOne({ poNumber }).lean();
      const currentItems = currentPO?.items || [];
      const updatedItems = updateData.items || [];

      // Build received quantities map
      const receivedQuantities = {};
      existingGRNs.forEach(grn => {
        (grn.items || []).forEach(grnItem => {
          if (!receivedQuantities[grnItem.name]) receivedQuantities[grnItem.name] = 0;
          receivedQuantities[grnItem.name] += (grnItem.qty || 0);
        });
      });

      // Check updated quantities not below received
      const itemsWithInsufficientQuantity = [];
      updatedItems.forEach(updatedItem => {
        const receivedQty = receivedQuantities[updatedItem.name] || 0;
        if ((updatedItem.qty || 0) < receivedQty) {
          itemsWithInsufficientQuantity.push({
            name: updatedItem.name,
            requestedQty: updatedItem.qty,
            receivedQty
          });
        }
      });

      if (itemsWithInsufficientQuantity.length > 0) {
        return res.status(400).json({
          success: false,
          message: "Cannot reduce quantity below received quantity",
          items: itemsWithInsufficientQuantity.map(item => ({
            name: item.name,
            requestedQty: item.requestedQty,
            receivedQty: item.receivedQty
          }))
        });
      }

      // Find removed items
      const removedItems = currentItems.filter(ci =>
        !updatedItems.some(ui => ui.name === ci.name)
      );

      if (removedItems.length > 0) {
        const grnItems = existingGRNs.flatMap(grn => grn.items || []);
        const removedItemsWithGRN = removedItems.filter(removedItem =>
          grnItems.some(grnItem => grnItem.name === removedItem.name)
        );

        if (removedItemsWithGRN.length > 0) {
          return res.status(400).json({
            success: false,
            message: `Cannot remove items that have GRNs created: ${removedItemsWithGRN.map(i => i.name).join(', ')}`
          });
        }
      }
    }

    // Perform update
    const updatedPO = await PurchaseOrder.findOneAndUpdate(
      { poNumber },
      updateData,
      { new: true }
    );

    // ❌ REMOVED: Payment update logic
    // Payment is managed by GRN routes only

    res.status(200).json({
      success: true,
      message: "Purchase Order updated successfully",
      data: updatedPO
    });
  } catch (error) {
    console.error("Error updating purchase order:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update purchase order",
      error: error.message
    });
  }
});

// ============================================
// DELETE PO
// ============================================
router.delete("/delete-po/:poNumber", async (req, res) => {
  try {
    const { poNumber } = req.params;

    const existingGRNs = await GRN.find({ poNumber }).lean();
    if (existingGRNs.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete PO because GRN(s) have been created for it"
      });
    }

    await PurchaseOrder.deleteOne({ poNumber });

    // ✅ DELETE PAYMENT RECORD TOO (if exists)
    await Payment.deleteOne({ poNumber });

    res.status(200).json({
      success: true,
      message: "Purchase Order deleted successfully"
    });
  } catch (error) {
    console.error("Error deleting purchase order:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete purchase order",
      error: error.message
    });
  }
});

// ============================================
// GET ALL POs
// ============================================
router.get("/get-pos", async (req, res) => {
  try {
    const allPOs = await PurchaseOrder.find().lean();
    res.status(200).json({ success: true, data: allPOs });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Error fetching purchase orders", error: error.message });
  }
});

// ============================================
// GET PO BY ID
// ============================================
router.get("/get-po/:id", async (req, res) => {
  try {
    const po = await PurchaseOrder.findOne({ poNumber: req.params.id }).lean();
    if (!po) return res.status(404).json({ success: false, message: "Purchase Order not found" });
    res.status(200).json({ success: true, data: po });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: "Error retrieving purchase order", error: error.message });
  }
});

// ============================================
// UPDATE PO PDF URL
// ============================================
router.put("/update-po-pdf/:poNumber", async (req, res) => {
  const { poNumber } = req.params;
  const { pdfUrl } = req.body;

  if (!pdfUrl) {
    return res.status(400).json({ success: false, message: "pdfUrl is required" });
  }

  try {
    const updated = await PurchaseOrder.findOneAndUpdate(
      { poNumber },
      { pdfUrl },
      { new: true }
    );

    if (!updated) return res.status(404).json({ success: false, message: "Purchase Order not found" });

    res.status(200).json({ success: true, message: "PDF URL updated", data: updated });
  } catch (error) {
    console.error("Error updating PO with pdfUrl:", error);
    res.status(500).json({ success: false, message: "Failed to update PO", error: error.message });
  }
});

// ============================================
// CHECK GRN EXISTENCE FOR PO
// ============================================
router.get("/check-grn-for-po/:poNumber", async (req, res) => {
  try {
    const { poNumber } = req.params;
    const existingGRNs = await GRN.find({ poNumber }).lean();
    res.status(200).json({ success: true, hasGRN: existingGRNs.length > 0 });
  } catch (error) {
    console.error("Error checking GRN for PO", error);
    res.status(500).json({ success: false, message: "Error checking GRN for PO", error: error.message });
  }
});

// ============================================
// CHECK ITEMS GRN
// ============================================
router.get("/check-items-grn/:poNumber", async (req, res) => {
  try {
    const { poNumber } = req.params;
    const { itemNames } = req.query;
    const itemNameArray = itemNames ? itemNames.split(',') : [];

    const existingGRNs = await GRN.find({ poNumber }).lean();

    const itemsWithGRN = [];
    const itemGRNQuantities = {};

    existingGRNs.forEach(grn => {
      (grn.items || []).forEach(grnItem => {
        const name = grnItem.name;
        if (!itemGRNQuantities[name]) itemGRNQuantities[name] = 0;
        itemGRNQuantities[name] += (grnItem.qty || 0);

        if (itemNameArray.includes(name) && !itemsWithGRN.includes(name)) {
          itemsWithGRN.push(name);
        }
      });
    });

    res.status(200).json({
      success: true,
      itemsWithGRN,
      itemGRNQuantities
    });
  } catch (error) {
    console.error("Error in check-items-grn:", error);
    res.status(500).json({ success: false, message: "Error checking GRN for items", error: error.message });
  }
});

module.exports = router;