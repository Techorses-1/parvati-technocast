// routes/grnRoutes.js
const express = require("express");
const router = express.Router();
const GRN = require("../models/grnModel");
const Inventory = require("../models/inventory");
const Payment = require("../models/paymentModel");
const GlobalCounter = require("../models/globalCounter");

// ============================================
// HELPER: Create/Delete Payment from GRN (1 GRN = 1 Payment)
// ============================================
async function updatePaymentFromGRN(grn, isDelete = false) {
  try {
    console.log("========================================");
    console.log("🔵 updatePaymentFromGRN CALLED");
    console.log("📌 isDelete:", isDelete);
    console.log("📌 GRN Data:", {
      poNumber: grn.poNumber,
      grnNumber: grn.grnNumber,
      total: grn.total,
      vendorId: grn.vendorId,
      vendorName: grn.vendorName,
      companyName: grn.companyName
    });

    const poNumber = grn.poNumber;
    const grnNumber = grn.grnNumber;

    if (!poNumber || !grnNumber) {
      console.log("❌ ERROR: Missing poNumber or grnNumber");
      console.log("   poNumber:", poNumber);
      console.log("   grnNumber:", grnNumber);
      console.log("========================================");
      return null;
    }

    const grnTotal = grn.total || 0;
    console.log("💰 GRN Total:", grnTotal);

    if (grnTotal === 0) {
      console.log("⚠️ WARNING: GRN total is 0, skipping payment creation");
      console.log("========================================");
      return null;
    }

    const vendorId = grn.vendorId || "Unknown";
    const vendorName = grn.vendorName || "Unknown";
    const companyName = grn.companyName || "Unknown";

    if (isDelete) {
      console.log(`🗑️ DELETING payment for GRN: ${grnNumber}`);
      await Payment.deleteOne({ grnNumber: grnNumber });
      console.log("✅ Payment deleted successfully");
      console.log("========================================");
      return null;
    }

    // ✅ CREATE: Check if payment already exists for this GRN
    console.log(`🔍 Checking if payment exists for GRN: ${grnNumber}`);
    let existingPayment = await Payment.findOne({ grnNumber: grnNumber });

    if (existingPayment) {
      console.log(`🔄 UPDATING existing payment for GRN: ${grnNumber}`);
      console.log("   Existing payment ID:", existingPayment._id);
      console.log("   Existing orderAmount:", existingPayment.orderAmount);

      existingPayment.orderAmount = grnTotal;
      existingPayment.remainingAmount = grnTotal;
      existingPayment.paidAmount = 0;
      existingPayment.paymentStatus = 'Not Paid';

      // Update payment history
      const historyEntry = existingPayment.paymentHistory.find(
        entry => entry.grnNumber === grnNumber
      );
      if (historyEntry) {
        historyEntry.amount = grnTotal;
        historyEntry.paymentDate = grn.grnDate || new Date();
        historyEntry.notes = `Updated GRN: ${grnNumber}`;
      }

      await existingPayment.save();
      console.log("✅ Payment updated successfully");
      console.log("========================================");
      return existingPayment;
    }

    // ✅ CREATE: New payment for this GRN only
    console.log(`🆕 CREATING new payment for GRN: ${grnNumber}`);
    console.log("   Order Amount:", grnTotal);
    console.log("   Vendor:", vendorName);
    console.log("   Company:", companyName);

    const newPayment = new Payment({
      poNumber: poNumber,
      grnNumber: grnNumber,
      vendorId: vendorId,
      vendorName: vendorName,
      companyName: companyName,
      orderAmount: grnTotal,
      paidAmount: 0,
      remainingAmount: grnTotal,
      paymentStatus: 'Not Paid',
      paymentHistory: []
    });

    await newPayment.save();
    console.log("✅ NEW PAYMENT CREATED SUCCESSFULLY!");
    console.log("   Payment ID:", newPayment._id);
    console.log("   Payment GRN Number:", newPayment.grnNumber);
    console.log("   Payment Order Amount:", newPayment.orderAmount);
    console.log("========================================");
    return newPayment;

  } catch (error) {
    console.error("❌ ERROR in updatePaymentFromGRN:", error);
    console.error("   Error message:", error.message);
    console.error("   Stack trace:", error.stack);
    console.log("========================================");
    return null;
  }
}

