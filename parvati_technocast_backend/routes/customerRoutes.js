const express = require("express");
const router = express.Router();
const Customer = require("../models/customer");
const Consignee = require("../models/consignee");

// ==================== CUSTOMER ROUTES ====================

// POST create-customer (WITH CONSIGNEE)
router.post("/create-customer", async (req, res) => {
  try {
    const { email, consignee } = req.body;

    // Check if customer exists
    const existingCustomer = await Customer.findOne({ email });

    if (existingCustomer) {
      return res.status(400).json({
        message: "Customer with this email already exist",
        field: "email",
      });
    }

    // Create customer
    const customer = new Customer(req.body);
    const savedCustomer = await customer.save();

    // Create consignee if provided
    if (consignee && Object.keys(consignee).length > 0) {
      const consigneeData = {
        customerId: savedCustomer.customerId,
        customerName: savedCustomer.customerName,
        companyName: consignee.companyName || "",
        name: consignee.name || "",
        gstin: consignee.gstin || "",
        contact: consignee.contact || "",
        email: consignee.email || "",
        addresses: consignee.addresses || []
      };

      const newConsignee = new Consignee(consigneeData);
      await newConsignee.save();
    }

    res.status(201).json(savedCustomer);
  } catch (error) {
    console.error("Error creating customer:", error);
    res.status(500).json({
      message: "Failed to create customer",
      error: error.message,
    });
  }
});

// GET get-customers
router.get("/get-customers", async (req, res) => {
  try {
    const customers = await Customer.find();
    res.status(200).json(customers);
  } catch (error) {
    console.error("Error fetching customers:", error);
    res.status(500).json({ message: "Failed to fetch customers", error });
  }
});

// PUT update-customer/:id (WITH CONSIGNEE UPDATE)
router.put("/update-customer/:id", async (req, res) => {
  try {
    const { customerId, _id, createdAt, updatedAt, consignee, ...updateData } = req.body;

    // Update customer
    const customer = await Customer.findOneAndUpdate(
      { customerId: req.params.id },
      updateData,
      { new: true }
    );

    if (!customer) {
      return res.status(404).json({ message: "Customer not found" });
    }

    // Update consignee if provided
    if (consignee) {
      const existingConsignee = await Consignee.findOne({ customerId: req.params.id });

      const consigneeData = {
        customerId: customer.customerId,
        customerName: customer.customerName,
        companyName: consignee.companyName || "",
        name: consignee.name || "",
        gstin: consignee.gstin || "",
        contact: consignee.contact || "",
        email: consignee.email || "",
        addresses: consignee.addresses || []
      };

      if (existingConsignee) {
        // Update existing consignee
        await Consignee.findOneAndUpdate(
          { customerId: req.params.id },
          consigneeData,
          { new: true }
        );
      } else {
        // Create new consignee
        const newConsignee = new Consignee(consigneeData);
        await newConsignee.save();
      }
    }

    res.status(200).json(customer);
  } catch (error) {
    console.error("Error updating customer:", error);
    res.status(500).json({
      message: "Failed to update customer",
      error: error.message,
    });
  }
});

// DELETE delete-customer/:id (WITH CONSIGNEE DELETE)
router.delete("/delete-customer/:id", async (req, res) => {
  try {
    // Delete customer
    const deleted = await Customer.findOneAndDelete({
      customerId: req.params.id,
    });

    if (!deleted) {
      return res.status(404).json({ message: "Customer not found" });
    }

    // Delete associated consignee
    await Consignee.findOneAndDelete({ customerId: req.params.id });

    res.status(200).json({ message: "Customer and associated consignee deleted successfully" });
  } catch (error) {
    console.error("Error deleting customer:", error);
    res.status(500).json({ message: "Failed to delete customer", error });
  }
});

// ==================== CONSIGNEE ROUTES (Independent) ====================

