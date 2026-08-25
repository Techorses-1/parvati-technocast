const express = require("express");
const router = express.Router();
const WorkOrder = require("../models/workorderModel");
const Inventory = require("../models/inventory");
const BOM = require("../models/bomModel");
const GlobalCounter = require("../models/globalCounter");
const Sales = require("../models/salesModel");
const ProducedProduct = require("../models/producedProductModel");
const CancelledWorkOrder = require("../models/cancelledWorkOrderModel");
const Production = require("../models/productionModel");


// ✅ HELPER FUNCTION: Generate Produced Product ID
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

// ✅ HELPER FUNCTION: Generate Cancellation ID
async function generateCancellationId() {
  const counterId = "cancelledWorkOrder";
  let counter = await GlobalCounter.findOne({ id: counterId });

  if (!counter) {
    counter = await GlobalCounter.create({ id: counterId, count: 1 });
  } else {
    counter.count += 1;
    await counter.save();
  }

  return `CAN${String(counter.count).padStart(4, "0")}`;
}

// ✅ HELPER FUNCTION: Restore inventory for specific quantity
async function restoreInventoryForQuantity(bomId, quantityToRestore) {
  const productBOM = await BOM.findOne({ bomId });
  if (!productBOM) return [];

  const restoredItems = [];

  for (const bomItem of productBOM.items) {
    const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
    if (!inventoryItem) continue;

    const totalRestore = bomItem.requiredQty * quantityToRestore;
    inventoryItem.currentStock += totalRestore;
    inventoryItem.inUse = Math.max(0, (inventoryItem.inUse || 0) - totalRestore);
    inventoryItem.lastUpdated = new Date();
    await inventoryItem.save();

    restoredItems.push({
      itemName: bomItem.itemName,
      quantityRestored: totalRestore
    });
  }

  return restoredItems;
}

// ============================================
// ✅ NEW ROUTE: Check Produced Stock
// ============================================

router.get("/check-produced-stock/:bomId", async (req, res) => {
  try {
    const { bomId } = req.params;

    const producedProduct = await ProducedProduct.findOne({ bomId });

    if (!producedProduct) {
      return res.status(200).json({
        success: true,
        data: {
          hasStock: false,
          availableQuantity: 0,
          producedProductId: null,
          productName: null
        }
      });
    }

    res.status(200).json({
      success: true,
      data: {
        hasStock: producedProduct.availableQuantity > 0,
        availableQuantity: producedProduct.availableQuantity,
        producedProductId: producedProduct.producedProductId,
        productName: producedProduct.productName,
        unit: producedProduct.unit
      }
    });
  } catch (error) {
    console.error("Error checking produced stock:", error);
    res.status(500).json({
      success: false,
      message: "Failed to check produced stock",
      error: error.message
    });
  }
});

// ============================================
// ✅ UPDATED: Create Work Order
// ============================================