// ============================================
// CREATE GRN
// ============================================
router.post("/create-grn", async (req, res) => {
  try {
    console.log("========================================");
    console.log("🟢 CREATE GRN ROUTE CALLED");
    console.log("📌 Request Body:", JSON.stringify(req.body, null, 2));

    const grnData = { ...req.body };

    // Atomic counter for GRN
    console.log("🔢 Generating GRN Number...");
    const counterId = "grn";
    const counter = await GlobalCounter.findOneAndUpdate(
      { id: counterId },
      { $inc: { count: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    const newGRNNumber = `GRN2025${String(counter.count).padStart(4, "0")}`;
    grnData.grnNumber = newGRNNumber;
    console.log("✅ New GRN Number generated:", newGRNNumber);

    // Calculate totals from items if not provided
    if (!grnData.total && grnData.items) {
      console.log("📊 Calculating totals from items...");
      let subtotal = 0;
      grnData.items.forEach(item => {
        const itemTotal = (item.qty || 0) * (item.rate || 0);
        subtotal += itemTotal;
        console.log(`   Item: ${item.name}, Qty: ${item.qty}, Rate: ${item.rate}, Total: ${itemTotal}`);
      });
      grnData.subtotal = subtotal;
      console.log("   Subtotal:", subtotal);

      // Apply tax if taxSlab exists
      if (grnData.taxSlab) {
        const isIntraState = grnData.gstType === 'intra' || false;
        const taxRate = grnData.taxSlab || 18;
        const cgst = isIntraState ? (subtotal * taxRate / 2 / 100) : 0;
        const sgst = isIntraState ? (subtotal * taxRate / 2 / 100) : 0;
        const igst = !isIntraState ? (subtotal * taxRate / 100) : 0;
        grnData.cgst = cgst;
        grnData.sgst = sgst;
        grnData.igst = igst;
        grnData.total = subtotal + cgst + sgst + igst;
        console.log("   Tax Slab:", taxRate);
        console.log("   CGST:", cgst);
        console.log("   SGST:", sgst);
        console.log("   IGST:", igst);
        console.log("   Total with Tax:", grnData.total);
      } else {
        grnData.total = subtotal;
        console.log("   Total (no tax):", grnData.total);
      }
    }

    // Update Inventory: for each item, increment stock and update pricing sums
    console.log("📦 Updating Inventory...");
    for (const item of grnData.items || []) {
      const itemName = item.name;
      if (!itemName) continue;

      const inventoryItem = await Inventory.findOne({ itemName }).lean();
      if (!inventoryItem) {
        console.log(`   ⚠️ Inventory item not found: ${itemName}`);
        continue;
      }

      console.log(`   Processing: ${itemName}`);
      console.log(`      Current Stock: ${inventoryItem.currentStock}`);
      console.log(`      Adding Qty: ${item.qty}`);

      const previousTotalRateSum = inventoryItem.totalRateSum || 0;
      const previousRateCount = inventoryItem.rateCount || 0;

      const addedTotalRate = (item.rate || 0) * (item.qty || 0);
      const updatedTotalRateSum = previousTotalRateSum + addedTotalRate;
      const updatedRateCount = previousRateCount + (item.qty || 0);

      const updatedAveragePrice = updatedRateCount > 0 ? (updatedTotalRateSum / updatedRateCount) : 0;

      await Inventory.updateOne(
        { inventoryId: inventoryItem.inventoryId },
        {
          $inc: { currentStock: (item.qty || 0) },
          $set: {
            totalRateSum: updatedTotalRateSum,
            rateCount: updatedRateCount,
            averagePrice: updatedAveragePrice,
            lastUpdated: new Date()
          }
        }
      );
      console.log(`      Updated Stock: ${inventoryItem.currentStock + (item.qty || 0)}`);
      console.log(`      Updated Avg Price: ${updatedAveragePrice}`);
    }

    // Save GRN
    console.log("💾 Saving GRN to database...");
    const newGrn = new GRN(grnData);
    await newGrn.save();
    console.log("✅ GRN saved successfully!");
    console.log("   GRN Number:", newGrn.grnNumber);
    console.log("   GRN Total:", newGrn.total);
    console.log("   GRN Items Count:", newGrn.items?.length || 0);

    // ✅ CREATE PAYMENT from GRN (1 GRN = 1 Payment)
    console.log("💰 Creating Payment from GRN...");
    const payment = await updatePaymentFromGRN(newGrn, false);

    if (payment) {
      console.log("✅ Payment created successfully!");
      console.log("   Payment ID:", payment._id);
      console.log("   Payment GRN Number:", payment.grnNumber);
      console.log("   Payment Order Amount:", payment.orderAmount);
      console.log("   Payment Status:", payment.paymentStatus);
    } else {
      console.log("⚠️ WARNING: Payment was NOT created!");
      console.log("   Check GRN data - maybe total is 0 or missing fields");
    }

    console.log("========================================");

    res.status(201).json({
      success: true,
      message: "GRN created successfully",
      data: newGrn,
      payment: payment
    });

  } catch (error) {
    console.error("❌ ERROR in create-grn route:", error);
    console.error("   Error message:", error.message);
    console.error("   Stack trace:", error.stack);
    console.log("========================================");
    res.status(500).json({
      success: false,
      message: "Failed to save GRN",
      error: error.message
    });
  }
});

// ============================================
// GET ALL GRNs
// ============================================
router.get("/get-grns", async (req, res) => {
  try {
    const grns = await GRN.find().lean();
    res.status(200).json({ success: true, data: grns });
  } catch (err) {
    console.error("Error fetching GRNs:", err);
    res.status(500).json({ success: false, message: "Failed to fetch GRNs", error: err.message });
  }
});

// ============================================
// GET GRNs BY PO
// ============================================
router.get("/get-grns-by-po", async (req, res) => {
  try {
    const { poNumber } = req.query;
    if (!poNumber) return res.status(400).json({ error: "PO Number required" });

    const grns = await GRN.find({ poNumber }).lean();
    res.status(200).json({ success: true, data: grns });
  } catch (error) {
    console.error("Error in get-grns-by-po:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================
// UPDATE GRN
// ============================================
router.put("/update-grn/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { lrNumber, transporter, vehicleNo, grnDate, taxSlab, items } = req.body;

    // Find existing GRN
    const existingGrn = await GRN.findOne({ grnNumber: id });
    if (!existingGrn) {
      return res.status(404).json({ success: false, message: "GRN not found" });
    }

    // Update GRN fields
    const updateData = {};
    if (lrNumber !== undefined) updateData.lrNumber = lrNumber;
    if (transporter !== undefined) updateData.transporter = transporter;
    if (vehicleNo !== undefined) updateData.vehicleNo = vehicleNo;
    if (grnDate !== undefined) updateData.grnDate = grnDate;
    if (taxSlab !== undefined) updateData.taxSlab = taxSlab;

    // If items are updated, recalculate totals
    if (items && Array.isArray(items)) {
      updateData.items = items;

      let subtotal = 0;
      items.forEach(item => {
        subtotal += (item.qty || 0) * (item.rate || 0);
      });
      updateData.subtotal = subtotal;

      // Recalculate tax
      const taxRate = taxSlab || existingGrn.taxSlab || 18;
      const isIntraState = existingGrn.gstType === 'intra' || false;
      const cgst = isIntraState ? (subtotal * taxRate / 2 / 100) : 0;
      const sgst = isIntraState ? (subtotal * taxRate / 2 / 100) : 0;
      const igst = !isIntraState ? (subtotal * taxRate / 100) : 0;
      updateData.cgst = cgst;
      updateData.sgst = sgst;
      updateData.igst = igst;
      updateData.total = subtotal + cgst + sgst + igst;
    }

    // Perform update
    const updatedGrn = await GRN.findOneAndUpdate(
      { grnNumber: id },
      updateData,
      { new: true }
    );

    // ✅ UPDATE PAYMENT when GRN is updated
    if (updatedGrn) {
      await updatePaymentFromGRN(updatedGrn, false);
    }

    res.status(200).json({
      success: true,
      message: "GRN updated successfully",
      data: updatedGrn
    });

  } catch (error) {
    console.error("Error updating GRN:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update GRN",
      error: error.message
    });
  }
});

// ============================================
// DELETE GRN
// ============================================
router.delete("/delete-grn/:id", async (req, res) => {
  try {
    const grnNumber = req.params.id;

    const grn = await GRN.findOne({ grnNumber }).lean();
    if (!grn) {
      return res.status(404).json({ success: false, message: "GRN not found" });
    }

    // ✅ DELETE PAYMENT for this GRN
    await updatePaymentFromGRN(grn, true);

    // For each item, deduct stock and recompute price sums safely
    for (const item of grn.items || []) {
      const itemName = item.name;
      if (!itemName) continue;

      const inventoryItem = await Inventory.findOne({ itemName }).lean();
      if (!inventoryItem) continue;

      const removedTotalValue = (item.rate || 0) * (item.qty || 0);
      const previousTotalRateSum = inventoryItem.totalRateSum || 0;
      const previousRateCount = inventoryItem.rateCount || 0;

      const newTotalRateSum = Math.max(0, previousTotalRateSum - removedTotalValue);
      const newRateCount = Math.max(0, previousRateCount - (item.qty || 0));
      const newAveragePrice = newRateCount > 0 ? (newTotalRateSum / newRateCount) : 0;

      await Inventory.updateOne(
        { inventoryId: inventoryItem.inventoryId },
        {
          $inc: { currentStock: -(item.qty || 0) },
          $set: {
            totalRateSum: newTotalRateSum,
            rateCount: newRateCount,
            averagePrice: newAveragePrice,
            lastUpdated: new Date()
          }
        }
      );
    }

    // Delete GRN document
    await GRN.deleteOne({ grnNumber });

    res.status(200).json({
      success: true,
      message: "GRN deleted successfully"
    });

  } catch (error) {
    console.error("Error deleting GRN:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete GRN",
      error: error.message
    });
  }
});

// ============================================
// GET SINGLE GRN
// ============================================
router.get("/get-grn/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const grn = await GRN.findOne({ grnNumber: id }).lean();

    if (!grn) {
      return res.status(404).json({ success: false, message: "GRN not found" });
    }

    // Get payment for this GRN
    const payment = await Payment.findOne({ grnNumber: grn.grnNumber });

    res.status(200).json({
      success: true,
      data: {
        grn,
        payment: payment || null
      }
    });

  } catch (error) {
    console.error("Error fetching GRN:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch GRN",
      error: error.message
    });
  }
});

