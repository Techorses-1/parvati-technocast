const express = require("express");
const router = express.Router();
const Item = require("../models/item");
const Units = require("../models/Unit");
const Inventory = require("../models/inventory");
const multer = require("multer");
const XLSX = require("xlsx");


// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 1 * 1024 * 1024, // 1 MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept only Excel files
    const allowedMimes = [
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only Excel files are allowed."));
    }
  },
});

// Valid tax slabs
const VALID_TAX_SLABS = [0.1, 1, 5, 12, 18, 28];

// Bulk Upload Items
router.post("/bulk-upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    // Parse Excel file
    const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet);

    if (jsonData.length === 0) {
      return res.status(400).json({ message: "Excel file is empty" });
    }

    // Fetch all existing units (lowercase)
    const existingUnits = await Units.find({});
    const unitNamesSet = new Set(existingUnits.map((u) => u.unitName.toLowerCase()));

    // Fetch all existing item names for duplicate check
    const existingItems = await Item.find({});
    const existingItemNamesSet = new Set(existingItems.map((i) => i.itemName));

    const results = {
      totalProcessed: jsonData.length,
      successCount: 0,
      failedCount: 0,
      errors: [],
    };

    // Track item names within this batch for duplicate check (exact match)
    const batchItemNames = new Map(); // itemName -> rowIndex

    // Process each row
    for (let i = 0; i < jsonData.length; i++) {
      const row = jsonData[i];
      const rowNumber = i + 2; // Excel row number (1-indexed + header)
      const rowErrors = [];

      // Extract and trim values
      const itemName = row["Item Name"]?.toString().trim() || "";
      const minimumQtyRaw = row["Minimum Qty"];
      const hsnCode = row["HSN Code"]?.toString().trim() || "";
      const unitRaw = row["Unit"]?.toString().trim() || "";
      const taxSlabRaw = row["Tax Slab"];
      const description = row["Description"]?.toString().trim() || "";

      // Convert unit to lowercase
      const unit = unitRaw.toLowerCase();

      // Validate Item Name
      if (!itemName) {
        rowErrors.push("Item Name is required");
      } else {
        // Check duplicate in existing database (exact match)
        if (existingItemNamesSet.has(itemName)) {
          rowErrors.push(`Item "${itemName}" already exists in database`);
        }
        // Check duplicate within batch (exact match)
        if (batchItemNames.has(itemName)) {
          const duplicateRow = batchItemNames.get(itemName);
          rowErrors.push(`Duplicate item name in row ${duplicateRow}`);
        } else {
          batchItemNames.set(itemName, rowNumber);
        }
      }

      // Validate Minimum Qty
      const minimumQty = Number(minimumQtyRaw);
      if (!minimumQtyRaw || isNaN(minimumQty) || minimumQty <= 0) {
        rowErrors.push("Minimum Qty must be a number greater than 0");
      }

      // Validate HSN Code
      if (!hsnCode) {
        rowErrors.push("HSN Code is required");
      }

      // Validate Unit
      if (!unitRaw) {
        rowErrors.push("Unit is required");
      } else if (!unitNamesSet.has(unit)) {
        rowErrors.push(`Unit "${unitRaw}" not found in system`);
      }

      // Validate Tax Slab
      const taxSlab = Number(taxSlabRaw);
      if (!taxSlabRaw || isNaN(taxSlab)) {
        rowErrors.push("Tax Slab is required");
      } else if (!VALID_TAX_SLABS.includes(taxSlab)) {
        rowErrors.push(`Tax Slab must be one of: ${VALID_TAX_SLABS.join(", ")}`);
      }

      // Validate Description
      if (!description) {
        rowErrors.push("Description is required");
      }

      // If there are errors, add to results and skip saving
      if (rowErrors.length > 0) {
        results.failedCount++;
        results.errors.push({
          row: rowNumber,
          itemName: itemName || "N/A",
          errors: rowErrors,
          errorMessage: rowErrors.join("; "),
        });
        continue;
      }

      // All validations passed - Save the item
      try {
        const newItem = new Item({
          itemName,
          minimumQty,
          hsnCode,
          unit: unitRaw, // Store original case or lowercase? Let's store original but can search lowercase
          taxSlab,
          description,
        });

        const savedItem = await newItem.save();

        // Create Inventory entry
        const inventoryItem = new Inventory({
          itemId: savedItem.itemId,
          itemName: savedItem.itemName,
          hsnCode: savedItem.hsnCode,
          unit: savedItem.unit,
          description: savedItem.description,
          minimumQty: savedItem.minimumQty,
        });

        await inventoryItem.save();

        // Add to existing sets to prevent duplicates within the same batch processing
        existingItemNamesSet.add(itemName);

        results.successCount++;
      } catch (saveError) {
        results.failedCount++;
        results.errors.push({
          row: rowNumber,
          itemName: itemName,
          errors: [saveError.message],
          errorMessage: saveError.message,
        });
      }
    }

    // Return response
    res.status(200).json({
      message: `Bulk upload completed. ${results.successCount} items saved, ${results.failedCount} failed.`,
      ...results,
    });
  } catch (error) {
    console.error("Error in bulk upload:", error);
    res.status(500).json({
      message: "Error processing bulk upload",
      error: error.message,
    });
  }
});