router.post("/create-workorder", async (req, res) => {
  try {
    console.log("📩 Received Work Order Data:", req.body);
    const { items, taxSlab, consignee } = req.body;

    // Step 1: Generate Work Order number
    const counterId = "workorder";
    let counter = await GlobalCounter.findOne({ id: counterId });

    if (!counter) {
      counter = await GlobalCounter.create({ id: counterId, count: 1 });
    } else {
      counter.count += 1;
      await counter.save();
    }

    const newWorkOrderNumber = `WO2025${String(counter.count).padStart(4, "0")}`;
    req.body.workOrderNumber = newWorkOrderNumber;

    // Step 2: Process each item - Check produced stock and validate inventory
    for (const item of items) {
      if (!item.bomId) {
        return res.status(400).json({
          success: false,
          message: `BOM ID is missing for item: ${item.name || 'Unknown item'}`,
        });
      }

      const totalQuantity = item.quantity;
      const fromProducedStock = item.fromProducedStock || 0;
      const toManufacture = totalQuantity - fromProducedStock;

      // ✅ NEW: If using produced stock, deduct from ProducedProduct
      if (fromProducedStock > 0) {
        if (!item.producedProductId) {
          return res.status(400).json({
            success: false,
            message: `Produced Product ID missing for item: ${item.name}`,
          });
        }

        const producedProduct = await ProducedProduct.findOne({
          producedProductId: item.producedProductId
        });

        if (!producedProduct) {
          return res.status(400).json({
            success: false,
            message: `Produced product not found for: ${item.name}`,
          });
        }

        if (producedProduct.availableQuantity < fromProducedStock) {
          return res.status(400).json({
            success: false,
            message: `Insufficient produced stock for "${item.name}". Requested: ${fromProducedStock}, Available: ${producedProduct.availableQuantity}`,
          });
        }

        // Deduct from availableQuantity
        producedProduct.availableQuantity -= fromProducedStock;

        // Add to reservedForWorkOrders
        producedProduct.reservedForWorkOrders.push({
          workOrderNumber: newWorkOrderNumber,
          quantity: fromProducedStock,
          reservedDate: new Date(),
          status: "Reserved"
        });

        await producedProduct.save();
      }

      // ✅ Validate and consume raw materials ONLY for toManufacture quantity
      if (toManufacture > 0) {
        const productBOM = await BOM.findOne({ bomId: item.bomId });
        if (!productBOM) {
          return res.status(400).json({
            success: false,
            message: `BOM not found for ID: ${item.bomId}`,
          });
        }

        for (const bomItem of productBOM.items) {
          const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
          if (!inventoryItem) {
            return res.status(400).json({
              success: false,
              message: `Inventory item not found: ${bomItem.itemName}`,
            });
          }

          const totalNeeded = bomItem.requiredQty * toManufacture;
          if ((inventoryItem.currentStock || 0) < totalNeeded) {
            return res.status(400).json({
              success: false,
              message: `Insufficient stock for "${bomItem.itemName}". Required: ${totalNeeded}, Available: ${inventoryItem.currentStock}`,
            });
          }
        }
      }
    }

    // Step 3: Calculate totals with dynamic tax slab
    const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const isIntraState = req.body.receiver?.gstin?.startsWith("24");
    const taxRate = taxSlab || 18;

    const cgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const sgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const igst = !isIntraState ? +(subtotal * (taxRate / 100)).toFixed(2) : 0;
    const total = +(subtotal + cgst + sgst + igst).toFixed(2);

    req.body.subtotal = subtotal;
    req.body.cgst = cgst;
    req.body.sgst = sgst;
    req.body.igst = igst;
    req.body.total = total;
    req.body.taxSlab = taxRate;

    const newWorkOrder = new WorkOrder(req.body);
    await newWorkOrder.save();

    // Step 4: Consume raw materials for toManufacture quantity
    for (const item of items) {
      const fromProducedStock = item.fromProducedStock || 0;
      const toManufacture = item.quantity - fromProducedStock;

      if (toManufacture > 0) {
        const productBOM = await BOM.findOne({ bomId: item.bomId });

        for (const bomItem of productBOM.items) {
          const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
          const totalUsed = bomItem.requiredQty * toManufacture;
          inventoryItem.currentStock -= totalUsed;
          inventoryItem.inUse += totalUsed;
          inventoryItem.lastUpdated = new Date();
          await inventoryItem.save();
        }
      }
    }

    res.status(201).json({
      success: true,
      message: "Work order created successfully",
      data: newWorkOrder,
    });
  } catch (error) {
    console.error("Error creating work order:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create work order",
      error: error.message,
    });
  }
});

// ============================================
// EXISTING ROUTES (UNCHANGED)
// ============================================

router.get("/get-workorders", async (req, res) => {
  try {
    const workOrders = await WorkOrder.find({});
    res.status(200).json({ success: true, data: workOrders });
  } catch (error) {
    console.error("Error fetching work orders:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch work orders",
      error: error.message,
    });
  }
});

router.get("/get-workorder/:id", async (req, res) => {
  try {
    const workOrder = await WorkOrder.findOne({ workOrderNumber: req.params.id });
    if (!workOrder) {
      return res.status(404).json({ success: false, message: "Work order not found" });
    }
    res.status(200).json({ success: true, data: workOrder });
  } catch (error) {
    console.error("Error fetching work order:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch work order",
      error: error.message,
    });
  }
});

