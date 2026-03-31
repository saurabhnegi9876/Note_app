// import mongoose from "mongoose";

// const userSchema = new mongoose.Schema({
//   username: { type: String, required: true },
//   email: { type: String, required: true, unique: true },
//   password: { type: String, required: true },
//   isVerified: { type: Boolean, default: false },
//   isLoggedIN: { type: Boolean, default: false },
//   token: { type: String, default: null},
//   otp: { type: String, default: null },
//   otpExpiry: { type: Date, default: null }
// }, {timestamps: true })

// export const User = mongoose.model("User", userSchema)

import mongoose from "mongoose"
const UserSchema = new mongoose.Schema({
  username: { type: String, required: true},
  email: { type: String, required: true, unique: true },
  isVerified: { type: Boolean, default: false },
  password: { type: String, required: true },
  isLoggedIn: { type: Boolean, default: false },
  token: { type: String, default: null },
  otp: { type: String, default: null },
  otpExpiry: { type: Date, default: null }
}, {timestamps: true });
export const User = mongoose.model("User", UserSchema)