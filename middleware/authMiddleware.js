import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const protect = async (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "No token" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");

    if (!user) return res.status(401).json({ message: "Invalid token" });
    if (user.status !== "active") return res.status(401).json({ message: "Account inactive" });

    req.user = {
      id: user._id.toString(),
      role: user.role,
      status: user.status,
      name: user.name,
      email: user.email,
    };

    next();
  } catch {
    res.status(401).json({ message: "Invalid token" });
  }
};