router.put("/update-workorder/:workOrderNumber", async (req, res) => {
  try {
    const { items, taxSlab, consignee, ...otherFields } = req.body;
    const { workOrderNumber } = req.params;

    // Find existing work order
    const existingWorkOrder = await WorkOrder.findOne({ workOrderNumber });
    if (!existingWorkOrder) {
      return res.status(404).json({ success: false, message: "Work order not found" });
    }

    // Get all sales linked to this work order
    const existingSales = await Sales.find({ workOrderNumber });

    // Calculate total sold quantity per BOM
    const soldQuantities = new Map();
    existingSales.forEach((sale) => {
      sale.items?.forEach((item) => {
        if (item.bomId) {
          soldQuantities.set(
            item.bomId,
            (soldQuantities.get(item.bomId) || 0) + (item.quantity || 0)
          );
        }
      });
    });

    // Validate new quantities against sold quantities
    for (const newItem of items) {
      if (!newItem.bomId) {
        return res.status(400).json({
          success: false,
          message: `BOM ID missing for item: ${newItem.name}`,
        });
      }

      const alreadySold = soldQuantities.get(newItem.bomId) || 0;
      if (newItem.quantity < alreadySold) {
        return res.status(400).json({
          success: false,
          message: `Cannot reduce quantity of "${newItem.name}" below already sold quantity`,
          details: {
            productName: newItem.name,
            requestedQuantity: newItem.quantity,
            soldQuantity: alreadySold,
            bomId: newItem.bomId,
          },
        });
      }
    }

    // Map existing items for easy lookup
    const existingItemsMap = new Map(existingWorkOrder.items.map((i) => [i.bomId, i]));

    // Track changes for response summary
    const stockChanges = [];
    const inventoryChanges = [];

    // ============================================
    // STEP 1: Handle REMOVED items (restore everything)
    // ============================================
    for (const [bomId, existingItem] of existingItemsMap) {
      if (!items.find(newItem => newItem.bomId === bomId)) {

        // Restore stock to ProducedProduct if any was used
        const fromStock = existingItem.fromProducedStock || 0;
        if (fromStock > 0 && existingItem.producedProductId) {
          const producedProduct = await ProducedProduct.findOne({
            producedProductId: existingItem.producedProductId
          });

          if (producedProduct) {
            producedProduct.availableQuantity += fromStock;

            // Update reservedForWorkOrders status
            const reservation = producedProduct.reservedForWorkOrders.find(
              r => r.workOrderNumber === workOrderNumber
            );
            if (reservation) {
              reservation.status = "Released";
            }

            await producedProduct.save();

            stockChanges.push({
              bomId,
              productName: existingItem.name,
              restored: fromStock,
              action: "RESTORED_TO_STOCK"
            });
          }
        }

        // Restore inventory items for manufactured quantity
        const manufacturedQty = existingItem.quantity - fromStock;
        if (manufacturedQty > 0) {
          const productBOM = await BOM.findOne({ bomId });
          if (productBOM) {
            for (const bomItem of productBOM.items) {
              const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
              if (inventoryItem) {
                const totalRestore = bomItem.requiredQty * manufacturedQty;
                inventoryItem.currentStock += totalRestore;
                inventoryItem.inUse = Math.max(0, (inventoryItem.inUse || 0) - totalRestore);
                inventoryItem.lastUpdated = new Date();
                await inventoryItem.save();
              }
            }
          }

          inventoryChanges.push({
            bomId,
            productName: existingItem.name,
            restored: manufacturedQty,
            action: "RESTORED_TO_INVENTORY"
          });
        }
      }
    }

    // ============================================
    // STEP 2: Handle UPDATED and NEW items
    // ============================================
    for (const newItem of items) {
      const existingItem = existingItemsMap.get(newItem.bomId);

      if (existingItem) {
        // ========== EXISTING ITEM - Calculate differences ==========
        const oldTotal = existingItem.quantity || 0;
        const oldStock = existingItem.fromProducedStock || 0;
        const oldManufactured = oldTotal - oldStock;

        const newTotal = newItem.quantity || 0;
        const newStock = newItem.fromProducedStock || 0;
        const newManufactured = newTotal - newStock;

        const stockDiff = newStock - oldStock;
        const manufacturedDiff = newManufactured - oldManufactured;

        // ✅ Handle STOCK changes
        if (stockDiff !== 0) {
          const producedProduct = await ProducedProduct.findOne({
            producedProductId: newItem.producedProductId || existingItem.producedProductId
          });

          if (!producedProduct) {
            return res.status(400).json({
              success: false,
              message: `Produced product not found for: ${newItem.name}`,
            });
          }

          if (stockDiff > 0) {
            // Need MORE from stock - check availability
            if (producedProduct.availableQuantity < stockDiff) {
              return res.status(400).json({
                success: false,
                message: `Insufficient produced stock for "${newItem.name}". Requested additional: ${stockDiff}, Available: ${producedProduct.availableQuantity}`,
              });
            }

            // Deduct from availableQuantity
            producedProduct.availableQuantity -= stockDiff;

            // Update or add reservation
            const reservation = producedProduct.reservedForWorkOrders.find(
              r => r.workOrderNumber === workOrderNumber
            );
            if (reservation) {
              reservation.quantity += stockDiff;
            } else {
              producedProduct.reservedForWorkOrders.push({
                workOrderNumber,
                quantity: stockDiff,
                reservedDate: new Date(),
                status: "Reserved"
              });
            }

            stockChanges.push({
              bomId: newItem.bomId,
              productName: newItem.name,
              deducted: stockDiff,
              action: "DEDUCTED_FROM_STOCK"
            });

          } else {
            // stockDiff < 0 - REDUCE from stock - restore back
            const restoreAmount = Math.abs(stockDiff);
            producedProduct.availableQuantity += restoreAmount;

            // Update reservation
            const reservation = producedProduct.reservedForWorkOrders.find(
              r => r.workOrderNumber === workOrderNumber
            );
            if (reservation) {
              reservation.quantity = Math.max(0, reservation.quantity - restoreAmount);
              if (reservation.quantity === 0) {
                reservation.status = "Released";
              }
            }

            stockChanges.push({
              bomId: newItem.bomId,
              productName: newItem.name,
              restored: restoreAmount,
              action: "RESTORED_TO_STOCK"
            });
          }

          await producedProduct.save();
        }

        // ✅ Handle MANUFACTURED quantity changes
        if (manufacturedDiff !== 0) {
          const productBOM = await BOM.findOne({ bomId: newItem.bomId });
          if (!productBOM) {
            return res.status(400).json({
              success: false,
              message: `BOM not found for ID: ${newItem.bomId}`,
            });
          }

          if (manufacturedDiff > 0) {
            // Need MORE from inventory - validate and consume
            for (const bomItem of productBOM.items) {
              const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
              if (!inventoryItem) {
                return res.status(400).json({
                  success: false,
                  message: `Inventory item not found: ${bomItem.itemName}`,
                });
              }

              const totalNeeded = bomItem.requiredQty * manufacturedDiff;
              if ((inventoryItem.currentStock || 0) < totalNeeded) {
                return res.status(400).json({
                  success: false,
                  message: `Insufficient stock for "${bomItem.itemName}". Required additional: ${totalNeeded}, Available: ${inventoryItem.currentStock}`,
                });
              }
            }

            // Consume inventory
            for (const bomItem of productBOM.items) {
              const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
              const totalUsed = bomItem.requiredQty * manufacturedDiff;
              inventoryItem.currentStock -= totalUsed;
              inventoryItem.inUse = (inventoryItem.inUse || 0) + totalUsed;
              inventoryItem.lastUpdated = new Date();
              await inventoryItem.save();
            }

            inventoryChanges.push({
              bomId: newItem.bomId,
              productName: newItem.name,
              consumed: manufacturedDiff,
              action: "CONSUMED_FROM_INVENTORY"
            });

          } else {
            // manufacturedDiff < 0 - REDUCE manufactured - restore inventory
            const restoreAmount = Math.abs(manufacturedDiff);

            for (const bomItem of productBOM.items) {
              const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
              if (!inventoryItem) continue;

              const totalRestore = bomItem.requiredQty * restoreAmount;
              inventoryItem.currentStock += totalRestore;
              inventoryItem.inUse = Math.max(0, (inventoryItem.inUse || 0) - totalRestore);
              inventoryItem.lastUpdated = new Date();
              await inventoryItem.save();
            }

            inventoryChanges.push({
              bomId: newItem.bomId,
              productName: newItem.name,
              restored: restoreAmount,
              action: "RESTORED_TO_INVENTORY"
            });
          }
        }

      } else {
        // ========== NEW ITEM - Add to work order ==========
        const fromStock = newItem.fromProducedStock || 0;
        const toManufacture = newItem.quantity - fromStock;

        // ✅ Handle stock for new item
        if (fromStock > 0) {
          if (!newItem.producedProductId) {
            return res.status(400).json({
              success: false,
              message: `Produced Product ID missing for new item: ${newItem.name}`,
            });
          }

          const producedProduct = await ProducedProduct.findOne({
            producedProductId: newItem.producedProductId
          });

          if (!producedProduct) {
            return res.status(400).json({
              success: false,
              message: `Produced product not found for: ${newItem.name}`,
            });
          }

          if (producedProduct.availableQuantity < fromStock) {
            return res.status(400).json({
              success: false,
              message: `Insufficient produced stock for "${newItem.name}". Requested: ${fromStock}, Available: ${producedProduct.availableQuantity}`,
            });
          }

          producedProduct.availableQuantity -= fromStock;
          producedProduct.reservedForWorkOrders.push({
            workOrderNumber,
            quantity: fromStock,
            reservedDate: new Date(),
            status: "Reserved"
          });
          await producedProduct.save();

          stockChanges.push({
            bomId: newItem.bomId,
            productName: newItem.name,
            deducted: fromStock,
            action: "DEDUCTED_FROM_STOCK (NEW ITEM)"
          });
        }

        // ✅ Handle manufactured for new item
        if (toManufacture > 0) {
          const productBOM = await BOM.findOne({ bomId: newItem.bomId });
          if (!productBOM) {
            return res.status(400).json({
              success: false,
              message: `BOM not found for ID: ${newItem.bomId}`,
            });
          }

          for (const bomItem of productBOM.items) {
            const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
            if (!inventoryItem) {
              return res.status(400).json({
                success: false,
                message: `Inventory item not found: ${bomItem.itemName}`,
              });
            }

            const totalNeeded = bomItem.requiredQty * toManufacture;
            if ((inventoryItem.currentStock || 0) < totalNeeded) {
              return res.status(400).json({
                success: false,
                message: `Insufficient stock for "${bomItem.itemName}". Required: ${totalNeeded}, Available: ${inventoryItem.currentStock}`,
              });
            }
          }

          for (const bomItem of productBOM.items) {
            const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
            const totalUsed = bomItem.requiredQty * toManufacture;
            inventoryItem.currentStock -= totalUsed;
            inventoryItem.inUse = (inventoryItem.inUse || 0) + totalUsed;
            inventoryItem.lastUpdated = new Date();
            await inventoryItem.save();
          }

          inventoryChanges.push({
            bomId: newItem.bomId,
            productName: newItem.name,
            consumed: toManufacture,
            action: "CONSUMED_FROM_INVENTORY (NEW ITEM)"
          });
        }
      }
    }

    // ============================================
    // STEP 3: Recalculate totals
    // ============================================
    const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const isIntraState = existingWorkOrder.receiver?.gstin?.startsWith("24");
    const taxRate = taxSlab !== undefined ? taxSlab : (existingWorkOrder.taxSlab || 18);

    const cgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const sgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const igst = !isIntraState ? +(subtotal * (taxRate / 100)).toFixed(2) : 0;
    const total = +(subtotal + cgst + sgst + igst).toFixed(2);

    // ============================================
    // STEP 4: Update work order
    // ============================================
    existingWorkOrder.items = items;
    if (consignee) existingWorkOrder.consignee = consignee;
    if (taxSlab !== undefined) existingWorkOrder.taxSlab = taxRate;
    existingWorkOrder.subtotal = subtotal;
    existingWorkOrder.cgst = cgst;
    existingWorkOrder.sgst = sgst;
    existingWorkOrder.igst = igst;
    existingWorkOrder.total = total;

    Object.assign(existingWorkOrder, otherFields);
    await existingWorkOrder.save();

    // ============================================
    // STEP 5: Update Production records if they exist
    // ============================================
    const productionRecords = await Production.find({ workOrderNumber });

    if (productionRecords.length > 0) {
      for (const production of productionRecords) {
        // Update each item in production
        for (const prodItem of production.items) {
          // Find matching item in updated work order
          const updatedWOItem = items.find(i => i.bomId === prodItem.bomId);

          if (updatedWOItem) {
            // ✅ UPDATE totalQuantity from Work Order
            prodItem.totalQuantity = updatedWOItem.quantity;

            // ✅ UPDATE fromProducedStock from Work Order
            prodItem.fromProducedStock = updatedWOItem.fromProducedStock || 0;

            // ✅ RECALCULATE toManufacture
            prodItem.toManufacture = updatedWOItem.quantity - (updatedWOItem.fromProducedStock || 0);

            // ✅ RECALCULATE remaining (totalProduced stays same from production history)
            prodItem.remaining = prodItem.toManufacture - prodItem.totalProduced;
            if (prodItem.remaining < 0) prodItem.remaining = 0;
          }
        }

        // ✅ UPDATE summary
        production.summary.totalItems = production.items.length;
        production.summary.totalToManufacture = production.items.reduce(
          (sum, i) => sum + i.toManufacture, 0
        );
        production.summary.totalRemaining = production.items.reduce(
          (sum, i) => sum + i.remaining, 0
        );
        production.summary.totalFromStock = production.items.reduce(
          (sum, i) => sum + i.fromProducedStock, 0
        );
        production.summary.totalProduced = production.items.reduce(
          (sum, i) => sum + i.totalProduced, 0
        );
        production.summary.isFullyProduced = production.summary.totalRemaining === 0;

        await production.save();
      }
    }

    res.status(200).json({
      success: true,
      data: existingWorkOrder,
      summary: {
        stockChanges,
        inventoryChanges
      }
    });

  } catch (error) {
    console.error("Error updating work order:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update work order",
      error: error.message,
    });
  }
});

