const express = require("express");
const router = express.Router();
const Payment = require("../models/paymentModel");
const SalesPayment = require("../models/salesPaymentModel");

// ============================================
// PURCHASE PAYMENT ROUTES
// ============================================

// ✅ Get all purchase payments (SHOWS ALL - 1 per GRN)
router.get("/purchase-payments", async (req, res) => {
  try {
    const payments = await Payment.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: payments
    });
  } catch (error) {
    console.error("Error fetching payments:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching payments",
      error: error.message
    });
  }
});

// ✅ Get payment by GRN Number (NOT by PO)
router.get("/payment-by-grn/:grnNumber", async (req, res) => {
  try {
    const { grnNumber } = req.params;

    const payment = await Payment.findOne({ grnNumber: grnNumber });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found for this GRN"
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
      message: "Error fetching payment by GRN",
      error: error.message
    });
  }
});

// ✅ Get ALL payments for a PO (returns multiple payments)
router.get("/payments-by-po/:poNumber", async (req, res) => {
  try {
    const { poNumber } = req.params;

    const payments = await Payment.find({ poNumber: poNumber }).sort({ createdAt: -1 });

    if (payments.length === 0) {
      return res.status(200).json({
        success: true,
        data: [],
        message: "No payments found for this PO"
      });
    }

    res.status(200).json({
      success: true,
      data: payments,
      count: payments.length
    });
  } catch (error) {
    console.error("Error fetching payments by PO:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching payments by PO",
      error: error.message
    });
  }
});

// ✅ Add manual payment to SPECIFIC GRN payment (NOT by PO)
router.put("/add-payment/:grnNumber", async (req, res) => {
  try {
    console.log("========================================");
    console.log("🟢 ADD MANUAL PAYMENT ROUTE CALLED");
    console.log("📌 GRN Number:", req.params.grnNumber);
    console.log("📌 Request Body:", JSON.stringify(req.body, null, 2));

    const { grnNumber } = req.params;
    const { amount, paymentDate, paymentMethod, notes } = req.body;

    // Validate required fields
    console.log("🔍 Validating required fields...");
    if (!amount || !paymentDate || !paymentMethod) {
      console.log("❌ Missing required fields:");
      console.log("   amount:", amount);
      console.log("   paymentDate:", paymentDate);
      console.log("   paymentMethod:", paymentMethod);
      console.log("========================================");
      return res.status(400).json({
        success: false,
        message: "Amount, payment date and payment method are required"
      });
    }
    console.log("✅ All required fields present");

    // Find payment for this GRN
    console.log(`🔍 Looking for payment with GRN: ${grnNumber}`);
    const payment = await Payment.findOne({ grnNumber: grnNumber });
    
    if (!payment) {
      console.log(`❌ Payment NOT found for GRN: ${grnNumber}`);
      console.log("========================================");
      return res.status(404).json({
        success: false,
        message: "Payment record not found for this GRN"
      });
    }
    console.log(`✅ Payment found:`);
    console.log(`   Payment ID: ${payment._id}`);
    console.log(`   Order Amount: ${payment.orderAmount}`);
    console.log(`   Current Paid Amount: ${payment.paidAmount}`);
    console.log(`   Current Remaining: ${payment.remainingAmount}`);
    console.log(`   Current Status: ${payment.paymentStatus}`);
    console.log(`   History Count: ${payment.paymentHistory.length}`);

    // Validate amount
    console.log("🔍 Validating amount...");
    const amountNum = parseFloat(amount);
    console.log(`   Amount entered: ${amount}`);
    console.log(`   Amount parsed: ${amountNum}`);
    
    if (isNaN(amountNum) || amountNum <= 0) {
      console.log(`❌ Invalid amount: ${amount}`);
      console.log("========================================");
      return res.status(400).json({
        success: false,
        message: "Please enter a valid amount"
      });
    }

    if (amountNum > payment.remainingAmount) {
      console.log(`❌ Amount exceeds remaining balance:`);
      console.log(`   Amount: ${amountNum}`);
      console.log(`   Remaining: ${payment.remainingAmount}`);
      console.log("========================================");
      return res.status(400).json({
        success: false,
        message: `Amount exceeds remaining balance. Remaining: ₹${payment.remainingAmount}`
      });
    }
    console.log(`✅ Amount validation passed: ${amountNum}`);

    // Add manual payment
    console.log("📝 Adding manual payment to history...");
    const newPaymentEntry = {
      amount: amountNum,
      paymentDate: new Date(paymentDate),
      paymentMethod: paymentMethod,
      notes: notes || `Manual payment for GRN: ${grnNumber}`
    };
    console.log(`   Payment Entry:`, JSON.stringify(newPaymentEntry, null, 2));

    payment.paymentHistory.push(newPaymentEntry);
    console.log(`   ✅ Payment added to history. New history count: ${payment.paymentHistory.length}`);

    // Update totals
    const oldPaidAmount = payment.paidAmount;
    const oldRemainingAmount = payment.remainingAmount;
    
    payment.paidAmount += amountNum;
    payment.remainingAmount = payment.orderAmount - payment.paidAmount;
    payment.updatedAt = new Date();
    
    console.log(`💰 Totals updated:`);
    console.log(`   Old Paid Amount: ${oldPaidAmount}`);
    console.log(`   New Paid Amount: ${payment.paidAmount}`);
    console.log(`   Old Remaining: ${oldRemainingAmount}`);
    console.log(`   New Remaining: ${payment.remainingAmount}`);

    // Update status
    console.log("📊 Updating payment status...");
    if (payment.paidAmount >= payment.orderAmount) {
      payment.paymentStatus = 'Full Paid';
      payment.remainingAmount = 0;
      console.log(`   ✅ Status set to: FULL PAID`);
    } else if (payment.paidAmount > 0) {
      payment.paymentStatus = 'Partial Paid';
      console.log(`   ⚠️ Status set to: PARTIAL PAID`);
    } else {
      payment.paymentStatus = 'Not Paid';
      console.log(`   ❌ Status set to: NOT PAID`);
    }

    // Save payment
    console.log("💾 Saving payment to database...");
    await payment.save();
    console.log("✅ Payment saved successfully!");

    console.log("📤 Response Data:");
    console.log(`   Payment ID: ${payment._id}`);
    console.log(`   GRN Number: ${payment.grnNumber}`);
    console.log(`   Order Amount: ${payment.orderAmount}`);
    console.log(`   Paid Amount: ${payment.paidAmount}`);
    console.log(`   Remaining Amount: ${payment.remainingAmount}`);
    console.log(`   Payment Status: ${payment.paymentStatus}`);
    console.log(`   History Count: ${payment.paymentHistory.length}`);
    console.log("========================================");

    res.status(200).json({
      success: true,
      message: "Manual payment added successfully",
      data: payment
    });

  } catch (error) {
    console.error("❌ ERROR in add-payment route:", error);
    console.error("   Error message:", error.message);
    console.error("   Stack trace:", error.stack);
    console.log("========================================");
    res.status(500).json({
      success: false,
      message: "Error adding payment",
      error: error.message
    });
  }
});

