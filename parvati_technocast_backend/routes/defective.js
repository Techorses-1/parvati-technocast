const express = require("express");
const router = express.Router();
const Defective = require("../models/defectiveModel");
const RestoreDefective = require("../models/restoreDefectiveModel");
const Inventory = require("../models/inventory");
const GlobalCounter = require("../models/globalCounter");

// Helper: update inventory for defect/restore
const updateInventoryForDefect = async (items, isRestore = false) => {
  for (const item of items) {
    const inventoryItem = await Inventory.findOne({ itemId: item.itemId });
    if (!inventoryItem) {
      if (!isRestore) {
        await Inventory.create({
          itemId: item.itemId,
          itemName: item.itemName,
          hsnCode: item.hsnCode,
          description: item.itemDescription,
          currentStock: 0,
          defect: item.quantity || 0
        });
      }
      continue;
    }

    if (isRestore) {
      inventoryItem.defect = Math.max(0, (inventoryItem.defect || 0) - item.quantity);
      inventoryItem.currentStock += item.quantity;
    } else {
      inventoryItem.defect = (inventoryItem.defect || 0) + item.quantity;
      inventoryItem.currentStock = Math.max(0, (inventoryItem.currentStock || 0) - item.quantity);
    }

    inventoryItem.lastUpdated = new Date();
    await inventoryItem.save();
  }
};

// GET all defectives
router.get("/get-defectives", async (req, res) => {
  try {
    const defectives = await Defective.find();
    res.status(200).json(defectives);
  } catch (error) {
    res.status(500).json({ message: "Error fetching defectives", error });
  }
});

// CREATE defective
router.post("/create-defective", async (req, res) => {
  try {
    const { type, items, date } = req.body;

    let counter = await GlobalCounter.findOne({ id: "defective" });
    if (!counter) counter = await GlobalCounter.create({ id: "defective", count: 1 });
    else counter.count += 1, await counter.save();

    const defectiveNumber = `DF2025${String(counter.count).padStart(4, "0")}`;

    const newDefective = await Defective.create({
      ...req.body,
      defectiveNumber
    });

    if (type === "defectFinds") await updateInventoryForDefect(items, false);
    else if (type === "restoreDefects") await updateInventoryForDefect(items, true);

    res.status(201).json({ success: true, data: newDefective });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE defective (reverse inventory)
router.delete("/delete-defective/:id", async (req, res) => {
  try {
    const defective = await Defective.findById(req.params.id);
    if (!defective) return res.status(404).json({ message: "Defective not found" });

    if (defective.type === "defectFinds") await updateInventoryForDefect(defective.items, true);
    else if (defective.type === "restoreDefects") await updateInventoryForDefect(defective.items, false);

    await defective.deleteOne();
    res.status(200).json({ success: true, message: "Deleted successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// VALIDATE restore quantities
const validateRestoreQuantities = async (defectiveId, items) => {
  const validationErrors = [];
  const original = await Defective.findById(defectiveId);
  if (!original) throw new Error("Original defective record not found");

  for (const restoreItem of items) {
    const originalItem = original.items.find(i => i.itemId === restoreItem.itemId);
    if (!originalItem) {
      validationErrors.push({ itemId: restoreItem.itemId, error: "Not found in original record" });
      continue;
    }
    if (restoreItem.quantity > originalItem.quantity) {
      validationErrors.push({
        itemId: restoreItem.itemId,
        error: `Cannot restore more than original defective quantity (${originalItem.quantity})`
      });
    }
    const inventoryItem = await Inventory.findOne({ itemId: restoreItem.itemId });
    if (inventoryItem && restoreItem.quantity > (inventoryItem.defect || 0)) {
      validationErrors.push({
        itemId: restoreItem.itemId,
        error: `Cannot restore more than current defect quantity (${inventoryItem.defect || 0})`
      });
    }
  }
  return validationErrors;
};

// CREATE restore defective
router.post("/create-restore-defective", async (req, res) => {
  try {
    const { defectiveReferenceId, items, date, notes } = req.body;

    const errors = await validateRestoreQuantities(defectiveReferenceId, items);
    if (errors.length > 0) return res.status(400).json({ success: false, errors });

    const originalDefective = await Defective.findById(defectiveReferenceId);

    let counter = await GlobalCounter.findOne({ id: "restoreDefective" });
    if (!counter) counter = await GlobalCounter.create({ id: "restoreDefective", count: 1 });
    else counter.count += 1, await counter.save();

    const restoreNumber = `RD2025${String(counter.count).padStart(4, "0")}`;

    const newRestore = await RestoreDefective.create({
      restoreNumber,
      date,
      defectiveReferenceId,
      defectiveReferenceNumber: originalDefective.defectiveNumber,
      items: items.map(ri => {
        const originalItem = originalDefective.items.find(i => i.itemId === ri.itemId);
        return { ...ri, originalDefectQuantity: originalItem.quantity };
      }),
      notes
    });

    await updateInventoryForDefect(items, true); // restore inventory

    res.status(201).json({ success: true, data: newRestore });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET restore defectives
router.get("/get-restore-defectives", async (req, res) => {
  try {
    const restores = await RestoreDefective.find();
    res.status(200).json(restores);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// VALIDATE restore route
router.post("/validate-restore", async (req, res) => {
  try {
    const { defectiveId, items } = req.body;
    const errors = await validateRestoreQuantities(defectiveId, items);
    res.status(200).json({ valid: errors.length === 0, errors });
  } catch (error) {
    res.status(500).json({ valid: false, errors: [{ error: error.message }] });
  }
});

module.exports = router;