router.get("/check-sales-for-workorder/:workOrderNumber", async (req, res) => {
  try {
    const { workOrderNumber } = req.params;
    const existingSales = await Sales.find({ workOrderNumber });
    res.status(200).json({
      success: true,
      hasSales: existingSales.length > 0,
    });
  } catch (error) {
    console.error("Error checking sales for work order:", error);
    res.status(500).json({
      success: false,
      message: "Error checking sales connection",
      error: error.message,
    });
  }
});

router.get("/check-sales-for-product-in-workorder/:workOrderNumber/:bomId", async (req, res) => {
  try {
    const { workOrderNumber, bomId } = req.params;
    const existingSales = await Sales.find({ workOrderNumber });
    const hasSales = existingSales.some(sale =>
      sale.items?.some(item => item.bomId === bomId)
    );

    res.status(200).json({
      success: true,
      hasSales,
    });
  } catch (error) {
    console.error("Error checking sales for product in work order:", error);
    res.status(500).json({
      success: false,
      message: "Error checking sales connection",
      error: error.message,
    });
  }
});

// ============================================
// ✅ NEW ROUTE: Get products for cancel modal
// ============================================

router.get("/get-products-for-cancel/:workOrderNumber", async (req, res) => {
  try {
    const { workOrderNumber } = req.params;

    const workOrder = await WorkOrder.findOne({ workOrderNumber });
    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: "Work order not found"
      });
    }

    const existingSales = await Sales.find({ workOrderNumber });

    const soldQuantities = new Map();
    existingSales.forEach((sale) => {
      sale.items?.forEach((item) => {
        if (item.bomId) {
          soldQuantities.set(
            item.bomId,
            (soldQuantities.get(item.bomId) || 0) + (item.quantity || 0)
          );
        }
      });
    });

    const productsList = workOrder.items.map(item => {
      const soldQty = soldQuantities.get(item.bomId) || 0;
      const remainingQty = item.quantity - soldQty;

      return {
        bomId: item.bomId,
        productName: item.name,
        description: item.description,
        hsn: item.hsn,
        unit: item.units,
        originalQuantity: item.quantity,
        soldQuantity: soldQty,
        remainingQuantity: remainingQty,
        unitPrice: item.unitPrice,
        canBePartiallyCancelled: remainingQty > 0
      };
    });

    const hasSales = existingSales.length > 0;
    const totalProducts = workOrder.items.length;
    const fullySoldProducts = productsList.filter(p => p.remainingQuantity === 0).length;
    const partiallySoldProducts = productsList.filter(p => p.soldQuantity > 0 && p.remainingQuantity > 0).length;
    const unsoldProducts = productsList.filter(p => p.soldQuantity === 0).length;

    res.status(200).json({
      success: true,
      data: {
        workOrderNumber,
        workOrderDate: workOrder.workOrderDate,
        hasSales,
        summary: {
          totalProducts,
          fullySoldProducts,
          partiallySoldProducts,
          unsoldProducts
        },
        products: productsList
      }
    });

  } catch (error) {
    console.error("Error getting products for cancel:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get products for cancellation",
      error: error.message,
    });
  }
});

