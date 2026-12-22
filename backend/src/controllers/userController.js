
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const { isValidEmailAddress } = require("../utils/emailAddress");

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


module.exports = {
  registerUser,
  loginUser,
   getAllAdmins,
};
