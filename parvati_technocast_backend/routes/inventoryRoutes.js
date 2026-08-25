const express = require("express");
const router = express.Router();
const Inventory = require("../models/inventory");

// GET /api/inventory - Get all inventory items
router.get("/get-inventory", async (req, res) => {
  try {
    const inventory = await Inventory.find(); // <-- replaced scan()

    res.status(200).json({
      success: true,
      data: inventory,
    });
  } catch (error) {
    console.error("Error fetching inventory:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch inventory",
    });
  }
});

module.exports = router;
