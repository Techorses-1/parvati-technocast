const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Sales = require("../models/salesModel");
const GlobalCounter = require("../models/globalCounter");
const SalesPayment = require("../models/salesPaymentModel");
const BOM = require("../models/bomModel");
const Inventory = require("../models/inventory");
const ProducedProduct = require("../models/producedProductModel"); // ✅ NEW



const multer = require("multer");
const XLSX = require("xlsx");

// Configure multer for file upload
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype.includes('excel') || file.mimetype.includes('spreadsheet')) {
      cb(null, true);
    } else {
      cb(new Error('Please upload an Excel file'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// ✅ HELPER FUNCTION: Generate Produced Product ID (mirrors workorder.js pattern)
async function generateProducedProductId() {
  const counterId = "producedProduct";
  let counter = await GlobalCounter.findOne({ id: counterId });

  if (!counter) {
    counter = await GlobalCounter.create({ id: counterId, count: 1 });
  } else {
    counter.count += 1;
    await counter.save();
  }

  return `PROD${String(counter.count).padStart(4, "0")}`;
}

// Create new sales invoice
router.post("/create-sale", async (req, res) => {
  try {
    const counterId = "sales";
    let counter = await GlobalCounter.findOne({ id: counterId });

    if (!counter) {
      counter = await GlobalCounter.create({ id: counterId, count: 1 });
    } else {
      counter.count += 1;
      await counter.save();
    }

    const newInvoiceNumber = `INV2025${String(counter.count).padStart(4, "0")}`;
    req.body.invoiceNumber = newInvoiceNumber;

    if (req.body.ewayBill) {
      req.body.ewayBill.docNo = newInvoiceNumber;
    }

    const newSale = new Sales(req.body);
    await newSale.save();

    // ✅ AUTO-CREATE SALES PAYMENT RECORD
    const newSalesPayment = new SalesPayment({
      invoiceNumber: newInvoiceNumber,
      customerId: newSale.receiver?.customerId || "",
      customerName: newSale.receiver?.name || "",
      companyName: newSale.receiver?.companyName || "",
      orderAmount: newSale.total,
      paidAmount: 0,
      remainingAmount: newSale.total,
      paymentStatus: 'Not Paid'
    });

    await newSalesPayment.save();

    res.status(201).json({
      success: true,
      message: "Invoice created successfully",
      data: newSale,
      payment: newSalesPayment
    });
  } catch (error) {
    console.error("Error creating sale:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create sale",
      error: error.message,
    });
  }
});

// Get all sales invoices
router.get("/get-sales", async (req, res) => {
  try {
    const sales = await Sales.find({});
    res.status(200).json({ success: true, data: sales });
  } catch (error) {
    console.error("Error fetching sales:", error);
    res.status(500).json({ success: false, message: "Failed to fetch sales" });
  }
});

// Get sales by work order number
router.get("/get-sales-by-wo", async (req, res) => {
  try {
    const { workOrderNumber } = req.query;
    if (!workOrderNumber) {
      return res.status(400).json({ success: false, message: "Work Order Number is required" });
    }

    const sales = await Sales.find({ workOrderNumber });
    res.status(200).json({ success: true, data: sales });
  } catch (error) {
    console.error("Error fetching sales by work order:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch sales by work order",
      error: error.message,
    });
  }
});

// Get single sale by invoiceNumber
router.get("/get-sale/:invoiceNumber", async (req, res) => {
  try {
    const sale = await Sales.findOne({ invoiceNumber: req.params.invoiceNumber });
    if (!sale) return res.status(404).json({ success: false, message: "Sale not found" });

    res.status(200).json({ success: true, data: sale });
  } catch (error) {
    console.error("Error retrieving sale:", error);
    res.status(500).json({ success: false, message: "Error retrieving sale", error: error.message });
  }
});

// Update sale with image URL
router.put("/update-sale-image/:invoiceNumber", async (req, res) => {
  try {
    const { invoiceNumber } = req.params;
    const { imageUrl } = req.body;

    if (!imageUrl) return res.status(400).json({ success: false, message: "imageUrl is required" });

    const updatedSale = await Sales.findOneAndUpdate(
      { invoiceNumber },
      { imageUrl },
      { new: true }
    );

    res.status(200).json({ success: true, message: "Image URL updated successfully", data: updatedSale });
  } catch (error) {
    console.error("Error updating sale image:", error);
    res.status(500).json({ success: false, message: "Failed to update sale image", error: error.message });
  }
});

// Update sale
router.put("/update-sale/:id", async (req, res) => {
  try {
    const { createdAt, updatedAt, invoiceNumber, ...updateData } = req.body;

    const updatedSale = await Sales.findOneAndUpdate(
      { invoiceNumber: req.params.id },
      updateData,
      { new: true }
    );

    // ✅ UPDATE SALES PAYMENT RECORD IF TOTAL AMOUNT CHANGED
    if (updateData.total && updatedSale) {
      const salesPayment = await SalesPayment.findOne({ invoiceNumber: req.params.id });
      if (salesPayment) {
        salesPayment.orderAmount = updatedSale.total;
        salesPayment.remainingAmount = updatedSale.total - salesPayment.paidAmount;

        if (salesPayment.paidAmount >= updatedSale.total) {
          salesPayment.paymentStatus = 'Full Paid';
          salesPayment.remainingAmount = 0;
        } else if (salesPayment.paidAmount > 0) {
          salesPayment.paymentStatus = 'Partial Paid';
        } else {
          salesPayment.paymentStatus = 'Not Paid';
        }

        await salesPayment.save();
      }
    }

    res.status(200).json({ success: true, data: updatedSale });
  } catch (error) {
    console.error("Error updating sale:", error);
    res.status(500).json({ success: false, message: "Failed to update sale", error: error.message });
  }
});

// Delete sale
router.delete("/delete-sale/:id", async (req, res) => {
  try {
    await Sales.deleteOne({ invoiceNumber: req.params.id });

    // ✅ DELETE SALES PAYMENT RECORD TOO
    await SalesPayment.deleteOne({ invoiceNumber: req.params.id });

    res.status(200).json({ success: true, message: "Sale deleted successfully" });
  } catch (error) {
    console.error("Error deleting sale:", error);
    res.status(500).json({ success: false, message: "Failed to delete sale", error: error.message });
  }
});


// ✅ NEW ROUTE: Upload E-Invoice Details from Excel
router.put("/update-einvoice-details/:invoiceNumber", upload.single('excelFile'), async (req, res) => {
  try {
    const { invoiceNumber } = req.params;

    if (!req.file) {
      return res.status(400).json({ success: false, message: "Excel file is required" });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const excelData = XLSX.utils.sheet_to_json(worksheet);

    if (excelData.length === 0) {
      return res.status(400).json({ success: false, message: "Excel file is empty" });
    }

    const firstRow = excelData[0];

    const eInvoiceData = {
      ackDate: firstRow['Ack Date'] || firstRow['AckDate'] || firstRow['ackDate'] || '',
      ackNo: firstRow['Ack No'] || firstRow['AckNo'] || firstRow['ackNo'] || '',
      irn: firstRow['IRN'] || firstRow['irn'] || ''
    };

    if (!eInvoiceData.irn) {
      return res.status(400).json({ success: false, message: "IRN field is required in Excel file" });
    }

    const updatedSale = await Sales.findOneAndUpdate(
      { invoiceNumber },
      eInvoiceData,
      { new: true }
    );

    if (!updatedSale) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    res.status(200).json({
      success: true,
      message: "E-invoice details updated successfully",
      data: {
        invoiceNumber,
        ackDate: eInvoiceData.ackDate,
        ackNo: eInvoiceData.ackNo,
        irn: eInvoiceData.irn
      }
    });

  } catch (error) {
    console.error("Error updating e-invoice details:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process Excel file",
      error: error.message
    });
  }
});


// ============================================
// ✅ HELPER: Recalculate invoice totals from a given subtotal
// (shared by reject + delete-reject routes so both use identical math)
// ============================================
function recalcInvoiceTotals(sale, newSubtotal) {
  const isIntraState = sale.receiver?.gstin?.startsWith("24");
  const taxRate = sale.taxSlab || 0;

  const cgst = isIntraState ? +(newSubtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
  const sgst = isIntraState ? +(newSubtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
  const igst = !isIntraState ? +(newSubtotal * (taxRate / 100)).toFixed(2) : 0;

  const totalBeforeTCS = +(newSubtotal + cgst + sgst + igst).toFixed(2);
  const tcs = sale.tcsPercent ? +(totalBeforeTCS * sale.tcsPercent / 100).toFixed(2) : 0;
  const total = +(totalBeforeTCS + tcs).toFixed(2);

  return { subtotal: +newSubtotal.toFixed(2), cgst, sgst, igst, total };
}

// ============================================
// ✅ HELPER: Sync linked SalesPayment record to a new total
// ============================================
async function syncSalesPayment(invoiceNumber, newTotal) {
  const salesPayment = await SalesPayment.findOne({ invoiceNumber });
  if (!salesPayment) return;

  salesPayment.orderAmount = newTotal;
  salesPayment.remainingAmount = Math.max(0, newTotal - salesPayment.paidAmount);

  if (salesPayment.paidAmount >= newTotal) {
    salesPayment.paymentStatus = 'Full Paid';
    salesPayment.remainingAmount = 0;
  } else if (salesPayment.paidAmount > 0) {
    salesPayment.paymentStatus = 'Partial Paid';
  } else {
    salesPayment.paymentStatus = 'Not Paid';
  }

  await salesPayment.save();
}

// ============================================
// ROUTE: Reject/Return Sale Item(s)
// Splits returnedQty into:
//   - restoreQty  → added directly to ProducedProduct (finished-goods stock)
//   - remaining   → BOM-exploded and restocked into raw-material Inventory
// ============================================
router.post("/reject-sale/:invoiceNumber", async (req, res) => {
  try {
    const { invoiceNumber } = req.params;
    const { rejectedItems, rejectedBy } = req.body;
    // rejectedItems expected: [{ bomId, productName, returnedQty, restoreQty, refundAmount, reason }]

    if (!rejectedItems || rejectedItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one rejected item is required"
      });
    }

    const sale = await Sales.findOne({ invoiceNumber });
    if (!sale) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found"
      });
    }

    let totalRefund = 0;

    for (const rejItem of rejectedItems) {
      const { bomId, returnedQty, restoreQty = 0, refundAmount } = rejItem;

      // ✅ Validate returned qty doesn't exceed sold qty (minus already-returned qty for same bomId)
      const soldItem = sale.items.find(i => i.bomId === bomId);
      if (!soldItem) {
        return res.status(400).json({
          success: false,
          message: `Item with bomId ${bomId} not found on this invoice`
        });
      }

      const alreadyReturned = sale.rejectedItems
        .filter(r => r.bomId === bomId)
        .reduce((sum, r) => sum + (r.returnedQty || 0), 0);

      if ((alreadyReturned + returnedQty) > soldItem.quantity) {
        return res.status(400).json({
          success: false,
          message: `Returned qty exceeds sold qty for ${soldItem.name} (Sold: ${soldItem.quantity}, Already Returned: ${alreadyReturned})`
        });
      }

      // ✅ Validate restoreQty doesn't exceed returnedQty
      if (restoreQty > returnedQty) {
        return res.status(400).json({
          success: false,
          message: `Restore qty (${restoreQty}) cannot exceed returned qty (${returnedQty}) for ${soldItem.name}`
        });
      }

      const explodeQty = returnedQty - restoreQty;

      // ✅ Generate one shared id up front — used both as the rejectedItems
      // subdocument _id and as the reference stamped on the ProducedProduct
      // sourceEntries row, so a later delete can find and reverse both sides.
      const rejectId = new mongoose.Types.ObjectId();

      // ✅ PART A: restoreQty → straight into ProducedProduct (finished-goods stock)
      if (restoreQty > 0) {
        let producedProduct = await ProducedProduct.findOne({ bomId });

        if (producedProduct) {
          producedProduct.sourceEntries.push({
            source: "Sales Rejection",
            quantity: restoreQty,
            producedDate: new Date(),
            invoiceNumber,
            rejectId: rejectId.toString()
          });
          producedProduct.totalQuantity += restoreQty;
          producedProduct.availableQuantity += restoreQty;
          await producedProduct.save();
        } else {
          const producedProductId = await generateProducedProductId();
          producedProduct = new ProducedProduct({
            producedProductId,
            bomId,
            productName: rejItem.productName || soldItem.name,
            description: soldItem.description,
            hsnCode: soldItem.hsn,
            unit: soldItem.units,
            totalQuantity: restoreQty,
            availableQuantity: restoreQty,
            sourceEntries: [{
              source: "Sales Rejection",
              quantity: restoreQty,
              producedDate: new Date(),
              invoiceNumber,
              rejectId: rejectId.toString()
            }]
          });
          await producedProduct.save();
        }
      }

      // ✅ PART B: remaining qty (returnedQty - restoreQty) → BOM explosion → raw Inventory
      if (explodeQty > 0) {
        const bom = await BOM.findOne({ bomId });
        if (bom && bom.items?.length > 0) {
          for (const bomComponent of bom.items) {
            const restockQty = (bomComponent.requiredQty || 0) * explodeQty;

            await Inventory.findOneAndUpdate(
              { itemId: bomComponent.itemId },
              {
                $inc: { currentStock: restockQty },
                $set: { lastUpdated: new Date() }
              }
            );
            // Note: if no matching Inventory doc exists for this itemId,
            // findOneAndUpdate does nothing (no upsert) — that item's stock
            // simply won't be restocked.
          }
        }
      }

      // ✅ Push reject entry into sale (with the shared _id so it can be
      // referenced/deleted later, and restoreQty stored for reversal)
      sale.rejectedItems.push({
        _id: rejectId,
        bomId,
        productName: rejItem.productName || soldItem.name,
        returnedQty,
        restoreQty,
        refundAmount: refundAmount || 0,
        reason: rejItem.reason || "",
        rejectedBy: rejectedBy || "Admin"
      });

      totalRefund += (refundAmount || 0);
    }

    // ✅ Recalculate invoice totals (refund subtracted from subtotal — pre-tax)
    const newSubtotal = sale.subtotal - totalRefund;
    const totals = recalcInvoiceTotals(sale, newSubtotal);

    sale.subtotal = totals.subtotal;
    sale.cgst = totals.cgst;
    sale.sgst = totals.sgst;
    sale.igst = totals.igst;
    sale.total = totals.total;

    await sale.save();

    // ✅ Sync linked SalesPayment record
    await syncSalesPayment(invoiceNumber, totals.total);

    res.status(200).json({
      success: true,
      message: "Item(s) rejected, stock restored/restocked, and invoice updated successfully",
      data: sale
    });

  } catch (error) {
    console.error("Error rejecting sale item:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process rejection",
      error: error.message
    });
  }
});


