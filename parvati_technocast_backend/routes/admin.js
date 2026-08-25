// routes/admin.js
const express = require("express");
const router = express.Router();
const User = require("../models/user");
const bcrypt = require("bcryptjs");

// ✅ GET /admin/get-users - Get all users (admin only)
router.get("/get-users", async (req, res) => {
    try {
        const users = await User.find({}, { password: 0 }); // Exclude password
        res.status(200).json(users);
    } catch (error) {
        console.error("Error fetching users:", error);
        res.status(500).json({ message: "Failed to fetch users", error });
    }
});

// ✅ POST /admin/create-user - Create new user with permissions
router.post("/create-user", async (req, res) => {
    try {
        const { name, email, phone, password, permissions, createdBy } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({
                message: "User with this email already exists",
                field: "email"
            });
        }

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Create new user
        const user = new User({
            name,
            email,
            phone,
            password: hashedPassword,
            permissions: permissions || [],
            createdBy: createdBy || "system"
        });

        const savedUser = await user.save();

        // Return user without password
        const userResponse = { ...savedUser._doc };
        delete userResponse.password;

        res.status(201).json({
            message: "User created successfully",
            user: userResponse
        });
    } catch (error) {
        console.error("Error creating user:", error);
        res.status(500).json({ message: "Failed to create user", error });
    }
});

// ✅ PUT /admin/update-user/:userId - Update user details and permissions
router.put("/update-user/:userId", async (req, res) => {
    try {
        const { userId } = req.params;
        const { name, email, phone, permissions } = req.body;

        // Check if email already exists for other users
        if (email) {
            const existingUser = await User.findOne({
                email,
                userId: { $ne: userId }
            });
            if (existingUser) {
                return res.status(400).json({
                    message: "Email already exists for another user",
                    field: "email"
                });
            }
        }

        const updatedUser = await User.findOneAndUpdate(
            { userId },
            {
                name,
                email,
                phone,
                permissions,
                updatedAt: new Date()
            },
            { new: true, select: '-password' }
        );

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({
            message: "User updated successfullyy",
            user: updatedUser
        });
    } catch (error) {
        console.error("Error updating user:", error);
        res.status(500).json({ message: "Failed to update user", error });
    }
});

// ✅ PUT /admin/change-password/:userId - Change user password
router.put("/change-password/:userId", async (req, res) => {
    try {
        const { userId } = req.params;
        const { newPassword, currentUserId } = req.body;

        // Find target user
        const targetUser = await User.findOne({ userId });

        if (!targetUser) {
            return res.status(404).json({ message: "User not found" });
        }

        // Check if target is admin
        const isTargetAdmin = targetUser.role === 'admin' || targetUser.permissions?.includes('admin');

        // If target is admin AND not the current user (admin changing another admin's password)
        if (isTargetAdmin && targetUser.userId !== currentUserId) {
            return res.status(403).json({
                message: "Cannot change password of another admin user"
            });
        }

        // Hash new password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        const updatedUser = await User.findOneAndUpdate(
            { userId },
            { password: hashedPassword },
            { new: true, select: '-password' }
        );

        res.status(200).json({
            message: "Password changed successfully"
        });
    } catch (error) {
        console.error("Error changing password:", error);
        res.status(500).json({ message: "Failed to change password", error });
    }
});

// ✅ DELETE /admin/delete-user/:userId - Delete user
router.delete("/delete-user/:userId", async (req, res) => {
    try {
        const { userId } = req.params;
        const { currentUserId } = req.body;  // Get currentUserId from request body

        // Find target user
        const targetUser = await User.findOne({ userId });

        if (!targetUser) {
            return res.status(404).json({ message: "User not found" });
        }

        // Check if target is admin
        const isTargetAdmin = targetUser.role === 'admin' || targetUser.permissions?.includes('admin');

        // If target is admin AND not the current user (admin deleting another admin)
        if (isTargetAdmin && targetUser.userId !== currentUserId) {
            return res.status(403).json({
                message: "Cannot delete another admin user"
            });
        }

        const deletedUser = await User.findOneAndDelete({ userId });

        res.status(200).json({
            message: "User deleted successfully"
        });
    } catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ message: "Failed to delete user", error });
    }
});

module.exports = router;