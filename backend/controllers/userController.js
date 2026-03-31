import { sendOtpMail } from "../emailVerify/sendOtpMail.js"
import { verifyMail } from "../emailVerify/verifyMail.js"
import { User } from "../models/userModel.js"
import bcrypt from "bcryptjs"
import jwt from "jsonwebtoken"
import { Session } from "../models/sessionModel.js"

export const registerUser = async(req, res) => {

  try{
    console.log("Request Body:", req.body);
    const { username, password, email } = req.body;
    if ( !username || !password || !email ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required"
      })
    }
    const existingUser = await User.findOne({email: email });
    if(existingUser){
      return res.status(400).json({
        success: false,
        message: "User already registered"
      })
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      username, 
      email: email,
      password: hashedPassword
    })

    const token = jwt.sign(
      {id: newUser._id},
      process.env.SECRET_KEY,
      {expiresIn: "10m"}
    )
    newUser.token = token;
    await newUser.save();
    verifyMail(token, email);
    return res.status(201).json({
      success: true,
      message: "User registered Succesfully",
      data: newUser
    })
  } catch (error){
    return res.status(500).json({
      success: false, 
      message: error.message
    })
  }
}

export const verification = async(req, res) =>{
    try {
        const authHeader = req.headers.authorization;
        if( !authHeader || !authHeader.startsWith("Bearer ")){
          return res.status(401).json({
            success: false,
            message: "Authorization token is missing or invalid"
          })
        }

        const token = authHeader.split(" ")[1]

        let decoded;
        try {
          decoded = jwt.verify(token, process.env.SECRET_KEY)
        } catch (err){
          if(err.name === "TokenExpiredError"){
            return res.status(400).json({
              success: false,
              message: "The registration token has expired"
            })
          }
          return res.status(400).json({
            success: false,
            message: "Token verification failed"
          })
        }
      const user = await User.findById(decoded.id)
      if(!user){
        return res.status(404).json({
          success: false,
          message: "User not found"
        })
      }

      user.token = null
      user.isVerified = true
      await user.save()

      return res.status(200).json({
        success: true,
        message: "Email verified successfully"
      })
    } catch(error){
      return res.status(500).json({
        success: false,
        message: error.message
      })
    }
  }

export const loginUser = async(req, res) =>{
    try {
      const { email , password } = req.body
      if (!email || ! password ){
        return res.status(400).json({
          success: false,
          message: "All fields are required"
        })
      }
      const user = await User.findOne({ email })
      if (!user){
        return res.status(401).json({
          success: false,
          message: "User not found"
        })
      }
      
      if ( !user.isVerified){
        return res.status(403).json({
          success: false,
          message: "verify yourself before login"
        })
      }

      const existingSession = await Session.findOne({userId: user._id})
      if(existingSession){
        await Session.deleteOne({userId: user.id})
      }
       
      await Session.create({userId: user._id});
      const accessToken = jwt.sign(
        {userId: user._id},
        process.env.SECRET_KEY,
        {expiresIn: "10m"}
      )
      const refreshToken = jwt.sign(
        {userId: user._id},
        process.env.SECRET_KEY,
        {expiresIn: "30d"}
      )
      user.isLoggedIn = true
      await user.save()

      return res.status(200).json({
        success: true,
        message: `Welcome back ${user.username}`,
        accessToken,
        refreshToken
      })

    } catch (err){
      console.log(err);
      return res.status(500).json({
        success: false,
        message: err.message
      })
    }
  }

export const logoutUser = async(req, res) =>{
  try{
    const userId = req.userId;
    await Session.deleteMany({ userId });
    await User.findByIdAndUpdate(userId, { isLoggedIn: false })
    return res.status(200).json({
      success: true,
      message: "Logged out successfully"
    })
  } catch(err){
    return res.status(500).json({
      success: false,
      message: err.message
    })
  }
}

export const forgetPassword = async(req, res)=>{
   try{
    const { email } = req.body;
    const user = await User.findOne({email})
    if (!user){
      return res.status(404).json({
        success: false,
        message: "User not found"
      })
    }
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 10 * 60 * 1000)

    user.otp = otp;
    user.otpExpiry = expiry;
    await user.save()
    await sendOtpMail(email, otp);
    return res.status(200).json({
      success: true,
      message: "OTP send successfully"
    })
   } catch (err){
    return res.status(500).json({
      success: false,
      message: err.message
    })
   }
}

export const verifyOTP = async (req, res) => {

  console.log("🔥 VERIFY OTP CONTROLLER HIT 🔥")
  console.log("BODY:", req.body)

  const { email, otp } = req.body   // 👈 sirf ye rakho

  if (!email || !otp) {
    return res.status(400).json({
      success: false,
      message: "Email and OTP required"
    })
  }

  try {
    const user = await User.findOne({ email })

    console.log("Entered OTP:", otp)
    console.log("Stored OTP:", user?.otp)

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      })
    }

    if (String(otp) !== String(user.otp)) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP"
      })
    }

    user.otp = null
    user.otpExpiry = null
    await user.save()

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully"
    })

  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Internal server Error"
    })
  }
}
export const changePassword = async (req, res) => {
  const { newPassword, confirmPassword } = req.body
  const email = req.params.email;
  if ( !newPassword || !confirmPassword ){
    return res.status(400).json({
      success: false,
      message: "All fields are required"
    })
  }

  if ( newPassword != confirmPassword ){
    return res.status(400).json({
      success: false,
      message: "Both password should be same"
    })
  }

  try {
    const user = await User.findOne({ email })
    if(!user){
      return res.status(404).json({
        success: false,
        message: "User not exist"
      })
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10)
    user.password = hashedPassword;
    await user.save();
    return res.status(200).json({
      success: true,
      message: "Password changed successfully"
    })
  } catch (err){
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    })
  }
}