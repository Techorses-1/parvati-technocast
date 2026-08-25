const express = require("express");
const router = express.Router();
const Unit = require("../models/Unit");

// CREATE single unit
router.post("/create-unit", async (req, res) => {
  try {
    const { unitName } = req.body;
    
    // Convert to lowercase and trim
    const cleanedUnitName = unitName.toLowerCase().trim();
    
    // Check if unit already exists
    const existingUnit = await Unit.findOne({ unitName: cleanedUnitName });
    
    if (existingUnit) {
      return res.status(400).json({
        message: "Unit with this name already exists",
        field: "unitName",
      });
    }
    
    const unit = new Unit({ unitName: cleanedUnitName });
    const savedUnit = await unit.save();
    
    res.status(201).json(savedUnit);
  } catch (error) {
    console.error("Error creating unit:", error);
    res.status(500).json({ message: "Error creating unit", error });
  }
});

// CREATE multiple units (batch)
router.post("/create-units-batch", async (req, res) => {
  try {
    const { units } = req.body; // Expecting array of unit objects: [{ unitName: "kg" }, { unitName: "liter" }]
    
    if (!units || !units.length) {
      return res.status(400).json({ message: "No units provided" });
    }
    
    const results = [];
    const errors = [];
    
    for (let i = 0; i < units.length; i++) {
      try {
        const unitName = units[i].unitName.toLowerCase().trim();
        
        // Check if exists
        const existingUnit = await Unit.findOne({ unitName });
        
        if (existingUnit) {
          errors.push({
            row: i + 1,
            unitName: units[i].unitName,
            error: "Unit already exists"
          });
          continue;
        }
        
        const unit = new Unit({ unitName });
        const savedUnit = await unit.save();
        results.push(savedUnit);
      } catch (err) {
        errors.push({
          row: i + 1,
          unitName: units[i].unitName,
          error: err.message
        });
      }
    }
    
    res.status(201).json({
      success: results,
      failed: errors,
      totalSuccess: results.length,
      totalFailed: errors.length
    });
  } catch (error) {
    console.error("Error creating units batch:", error);
    res.status(500).json({ message: "Error creating units batch", error });
  }
});

// GET all units
router.get("/get-units", async (req, res) => {
  try {
    const units = await Unit.find().sort({ createdAt: -1 });
    res.status(200).json(units);
  } catch (error) {
    console.error("Error fetching units:", error);
    res.status(500).json({ message: "Error fetching units", error });
  }
});

// UPDATE unit
router.put("/update-unit/:id", async (req, res) => {
  try {
    const { unitName } = req.body;
    const cleanedUnitName = unitName.toLowerCase().trim();
    
    // Check if another unit with same name exists
    const existingUnit = await Unit.findOne({ 
      unitName: cleanedUnitName,
      unitId: { $ne: req.params.id } // Exclude current unit
    });
    
    if (existingUnit) {
      return res.status(400).json({
        message: "Unit with this name already exists",
        field: "unitName",
      });
    }
    
    const updatedUnit = await Unit.findOneAndUpdate(
      { unitId: req.params.id },
      { unitName: cleanedUnitName },
      { new: true }
    );
    
    if (!updatedUnit) {
      return res.status(404).json({ message: "Unit not found" });
    }
    
    res.status(200).json(updatedUnit);
  } catch (error) {
    console.error("Error updating unit:", error);
    res.status(500).json({ message: "Error updating unit", error });
  }
});

// DELETE unit
router.delete("/delete-unit/:id", async (req, res) => {
  try {
    const deletedUnit = await Unit.findOneAndDelete({ unitId: req.params.id });
    
    if (!deletedUnit) {
      return res.status(404).json({ message: "Unit not found" });
    }
    
    res.status(200).json({ message: "Unit deleted successfully", unit: deletedUnit });
  } catch (error) {
    console.error("Error deleting unit:", error);
    res.status(500).json({ message: "Error deleting unit", error });
  }
});

module.exports = router;