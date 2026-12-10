import User from "../models/User.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

// Generate JWT Token
const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "30d" });
};

const isSameDay = (a, b) => a && b && new Date(a).toDateString() === new Date(b).toDateString();

// Public shape of a user (never expose the password hash)
export const toPublicUser = (user) => ({
    _id: user._id,
    id: user._id,
    name: user.name,
    email: user.email,
    plan: user.plan,
    analysisCount: isSameDay(user.lastAnalysisDate, new Date()) ? user.analysisCount : 0,
    createdAt: user.createdAt,
});

// Register user
export const register = async (req, res) => {
    try {
        const { name, password } = req.body;
        const email = req.body.email?.toLowerCase().trim();

        if (!name || !email || !password)
            return res.status(400).json({ success: false, message: "All fields are required" });

        if (!/^\S+@\S+\.\S+$/.test(email))
            return res.status(400).json({ success: false, message: "Please enter a valid email" });

        if (password.length < 6)
            return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });

        // Check if user exists
        const existingUser = await User.findOne({ email });
        if (existingUser)
            return res.status(400).json({ success: false, message: "User already exists" });

        // Hash password
        const hashedPassword = await bcrypt.hash(password, await bcrypt.genSalt(10));

        // Create user
        const user = await User.create({ name, email, password: hashedPassword });

        res.status(201).json({ success: true, token: generateToken(user._id), user: toPublicUser(user) });
    } catch (error) {
        console.error("Register error:", error.message);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

// Login user
export const login = async (req, res) => {
    try {
        const { password } = req.body;
        const email = req.body.email?.toLowerCase().trim();

        if (!email || !password)
            return res.status(400).json({ success: false, message: "All fields are required" });

        const user = await User.findOne({ email });
        if (!user)
            return res.status(400).json({ success: false, message: "Invalid credentials" });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch)
            return res.status(400).json({ success: false, message: "Invalid credentials" });

        res.json({ success: true, token: generateToken(user._id), user: toPublicUser(user) });
    } catch (error) {
        console.error("Login error:", error.message);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

// Get current user
export const getUser = async (req, res) => {
    try {
        const user = await User.findById(req.userId);

        if (!user)
            return res.status(404).json({ success: false, message: "User not found" });

        res.json({ success: true, user: toPublicUser(user) });
    } catch (error) {
        console.error("Get user error:", error.message);
        res.status(500).json({ success: false, message: "Server error" });
    }
};