// Create Item
router.post("/create-item", async (req, res) => {
  try {
    const { itemName } = req.body;

    // Check for existing item name
    const existingItem = await Item.findOne({ itemName });

    if (existingItem) {
      return res.status(400).json({
        message: "Item with this name already exists",
        field: "itemName",
      });
    }

    // Create Item
    const item = new Item(req.body);
    const savedItem = await item.save();

    // Create Inventory entry
    const inventoryItem = new Inventory({
      itemId: savedItem.itemId,
      itemName: savedItem.itemName,
      hsnCode: savedItem.hsnCode,
      unit: savedItem.unit,
      description: savedItem.description,
      minimumQty: savedItem.minimumQty,
    });

    await inventoryItem.save();
    res.status(201).json(savedItem);
  } catch (error) {
    console.error("Error saving item:", error);
    res.status(500).json({ message: "Error saving item", error });
  }
});

// Get All Items
router.get("/get-items", async (req, res) => {
  try {
    const items = await Item.find();
    res.status(200).json(items);
  } catch (error) {
    console.error("Error fetching items:", error);
    res.status(500).json({ message: "Error fetching items", error });
  }
});

// Update Item (and Inventory)
router.put("/update-item/:id", async (req, res) => {
  try {
    const { itemId, _id, createdAt, updatedAt, ...updateData } = req.body;

    const cleanData = {
      ...updateData,
      minimumQty: Number(updateData.minimumQty),
      taxSlab: Number(updateData.taxSlab),
    };

    // Update Item
    const item = await Item.findOneAndUpdate(
      { itemId: req.params.id },
      cleanData,
      { new: true }
    );

    if (!item) {
      return res.status(404).json({ message: "Item not found" });
    }

    // Update Inventory
    await Inventory.findOneAndUpdate(
      { itemId: req.params.id },
      {
        itemName: item.itemName,
        hsnCode: item.hsnCode,
        unit: item.unit,
        description: item.description,
        minimumQty: item.minimumQty,
        lastUpdated: new Date(),
      }
    );

    res.status(200).json(item);
  } catch (error) {
    console.error("Error updating item:", error);
    res.status(500).json({
      message: "Failed to update item",
      error: error.message,
    });
  }
});

// Delete Item (and Inventory)
router.delete("/delete-item/:id", async (req, res) => {
  try {
    await Item.findOneAndDelete({ itemId: req.params.id });
    await Inventory.deleteMany({ itemId: req.params.id });

    res
      .status(200)
      .json({ message: "Item and related inventory deleted successfully" });
  } catch (error) {
    console.error("Error deleting item:", error);
    res.status(500).json({
      message: "Failed to delete item",
      error: error.message,
    });
  }
});

module.exports = router;
