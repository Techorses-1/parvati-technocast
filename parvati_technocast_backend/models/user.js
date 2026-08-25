// models/User.js - UPDATED
const mongoose = require("mongoose");
const { v4: uuidv4 } = require("uuid");

const userSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      default: uuidv4,
      unique: true
    },
    name: {
      type: String,
      required: true
    },
    email: {
      type: String,
      required: true,
      unique: true
    },
    phone: {
      type: String,
      required: true
    },
    password: {
      type: String,
      required: true
    },
    role: {
      type: String,
      enum: ["admin", "user"],
      default: "user"
    },
    permissions: [{
      type: String,
      enum: [
        "dashboard", "customer", "vendor", "items",
        "purchase-order", "grn", "bom", "work-order",
        "sales", "inventory", "defective", "report", "admin"
      ]
    }],
    createdBy: {
      type: String, // userId of admin who created this user
      default: null
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: false
  }
);

const User = mongoose.model("User", userSchema);
module.exports = User;