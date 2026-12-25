
const User = require("../models/User");
const Client = require("../models/Client");
const Voucher = require("../models/Voucher");
const jwt = require("jsonwebtoken");
const { isValidEmailAddress } = require("../utils/emailAddress");
const { isObjectIdOrHexString } = require("mongoose");

// Generate JWT Token
const generateToken = (id, role) => {
  return jwt.sign(
    { id, role },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// Register Client
const registerUser = async (req, res) => {
  try {
    const { name, email: submittedEmail, password } = req.body;

    // Check required fields
    if (!name || !submittedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields",
      });
    }
    if (!isValidEmailAddress(submittedEmail, true)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    const email = submittedEmail.trim().toLowerCase();

    // Check existing user
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "User already exists",
      });
    }

    // Create Client
    const user = await User.create({
      name,
      email,
      password,
      role: "CLIENT",
    });

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      success: true,
      message: "Registration successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

  } catch (error) {
    if (error.code === 11000 && Object.hasOwn(error.keyPattern ?? error.keyValue ?? {}, "email")) {
      return res.status(409).json({ success: false, message: "User already exists" });
    }
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Login User
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please enter email and password",
      });
    }

    // Find user with password
    const user = await User.findOne({ email }).select("+password");

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = generateToken(user._id, user.role);

    res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};



const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};

  if (typeof currentPassword !== "string" || !currentPassword ||
      typeof newPassword !== "string" || !newPassword) {
    return res.status(400).json({ success: false, message: "Enter your current and new passwords." });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ success: false, message: "New password must be at least 8 characters." });
  }
  if (Buffer.byteLength(newPassword, "utf8") > 72) {
    return res.status(400).json({ success: false, message: "New password must be at most 72 bytes." });
  }

  try {
    const user = await User.findById(req.user._id).select("+password");
    if (!user || user.role !== "ADMIN") {
      return res.status(403).json({ success: false, message: "You are not authorized to change this password." });
    }
    if (!(await user.matchPassword(currentPassword))) {
      return res.status(400).json({ success: false, message: "Current password is incorrect." });
    }

    // Only save if the verified password and Admin role still match in the database.
    user.$where = { password: user.password, role: "ADMIN" };
    user.password = newPassword;
    await user.save();

    return res.status(200).json({ success: true, message: "Password updated successfully." });
  } catch (error) {
    if (error instanceof User.base.Error.DocumentNotFoundError) {
      return res.status(409).json({ success: false, message: "Your account changed while updating the password. Please try again." });
    }
    return res.status(500).json({ success: false, message: "Failed to update password. Please try again." });
  }
};

// Get All Admin Users
const getAllAdmins = async (req, res) => {
  try {
    const admins = await User.find({
      role: "ADMIN",
    }).select("name email role");

    return res.status(200).json({
      success: true,
      total: admins.length,
      data: admins,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


const createAdmin = async (req, res) => {
  const { name, email: submittedEmail, password } = req.body ?? {};

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ success: false, message: "Enter a name." });
  }
  if (!isValidEmailAddress(submittedEmail, true)) {
    return res.status(400).json({ success: false, message: "Enter a valid email address." });
  }
  if (typeof password !== "string" || password.length < 8) {
    return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ success: false, message: "Password must be at most 72 bytes." });
  }

  const email = submittedEmail.trim().toLowerCase();
  const duplicateEmail = { success: false, message: "An account already uses this email address." };

  try {
    if (await User.exists({ email })) {
      return res.status(409).json(duplicateEmail);
    }

    const admin = await User.create({ name: name.trim(), email, password, role: "ADMIN" });
    return res.status(201).json({
      success: true,
      message: "Admin account created successfully.",
      user: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
    });
  } catch (error) {
    if (error.code === 11000 && Object.hasOwn(error.keyPattern ?? error.keyValue ?? {}, "email")) {
      return res.status(409).json(duplicateEmail);
    }
    return res.status(500).json({ success: false, message: "Failed to create Admin account. Please try again." });
  }
};

