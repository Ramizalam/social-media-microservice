const mongoose = require("mongoose");
const logger = require("../utils/logger");
require("dotenv/config.js");

const connectToDB = async () => {
  try {
    await mongoose.connect("mongodb://localhost:27017/identity-service");
    logger.info("Connect to mongoDB");
  } catch (error) {
    logger.error("MongoDb connection error", error);
  }
};

module.exports = connectToDB;