// ============================================
// ✅ Cancel Work Order (UNCHANGED - Existing Logic Works)
// ============================================

router.post("/cancel-workorder/:workOrderNumber", async (req, res) => {
  try {
    const { workOrderNumber } = req.params;
    const { createdProducts, cancelledBy, reason } = req.body;

    const workOrder = await WorkOrder.findOne({ workOrderNumber });
    if (!workOrder) {
      return res.status(404).json({
        success: false,
        message: "Work order not found"
      });
    }

    const existingSales = await Sales.find({ workOrderNumber });
    const hasSales = existingSales.length > 0;

    const soldQuantities = new Map();
    const soldProductsSummary = [];

    existingSales.forEach((sale) => {
      sale.items?.forEach((item) => {
        if (item.bomId) {
          const currentSold = soldQuantities.get(item.bomId) || 0;
          soldQuantities.set(item.bomId, currentSold + (item.quantity || 0));
        }
      });
    });

    for (const [bomId, qty] of soldQuantities) {
      const product = workOrder.items.find(i => i.bomId === bomId);
      soldProductsSummary.push({
        bomId,
        productName: product?.name || "Unknown",
        soldQuantity: qty
      });
    }

    const createdProductsMap = new Map();
    if (createdProducts && Array.isArray(createdProducts)) {
      createdProducts.forEach(p => {
        createdProductsMap.set(p.bomId, p.quantity || 0);
      });
    }

    const productsCreated = [];
    const productsRestored = [];

    const cancellationId = await generateCancellationId();

    if (!hasSales) {
      // FULL CANCELLATION (No sales exist)
      for (const item of workOrder.items) {
        const createdQty = createdProductsMap.get(item.bomId) || 0;
        const notCreatedQty = item.quantity - createdQty;

        if (createdQty > 0) {
          let producedProduct = await ProducedProduct.findOne({ bomId: item.bomId });

          if (producedProduct) {
            // ✅ RENAMED: sourceWorkOrders → sourceEntries
            producedProduct.sourceEntries.push({
              workOrderNumber,
              quantity: createdQty,
              producedDate: new Date(),
              source: "Full Cancellation",
              cancellationId
            });
            producedProduct.totalQuantity += createdQty;
            producedProduct.availableQuantity += createdQty;
            await producedProduct.save();

            productsCreated.push({
              bomId: item.bomId,
              productName: item.name,
              quantity: createdQty,
              producedProductId: producedProduct.producedProductId,
              isNewProduct: false
            });

          } else {
            const producedProductId = await generateProducedProductId();
            const newProducedProduct = new ProducedProduct({
              producedProductId,
              bomId: item.bomId,
              productName: item.name,
              description: item.description,
              hsnCode: item.hsn,
              unit: item.units,
              totalQuantity: createdQty,
              availableQuantity: createdQty,
              // ✅ RENAMED: sourceWorkOrders → sourceEntries
              sourceEntries: [{
                workOrderNumber,
                quantity: createdQty,
                producedDate: new Date(),
                source: "Full Cancellation",
                cancellationId
              }]
            });
            await newProducedProduct.save();

            productsCreated.push({
              bomId: item.bomId,
              productName: item.name,
              quantity: createdQty,
              producedProductId,
              isNewProduct: true
            });
          }
        }

        if (notCreatedQty > 0) {
          const restoredItems = await restoreInventoryForQuantity(item.bomId, notCreatedQty);

          productsRestored.push({
            bomId: item.bomId,
            productName: item.name,
            quantity: notCreatedQty,
            restoredItems
          });
        }
      }

      const cancelledWO = new CancelledWorkOrder({
        cancellationId,
        workOrderNumber,
        originalWorkOrder: workOrder.toObject(),
        cancellationType: "Full",
        cancelledBy: cancelledBy || "System",
        salesExisted: false,
        soldProductsSummary: [],
        productsCreated,
        productsRestored,
        reason: reason || "Work Order Cancelled"
      });
      await cancelledWO.save();

      await WorkOrder.deleteOne({ workOrderNumber });

      return res.status(200).json({
        success: true,
        message: "Work Order fully cancelled successfully",
        data: {
          cancellationId,
          productsCreated: productsCreated.length,
          productsRestored: productsRestored.length
        }
      });
    }

    // ============================================
    // PARTIAL CANCELLATION (Sales exist)
    // ============================================
    const updatedItems = [];

    for (const item of workOrder.items) {
      const soldQty = soldQuantities.get(item.bomId) || 0;
      const remainingQty = item.quantity - soldQty;
      const createdQty = createdProductsMap.get(item.bomId) || 0;
      const notCreatedQty = remainingQty - createdQty;

      if (createdQty > 0) {
        let producedProduct = await ProducedProduct.findOne({ bomId: item.bomId });

        if (producedProduct) {
          // ✅ RENAMED: sourceWorkOrders → sourceEntries
          producedProduct.sourceEntries.push({
            workOrderNumber,
            quantity: createdQty,
            producedDate: new Date(),
            source: "Partial Cancellation",
            cancellationId
          });
          producedProduct.totalQuantity += createdQty;
          producedProduct.availableQuantity += createdQty;
          await producedProduct.save();

          productsCreated.push({
            bomId: item.bomId,
            productName: item.name,
            quantity: createdQty,
            producedProductId: producedProduct.producedProductId,
            isNewProduct: false
          });

        } else {
          const producedProductId = await generateProducedProductId();
          const newProducedProduct = new ProducedProduct({
            producedProductId,
            bomId: item.bomId,
            productName: item.name,
            description: item.description,
            hsnCode: item.hsn,
            unit: item.units,
            totalQuantity: createdQty,
            availableQuantity: createdQty,
            // ✅ RENAMED: sourceWorkOrders → sourceEntries
            sourceEntries: [{
              workOrderNumber,
              quantity: createdQty,
              producedDate: new Date(),
              source: "Partial Cancellation",
              cancellationId
            }]
          });
          await newProducedProduct.save();

          productsCreated.push({
            bomId: item.bomId,
            productName: item.name,
            quantity: createdQty,
            producedProductId,
            isNewProduct: true
          });
        }
      }

      if (notCreatedQty > 0) {
        const restoredItems = await restoreInventoryForQuantity(item.bomId, notCreatedQty);

        productsRestored.push({
          bomId: item.bomId,
          productName: item.name,
          quantity: notCreatedQty,
          restoredItems
        });
      }

      // ============================================
      // ✅ FIX: Update remaining items with correct fromProducedStock
      // ============================================
      if (soldQty > 0) {
        const originalFromStock = item.fromProducedStock || 0;
        const soldFromStock = Math.min(soldQty, originalFromStock);
        const remainingStock = originalFromStock - soldFromStock;

        updatedItems.push({
          ...item.toObject(),
          quantity: soldQty,
          fromProducedStock: soldFromStock
        });
      }
    }

    const subtotal = updatedItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const isIntraState = workOrder.receiver?.gstin?.startsWith("24");
    const taxRate = workOrder.taxSlab || 18;

    const cgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const sgst = isIntraState ? +(subtotal * (taxRate / 2 / 100)).toFixed(2) : 0;
    const igst = !isIntraState ? +(subtotal * (taxRate / 100)).toFixed(2) : 0;
    const total = +(subtotal + cgst + sgst + igst).toFixed(2);

    workOrder.items = updatedItems;
    workOrder.subtotal = subtotal;
    workOrder.cgst = cgst;
    workOrder.sgst = sgst;
    workOrder.igst = igst;
    workOrder.total = total;
    await workOrder.save();

    const cancelledWO = new CancelledWorkOrder({
      cancellationId,
      workOrderNumber,
      originalWorkOrder: workOrder.toObject(),
      cancellationType: "Partial",
      cancelledBy: cancelledBy || "System",
      salesExisted: true,
      soldProductsSummary,
      productsCreated,
      productsRestored,
      updatedWorkOrderRemaining: {
        items: updatedItems,
        subtotal,
        total
      },
      reason: reason || "Partial Work Order Cancellation"
    });
    await cancelledWO.save();

    res.status(200).json({
      success: true,
      message: "Work Order partially cancelled successfully",
      data: {
        cancellationId,
        productsCreated: productsCreated.length,
        productsRestored: productsRestored.length,
        workOrderUpdated: true,
        remainingItems: updatedItems.length
      }
    });

  } catch (error) {
    console.error("Error cancelling work order:", error);
    res.status(500).json({
      success: false,
      message: "Failed to cancel work order",
      error: error.message,
    });
  }
});