// ✅ Get payment details by GRN Number (for history)
router.get("/payment-details/:grnNumber", async (req, res) => {
  try {
    const { grnNumber } = req.params;
    const payment = await Payment.findOne({ grnNumber: grnNumber });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found"
      });
    }

    res.status(200).json({
      success: true,
      data: payment
    });
  } catch (error) {
    console.error("Error fetching payment details:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching payment details",
      error: error.message
    });
  }
});

// ============================================
// SALES PAYMENT ROUTES (UNCHANGED)
// ============================================

// Get all sales payments
router.get("/sales-payments", async (req, res) => {
  try {
    const salesPayments = await SalesPayment.find().sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      data: salesPayments
    });
  } catch (error) {
    console.error("Error fetching sales payments:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching sales payments",
      error: error.message
    });
  }
});

// Get sales payment details with history
router.get("/sales-payment-details/:invoiceNumber", async (req, res) => {
  try {
    const { invoiceNumber } = req.params;
    const salesPayment = await SalesPayment.findOne({ invoiceNumber });

    if (!salesPayment) {
      return res.status(404).json({
        success: false,
        message: "Sales payment record not found"
      });
    }

    res.status(200).json({
      success: true,
      data: salesPayment
    });
  } catch (error) {
    console.error("Error fetching sales payment details:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching sales payment details",
      error: error.message
    });
  }
});

// Add new sales payment entry
router.put("/add-sales-payment/:invoiceNumber", async (req, res) => {
  try {
    const { invoiceNumber } = req.params;
    const { amount, paymentDate, paymentMethod, notes } = req.body;

    if (!amount || !paymentDate || !paymentMethod) {
      return res.status(400).json({
        success: false,
        message: "Amount, payment date and payment method are required"
      });
    }

    const salesPayment = await SalesPayment.findOne({ invoiceNumber });
    if (!salesPayment) {
      return res.status(404).json({
        success: false,
        message: "Sales payment record not found"
      });
    }

    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid amount"
      });
    }

    if (amountNum > salesPayment.remainingAmount) {
      return res.status(400).json({
        success: false,
        message: `Amount exceeds remaining balance. Remaining: ₹${salesPayment.remainingAmount}`
      });
    }

    const newPaymentEntry = {
      amount: amountNum,
      paymentDate: new Date(paymentDate),
      paymentMethod: paymentMethod,
      notes: notes || `Manual payment for Invoice: ${invoiceNumber}`
    };

    salesPayment.paymentHistory.push(newPaymentEntry);
    salesPayment.paidAmount += amountNum;
    salesPayment.remainingAmount = salesPayment.orderAmount - salesPayment.paidAmount;
    salesPayment.updatedAt = new Date();

    if (salesPayment.paidAmount >= salesPayment.orderAmount) {
      salesPayment.paymentStatus = 'Full Paid';
      salesPayment.remainingAmount = 0;
    } else if (salesPayment.paidAmount > 0) {
      salesPayment.paymentStatus = 'Partial Paid';
    } else {
      salesPayment.paymentStatus = 'Not Paid';
    }

    await salesPayment.save();

    res.status(200).json({
      success: true,
      message: "Sales payment added successfully",
      data: salesPayment
    });
  } catch (error) {
    console.error("Error adding sales payment:", error);
    res.status(500).json({
      success: false,
      message: "Error adding sales payment",
      error: error.message
    });
  }
});

module.exports = router;