// ============================================
// GET PAYMENT BY GRN NUMBER
// ============================================
router.get("/get-payment-by-grn/:grnNumber", async (req, res) => {
  try {
    const { grnNumber } = req.params;

    const payment = await Payment.findOne({ grnNumber: grnNumber });
    if (!payment) {
      return res.status(200).json({
        success: true,
        data: null,
        message: "No payment found for this GRN"
      });
    }

    res.status(200).json({
      success: true,
      data: payment
    });

  } catch (error) {
    console.error("Error fetching payment by GRN:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch payment",
      error: error.message
    });
  }
});

// ============================================
// ADD MANUAL PAYMENT TO GRN PAYMENT
// ============================================
router.put("/add-manual-payment/:grnNumber", async (req, res) => {
  try {
    const { grnNumber } = req.params;
    const { amount, paymentDate, paymentMethod, notes } = req.body;

    if (!amount || !paymentDate || !paymentMethod) {
      return res.status(400).json({
        success: false,
        message: "Amount, payment date and payment method are required"
      });
    }

    const payment = await Payment.findOne({ grnNumber });
    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found for this GRN"
      });
    }

    // Validate amount
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid amount"
      });
    }

    if (amountNum > payment.remainingAmount) {
      return res.status(400).json({
        success: false,
        message: `Amount exceeds remaining balance. Remaining: ₹${payment.remainingAmount}`
      });
    }

    // Add manual payment
    payment.paymentHistory.push({
      amount: amountNum,
      paymentDate: new Date(paymentDate),
      paymentMethod: paymentMethod,
      notes: notes || `Manual payment for GRN: ${grnNumber}`
    });

    // Update totals
    payment.paidAmount += amountNum;
    payment.remainingAmount = payment.orderAmount - payment.paidAmount;

    // Update status
    if (payment.paidAmount >= payment.orderAmount) {
      payment.paymentStatus = 'Full Paid';
      payment.remainingAmount = 0;
    } else if (payment.paidAmount > 0) {
      payment.paymentStatus = 'Partial Paid';
    } else {
      payment.paymentStatus = 'Not Paid';
    }

    await payment.save();

    res.status(200).json({
      success: true,
      message: "Manual payment added successfully",
      data: payment
    });

  } catch (error) {
    console.error("Error adding manual payment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to add manual payment",
      error: error.message
    });
  }
});

module.exports = router;