// ============================================
// ✅ Get Produced Products Routes (READ ONLY)
// ============================================

router.get("/get-produced-products", async (req, res) => {
  try {
    const producedProducts = await ProducedProduct.find({})
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: producedProducts.length,
      data: producedProducts
    });
  } catch (error) {
    console.error("Error fetching produced products:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch produced products",
      error: error.message
    });
  }
});

router.get("/get-produced-product/:producedProductId", async (req, res) => {
  try {
    const { producedProductId } = req.params;

    const producedProduct = await ProducedProduct.findOne({ producedProductId });

    if (!producedProduct) {
      return res.status(404).json({
        success: false,
        message: "Produced product not found"
      });
    }

    res.status(200).json({
      success: true,
      data: producedProduct
    });
  } catch (error) {
    console.error("Error fetching produced product:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch produced product",
      error: error.message
    });
  }
});

router.get("/get-produced-products-summary", async (req, res) => {
  try {
    const producedProducts = await ProducedProduct.find({});

    const summary = {
      totalProducts: producedProducts.length,
      totalQuantity: producedProducts.reduce((sum, p) => sum + p.totalQuantity, 0),
      availableQuantity: producedProducts.reduce((sum, p) => sum + p.availableQuantity, 0),
      inStockProducts: producedProducts.filter(p => p.status === "In Stock").length,
      lowStockProducts: producedProducts.filter(p => p.status === "Low Stock").length,
      outOfStockProducts: producedProducts.filter(p => p.status === "Out of Stock").length,
      products: producedProducts.map(p => ({
        producedProductId: p.producedProductId,
        productName: p.productName,
        bomId: p.bomId,
        availableQuantity: p.availableQuantity,
        totalQuantity: p.totalQuantity,
        unit: p.unit,
        status: p.status,
        sourceCount: p.sourceEntries.length // ✅ FIXED — was sourceWorkOrders
      }))
    };

    res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    console.error("Error fetching produced products summary:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch produced products summary",
      error: error.message
    });
  }
});