// ============================================
// ✅ NEW ROUTE: Delete a Rejection Entry — full reversal
// Undoes exactly what that one reject event did:
//   - subtracts restoreQty back out of ProducedProduct
//   - subtracts the BOM-exploded qty back out of raw Inventory
//   - adds the refundAmount back to the invoice subtotal, recalculates totals
//   - removes the entry from sale.rejectedItems
// ============================================
router.delete("/reject-sale/:invoiceNumber/:rejectId", async (req, res) => {
  try {
    const { invoiceNumber, rejectId } = req.params;

    const sale = await Sales.findOne({ invoiceNumber });
    if (!sale) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found"
      });
    }

    const rejectEntry = sale.rejectedItems.id(rejectId);
    if (!rejectEntry) {
      return res.status(404).json({
        success: false,
        message: "Rejection entry not found on this invoice"
      });
    }

    const { bomId, returnedQty, restoreQty = 0, refundAmount = 0 } = rejectEntry;
    const explodeQty = returnedQty - restoreQty;

    // ✅ PART A: Reverse the ProducedProduct restore
    if (restoreQty > 0) {
      const producedProduct = await ProducedProduct.findOne({ bomId });
      if (producedProduct) {
        producedProduct.totalQuantity = Math.max(0, producedProduct.totalQuantity - restoreQty);
        producedProduct.availableQuantity = Math.max(0, producedProduct.availableQuantity - restoreQty);

        // Remove the matching sourceEntries row for this rejectId
        producedProduct.sourceEntries = producedProduct.sourceEntries.filter(
          entry => entry.rejectId !== rejectId
        );

        await producedProduct.save();
      }
      // If no ProducedProduct doc exists anymore (e.g. manually deleted), nothing to reverse there.
    }

    // ✅ PART B: Reverse the raw-material Inventory restock
    if (explodeQty > 0) {
      const bom = await BOM.findOne({ bomId });
      if (bom && bom.items?.length > 0) {
        for (const bomComponent of bom.items) {
          const restockQty = (bomComponent.requiredQty || 0) * explodeQty;

          const inventoryItem = await Inventory.findOne({ itemId: bomComponent.itemId });
          if (inventoryItem) {
            inventoryItem.currentStock = Math.max(0, (inventoryItem.currentStock || 0) - restockQty);
            inventoryItem.lastUpdated = new Date();
            await inventoryItem.save();
          }
        }
      }
    }

    // ✅ PART C: Add the refund back to subtotal, recalculate totals
    const newSubtotal = sale.subtotal + refundAmount;
    const totals = recalcInvoiceTotals(sale, newSubtotal);

    sale.subtotal = totals.subtotal;
    sale.cgst = totals.cgst;
    sale.sgst = totals.sgst;
    sale.igst = totals.igst;
    sale.total = totals.total;

    // ✅ PART D: Remove the rejection entry itself
    sale.rejectedItems.pull(rejectId);

    await sale.save();

    // ✅ Sync linked SalesPayment record
    await syncSalesPayment(invoiceNumber, totals.total);

    res.status(200).json({
      success: true,
      message: "Rejection entry reversed successfully",
      data: sale
    });

  } catch (error) {
    console.error("Error reversing rejection entry:", error);
    res.status(500).json({
      success: false,
      message: "Failed to reverse rejection entry",
      error: error.message
    });
  }
});


module.exports = router;