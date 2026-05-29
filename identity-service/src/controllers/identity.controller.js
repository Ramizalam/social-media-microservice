const User = require("../models/User");
const generateTokens = require("../utils/generateToken");
const logger = require("../utils/logger");
const { validationRegistration } = require("../utils/validation");
const { loginValidation } = require("../utils/validation");

// user registration
const registerUser = async (req, res) => {
  logger.info("registration EndPoint hit...");
  try {
    console.log(req.body);
    const { error } = validationRegistration(req.body);
    if (error) {
      logger.warn("validation Error", error.details[0].message);
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }

    const { email, password, username } = req.body;
    let user = await User.findOne({
      $or: [{ email }, { username }],
    });
    console.log(user);
    if (user) {
      logger.warn("user already exist");
      return res.status(400).json({
        sucess: false,
        message: "User already exist",
      });
    }
    user = await User({ username, email, password });
    await user.save();
    logger.warn("user  saved sucessfuly", user._id);
    const { accessToken, refreshToken } = await generateTokens(user);
    return res.status(201).json({
      sucess: true,
      message: "user registerd sucessfully",
      accessToken,
      refreshToken,
    });
  } catch (error) {
    console.log(error);
    logger.error("Registration error");
    res.status(500).json({
      sucesss: false,
      message: "Internal Server Error",
    });
  }
};

//user login
const loginUser = async (req, res) => {
  logger.info("Login EndPoint hit...");
  try {
    const {error} = loginValidation(req.body);
    if(error){
      logger.warn("validation error", error.details[0].message);
      return res.status(400).json({
        sucess: false,
        message: error.details[0].message,
      });
    }
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
      logger.warn("Invalid credentials");
      return res.status(401).json({
        sucess: false,
        message: "Invalid credentials",
      });
    }
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      logger.warn("Invalid credentials");
      return res.status(401).json({
        sucess: false,
        message: "Invalid credentials",
      });
    }
    const { accessToken, refreshToken } = await generateTokens(user);
    return res.status(200).json({
      sucess: true,
      message: "Login successful",
      accessToken,
      refreshToken,
    });
  } catch (error) {
    logger.error("Login error", error);

  res.status(500).json({
    sucesss: false,
    message: "Internal Server Error",
  });

  }
}


//refresh token

//logout

module.exports = { registerUser ,loginUser};