router.get("/get-produced-product-history/:bomId", async (req, res) => {
  try {
    const { bomId } = req.params;

    const producedProduct = await ProducedProduct.findOne({ bomId });

    if (!producedProduct) {
      return res.status(404).json({
        success: false,
        message: "Produced product not found"
      });
    }

    res.status(200).json({
      success: true,
      data: {
        productName: producedProduct.productName,
        bomId: producedProduct.bomId,
        totalQuantity: producedProduct.totalQuantity,
        history: producedProduct.sourceEntries // ✅ FIXED — was sourceWorkOrders
      }
    });
  } catch (error) {
    console.error("Error fetching product history:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch product history",
      error: error.message
    });
  }
});

// ============================================
// ✅ UPDATED: Delete Work Order Route
// ============================================

router.delete("/delete-workorder/:workOrderNumber", async (req, res) => {
  try {
    const { workOrderNumber } = req.params;

    const existingSales = await Sales.find({ workOrderNumber });
    if (existingSales.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Cannot delete work order because it has associated sales. Use Cancel instead.",
      });
    }

    const workOrder = await WorkOrder.findOne({ workOrderNumber });
    if (!workOrder) {
      return res.status(404).json({ success: false, message: "Work order not found" });
    }

    const cancellationId = await generateCancellationId();

    const productsRestored = [];

    for (const item of workOrder.items) {
      if (!item.bomId) continue;

      const productBOM = await BOM.findOne({ bomId: item.bomId });
      if (!productBOM) continue;

      const restoredItems = [];
      for (const bomItem of productBOM.items) {
        const inventoryItem = await Inventory.findOne({ itemName: bomItem.itemName });
        if (!inventoryItem) continue;

        const totalToRestore = bomItem.requiredQty * item.quantity;
        inventoryItem.currentStock += totalToRestore;
        inventoryItem.inUse = Math.max(0, inventoryItem.inUse - totalToRestore);
        inventoryItem.lastUpdated = new Date();
        await inventoryItem.save();

        restoredItems.push({
          itemName: bomItem.itemName,
          quantityRestored: totalToRestore
        });
      }

      productsRestored.push({
        bomId: item.bomId,
        productName: item.name,
        quantity: item.quantity,
        restoredItems
      });
    }

    const cancelledWO = new CancelledWorkOrder({
      cancellationId,
      workOrderNumber,
      originalWorkOrder: workOrder.toObject(),
      cancellationType: "Full",
      cancelledBy: "System",
      salesExisted: false,
      soldProductsSummary: [],
      productsCreated: [],
      productsRestored,
      reason: "Work Order Deleted"
    });
    await cancelledWO.save();

    await WorkOrder.deleteOne({ workOrderNumber });

    res.status(200).json({
      success: true,
      message: "Work order deleted and inventory restored successfully",
      data: {
        cancellationId
      }
    });
  } catch (error) {
    console.error("Error deleting work order:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete work order",
      error: error.message,
    });
  }
});

module.exports = router;