// GET consignee by customerId
router.get("/get-consignee/:customerId", async (req, res) => {
  try {
    const consignee = await Consignee.findOne({ customerId: req.params.customerId });

    if (!consignee) {
      return res.status(404).json({ message: "Consignee not found for this customer" });
    }

    res.status(200).json(consignee);
  } catch (error) {
    console.error("Error fetching consignee:", error);
    res.status(500).json({ message: "Failed to fetch consignee", error });
  }
});

// PUT update consignee details (companyName, name, gstin, contact, email)
router.put("/update-consignee-details/:customerId", async (req, res) => {
  try {
    const { companyName, name, gstin, contact, email } = req.body;

    const consignee = await Consignee.findOne({ customerId: req.params.customerId });

    if (!consignee) {
      return res.status(404).json({ message: "Consignee not found" });
    }

    consignee.companyName = companyName || consignee.companyName;
    consignee.name = name || consignee.name;
    consignee.gstin = gstin || consignee.gstin;
    consignee.contact = contact || consignee.contact;
    consignee.email = email || consignee.email;

    await consignee.save();

    res.status(200).json(consignee);
  } catch (error) {
    console.error("Error updating consignee details:", error);
    res.status(500).json({ message: "Failed to update consignee details", error });
  }
});

// POST add new address to consignee
router.post("/add-consignee-address/:customerId", async (req, res) => {
  try {
    const { address, address2, city, pincode } = req.body;

    const consignee = await Consignee.findOne({ customerId: req.params.customerId });

    if (!consignee) {
      return res.status(404).json({ message: "Consignee not found" });
    }

    consignee.addresses.push({ address, address2, city, pincode });
    await consignee.save();

    res.status(200).json(consignee);
  } catch (error) {
    console.error("Error adding consignee address:", error);
    res.status(500).json({ message: "Failed to add address", error });
  }
});

// PUT update consignee address by addressId
router.put("/update-consignee-address/:customerId/:addressId", async (req, res) => {
  try {
    const { address, address2, city, pincode } = req.body;

    const consignee = await Consignee.findOne({ customerId: req.params.customerId });

    if (!consignee) {
      return res.status(404).json({ message: "Consignee not found" });
    }

    const addressIndex = consignee.addresses.findIndex(
      addr => addr.addressId === req.params.addressId
    );

    if (addressIndex === -1) {
      return res.status(404).json({ message: "Address not found" });
    }

    consignee.addresses[addressIndex] = {
      ...consignee.addresses[addressIndex].toObject(),
      address: address || consignee.addresses[addressIndex].address,
      address2: address2 !== undefined ? address2 : consignee.addresses[addressIndex].address2,
      city: city || consignee.addresses[addressIndex].city,
      pincode: pincode || consignee.addresses[addressIndex].pincode
    };

    await consignee.save();

    res.status(200).json(consignee);
  } catch (error) {
    console.error("Error updating consignee address:", error);
    res.status(500).json({ message: "Failed to update address", error });
  }
});

// DELETE consignee address by addressId
router.delete("/delete-consignee-address/:customerId/:addressId", async (req, res) => {
  try {
    const consignee = await Consignee.findOne({ customerId: req.params.customerId });

    if (!consignee) {
      return res.status(404).json({ message: "Consignee not found" });
    }

    consignee.addresses = consignee.addresses.filter(
      addr => addr.addressId !== req.params.addressId
    );

    await consignee.save();

    res.status(200).json(consignee);
  } catch (error) {
    console.error("Error deleting consignee address:", error);
    res.status(500).json({ message: "Failed to delete address", error });
  }
});

// DELETE entire consignee (optional - if needed separately)
router.delete("/delete-consignee/:customerId", async (req, res) => {
  try {
    const deleted = await Consignee.findOneAndDelete({ customerId: req.params.customerId });

    if (!deleted) {
      return res.status(404).json({ message: "Consignee not found" });
    }

    res.status(200).json({ message: "Consignee deleted successfully" });
  } catch (error) {
    console.error("Error deleting consignee:", error);
    res.status(500).json({ message: "Failed to delete consignee", error });
  }
});

module.exports = router;