const updateAdmin = async (req, res) => {
  const { id } = req.params;
  const { name, email: submittedEmail, password } = req.body ?? {};
  const changeAdminPassword = password !== undefined && password !== "";

  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: "Invalid Admin ID." });
  }
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ success: false, message: "Enter a name." });
  }
  if (!isValidEmailAddress(submittedEmail, true)) {
    return res.status(400).json({ success: false, message: "Enter a valid email address." });
  }
  if (changeAdminPassword && (typeof password !== "string" || password.length < 8)) {
    return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
  }
  if (changeAdminPassword && Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ success: false, message: "Password must be at most 72 bytes." });
  }

  const email = submittedEmail.trim().toLowerCase();
  const duplicateEmail = { success: false, message: "An account already uses this email address." };

  try {
    const query = User.findOne({ _id: id, role: "ADMIN" });
    const admin = await (changeAdminPassword ? query.select("+password") : query);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin account not found." });
    }
    if (email !== admin.email && await User.exists({ email, _id: { $ne: id } })) {
      return res.status(409).json(duplicateEmail);
    }

    admin.$where = { role: "ADMIN" };
    if (changeAdminPassword) {
      // Preserve any password update that wins the race before this save.
      admin.$where.password = admin.password;
      admin.password = password;
    }
    admin.name = name.trim();
    admin.email = email;
    await admin.save();

    return res.status(200).json({ success: true, message: "Admin account updated successfully." });
  } catch (error) {
    if (error.code === 11000 && Object.hasOwn(error.keyPattern ?? error.keyValue ?? {}, "email")) {
      return res.status(409).json(duplicateEmail);
    }
    if (error instanceof User.base.Error.DocumentNotFoundError) {
      return res.status(409).json({ success: false, message: "This Admin account changed. Refresh the page and try again." });
    }
    return res.status(500).json({ success: false, message: "Failed to update Admin account. Please try again." });
  }
};

const deleteAdmin = async (req, res) => {
  const { id } = req.params;
  const actorId = req.user._id;

  if (!isObjectIdOrHexString(id)) {
    return res.status(400).json({ success: false, message: "Invalid Admin ID." });
  }
  if (String(actorId) === id.toLowerCase()) {
    return res.status(409).json({ success: false, message: "You cannot delete your own Admin account." });
  }

  const target = { _id: id, role: "ADMIN" };
  const notFound = { status: 404, message: "Admin account not found." };

  try {
    const result = await User.db.transaction(async (session) => {
      if (!await User.exists(target).session(session)) return notFound;
      if (!await User.exists({ _id: { $ne: id }, role: "ADMIN" }).session(session)) {
        return { status: 409, message: "You cannot delete the last Admin account." };
      }

      // These checks see existing records in the transaction snapshot. Client and Voucher
      // writes do not share this transaction and can add references concurrently.
      if (await Client.exists({ assignedAgent: id }).session(session)) {
        return { status: 409, message: "This Admin account is linked to Client records and cannot be deleted." };
      }
      if (await Voucher.exists({ $or: [{ createdBy: id }, { updatedBy: id }] }).session(session)) {
        return { status: 409, message: "This Admin account is linked to Voucher records and cannot be deleted." };
      }

      // Hold a write lock on the acting Admin until commit so competing deletes
      // cannot both remove each other's accounts. Restore the original version before commit.
      const actor = await User.findOneAndUpdate(
        { _id: actorId, role: "ADMIN" },
        { $inc: { __v: 1 } },
        { session, timestamps: false, returnDocument: "before" },
      ).select("__v");
      if (!actor) {
        return { status: 403, message: "Your Admin account is no longer available." };
      }

      const { deletedCount } = await User.deleteOne(target, { session });
      const version = actor.get("__v");
      const restoreVersion = version === undefined ? { $unset: { __v: 1 } } : { $set: { __v: version } };
      await User.updateOne({ _id: actorId }, restoreVersion, { session, timestamps: false });

      return deletedCount ? { status: 200, message: "Admin account deleted successfully." } : notFound;
    });

    return res.status(result.status).json({ success: result.status === 200, message: result.message });
  } catch {
    return res.status(500).json({ success: false, message: "Failed to delete Admin account. Please try again." });
  }
};

module.exports = {
  registerUser,
  loginUser,
   getAllAdmins,
  changePassword,
  createAdmin,
  updateAdmin,
  deleteAdmin,
};
