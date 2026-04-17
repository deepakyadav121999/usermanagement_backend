import User from "../models/User.js";
import bcrypt from "bcryptjs";

const ROLES = ["admin", "manager", "user"];
const STATUSES = ["active", "inactive"];

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function isValidEmail(email) {
  if (!isNonEmptyString(email)) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim().toLowerCase());
}

function toInt(v, fallback) {
  const n = Number.parseInt(String(v), 10);
  return Number.isFinite(n) ? n : fallback;
}

// GET all users (Admin / Manager)
export const getUsers = async (req, res) => {
  try {
    const page = Math.max(1, toInt(req.query.page, 1));
    const limit = Math.min(100, Math.max(1, toInt(req.query.limit, 10)));
    const search = isNonEmptyString(req.query.search) ? req.query.search.trim() : "";
    const role = isNonEmptyString(req.query.role) ? req.query.role.trim() : "";
    const status = isNonEmptyString(req.query.status) ? req.query.status.trim() : "";

    const filter = {};

    if (req.user.role === "manager") {
      filter.role = { $ne: "admin" };
    } else if (role) {
      filter.role = role;
    }

    if (status) filter.status = status;

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      User.find(filter)
        .select("-password")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    res.json({
      items,
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// CREATE user (Admin)
export const createUser = async (req, res) => {
  try {
    const { name, email, password, role, status } = req.body || {};

    if (!isNonEmptyString(name) || !isValidEmail(email)) {
      return res.status(400).json({ message: "Name and valid email are required" });
    }

    if (role && !ROLES.includes(role)) return res.status(400).json({ message: "Invalid role" });
    if (status && !STATUSES.includes(status)) return res.status(400).json({ message: "Invalid status" });

    const plainPassword =
      isNonEmptyString(password) ? password : Math.random().toString(36).slice(2, 10) + "A1!";

    const existing = await User.findOne({ email: email.trim().toLowerCase() });
    if (existing) return res.status(409).json({ message: "Email already in use" });

    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    const user = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      role: role || "user",
      status: status || "active",
      createdBy: req.user.id,
    });

    res.status(201).json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
        createdBy: user.createdBy,
        updatedBy: user.updatedBy,
      },
      ...(isNonEmptyString(password) ? {} : { generatedPassword: plainPassword }),
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// UPDATE user
export const updateUser = async (req, res) => {
  try {
    const target = await User.findById(req.params.id);

    if (!target) return res.status(404).json({ message: "User not found" });

    if (req.user.role === "manager") {
      if (target.role === "admin") return res.status(403).json({ message: "Access denied" });
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "role")) {
        return res.status(403).json({ message: "Managers cannot change roles" });
      }
    }

    if (Object.prototype.hasOwnProperty.call(req.body || {}, "name") && isNonEmptyString(req.body.name)) {
      target.name = req.body.name.trim();
    }

    if (Object.prototype.hasOwnProperty.call(req.body || {}, "email")) {
      if (!isValidEmail(req.body.email)) return res.status(400).json({ message: "Invalid email" });
      const normalized = req.body.email.trim().toLowerCase();
      const existing = await User.findOne({ email: normalized, _id: { $ne: target._id } });
      if (existing) return res.status(409).json({ message: "Email already in use" });
      target.email = normalized;
    }

    if (req.user.role === "admin") {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, "role") && isNonEmptyString(req.body.role)) {
        if (!ROLES.includes(req.body.role)) return res.status(400).json({ message: "Invalid role" });
        target.role = req.body.role;
      }
      if (
        Object.prototype.hasOwnProperty.call(req.body || {}, "status") &&
        isNonEmptyString(req.body.status)
      ) {
        if (!STATUSES.includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
        target.status = req.body.status;
      }
    } else if (
      Object.prototype.hasOwnProperty.call(req.body || {}, "status") &&
      isNonEmptyString(req.body.status)
    ) {
      if (!STATUSES.includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
      target.status = req.body.status;
    }

    target.updatedBy = req.user.id;

    await target.save();

    const safe = await User.findById(target._id)
      .select("-password")
      .populate("createdBy", "name email role")
      .populate("updatedBy", "name email role");

    res.json(safe);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// DELETE (soft delete)
export const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.status = "inactive";
    user.updatedBy = req.user.id;
    await user.save();

    res.json({ message: "User deactivated" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// GET profile
export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// UPDATE own profile (User/Admin/Manager)
export const updateMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (Object.prototype.hasOwnProperty.call(req.body || {}, "name") && isNonEmptyString(req.body.name)) {
      user.name = req.body.name.trim();
    }

    if (Object.prototype.hasOwnProperty.call(req.body || {}, "password")) {
      if (!isNonEmptyString(req.body.password) || req.body.password.trim().length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }
      user.password = await bcrypt.hash(req.body.password, 10);
    }

    user.updatedBy = req.user.id;
    await user.save();

    const safe = await User.findById(user._id).select("-password");
    res.json(safe);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// GET one user (Admin / Manager)
export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select("-password")
      .populate("createdBy", "name email role")
      .populate("updatedBy", "name email role");

    if (!user) return res.status(404).json({ message: "User not found" });
    if (req.user.role === "manager" && user.role === "admin") {
      return res.status(403).json({ message: "Access denied" });
    }

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};