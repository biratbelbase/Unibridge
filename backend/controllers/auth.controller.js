import bcryptjs from "bcryptjs";
import crypto from "crypto";

import { generateTokenAndSetCookie } from "../utils/generateTokenAndSetCookie.js";
import {
  sendPasswordResetEmail,
  sendResetSuccessEmail,
  sendVerificationEmail,
  sendWelcomeEmail,
} from "../mailtrap/emails.js";
import { User } from "../models/user.model.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const signup = async (req, res) => {
  try {
    console.log("Signup started");

    const { email, password, name, role, department, graduationYear } = req.body;

    if (!email || !password || !name || !role) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password and role are required",
      });
    }

    if (typeof email !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid email",
      });
    }

    const ALLOWED_COLLEGE_EMAIL_DOMAIN = "@wrc.edu.np";
    const normalizedEmail = email.trim().toLowerCase();

    console.log("Email normalized:", normalizedEmail);

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email format",
      });
    }

    if (!normalizedEmail.endsWith(ALLOWED_COLLEGE_EMAIL_DOMAIN)) {
      return res.status(400).json({
        success: false,
        message: "Only WRC college email addresses are allowed for signup.",
      });
    }

    console.log("Before duplicate check");

    const userAlreadyExists = await User.findOne({
      email: normalizedEmail,
    }).maxTimeMS(5000);

    console.log("Duplicate check done");

    if (userAlreadyExists) {
      return res.status(409).json({
        success: false,
        message: "User already exists with this email",
      });
    }

    console.log("Before password hash");

    const hashedPassword = await bcryptjs.hash(password, 10);

    console.log("Password hashed");

    const verificationToken = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    const user = new User({
      email: normalizedEmail,
      password: hashedPassword,
      name,
      role,
      department,
      graduationYear,
      verificationToken,
      verificationTokenExpiresAt: Date.now() + 24 * 60 * 60 * 1000,
    });

    console.log("Before user save");

    await user.save();

    console.log("User saved");

    // Send verification email asynchronously
    sendVerificationEmail(user.email, verificationToken).catch((err) => {
      console.error("Failed to send verification email:", err);
    });

    console.log("Response sending");

    return res.status(201).json({
      success: true,
      message: "User created successfully. Please verify your email.",
      user: {
        ...user.toObject(),
        password: undefined,
      },
    });
  } catch (error) {
    console.error("Signup error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Signup failed. Please try again.",
    });
  }
};


export const verifyEmail = async (req, res) => {
  console.log("verifyEmail started for code:", req.body.code);

  const { code } = req.body;

  try {
    if (!code) {
      return res.status(400).json({
        success: false,
        message: "Verification code is required",
      });
    }

    console.log("Looking up user...");

    const user = await User.findOne({
      verificationToken: code,
      verificationTokenExpiresAt: { $gt: Date.now() },
    });

    console.log("User lookup complete. User found:", !!user);

    if (!user) {
      console.log("Returning 400 - Invalid code");

      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification code",
      });
    }

    console.log("Updating user to verified...");

    user.isVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpiresAt = undefined;

    console.log("Saving user...");

    await user.save();

    console.log("User saved.");
    console.log("Returning 200 - Email verified");

    res.status(200).json({
      success: true,
      message: "Email verified successfully",
      user: {
        ...user.toObject(),
        password: undefined,
      },
    });

    sendWelcomeEmail(user.email, user.name).catch((err) => {
      console.error("Failed to send welcome email:", err);
    });
  } catch (error) {
    console.log("error in verifyEmail ", error);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email }).select("+password").lean();

    if (!user) {
      return res.status(400).json({ success: false, message: "Invalid credentials" });
    }
    
    const isPasswordValid = await bcryptjs.compare(password, user.password);
    
    if (!isPasswordValid) {
      return res.status(400).json({ success: false, message: "Invalid credentials" });
    }

    if (!user.isVerified) {
      return res
        .status(403)
        .json({ success: false, message: "Please verify your email before logging in." });
    }

    if (user.isSuspended) {
      return res
        .status(403)
        .json({ success: false, message: "Your account has been suspended." });
    }

    generateTokenAndSetCookie(res, user._id);

    await User.updateOne({ _id: user._id }, { lastLogin: new Date() });

    const userObj = { ...user };
    delete userObj.password;

    res.status(200).json({
      success: true,
      message: "Logged in successfully",
      user: userObj,
    });
  } catch (error) {
    console.log("Error in login ", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

export const logout = async (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV !== "development",
    sameSite: process.env.NODE_ENV !== "development" ? "none" : "strict",
  });

  res.status(200).json({
    success: true,
    message: "Logged out successfully",
  });
};
export const forgotPassword = async (req, res) => {
  const { email } = req.body;
  try {
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({ success: false, message: "User not found" });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(20).toString("hex");
    const resetTokenExpiresAt = Date.now() + 1 * 60 * 60 * 1000; // 1 hour

    user.resetPasswordToken = resetToken;
    user.resetPasswordExpiresAt = resetTokenExpiresAt;

    await user.save();

    // send email
    sendPasswordResetEmail(
      user.email,
      `${process.env.FRONTEND_URL || process.env.CLIENT_URL}/reset-password/${resetToken}`,
    ).catch((err) => {
      console.error("Failed to send password reset email:", err);
    });

    res
      .status(200)
      .json({ success: true, message: "Password reset link sent to your email" });
  } catch (error) {
    console.log("Error in forgotPassword ", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpiresAt: { $gt: Date.now() },
    });

    if (!user) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid or expired reset token" });
    }

    // update password
    const hashedPassword = await bcryptjs.hash(password, 10);

    user.password = hashedPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpiresAt = undefined;
    await user.save();

    sendResetSuccessEmail(user.email).catch((err) => {
      console.error("Failed to send reset success email:", err);
    });

    res.status(200).json({ success: true, message: "Password reset successful" });
  } catch (error) {
    console.log("Error in resetPassword ", error);
    res.status(400).json({ success: false, message: error.message });
  }
};

export const checkAuth = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password").lean();
    if (!user) {
      return res.status(400).json({ success: false, message: "User not found" });
    }

    res.status(200).json({ success: true, user });
  } catch (error) {
    console.log("Error in checkAuth ", error);
    res.status(400).json({ success: false, message: error.message });
  }
};
