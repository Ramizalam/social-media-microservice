require("dotenv/config.js");
const express = require("express");
const app = express();
const connectToDB = require("./db/connectDB");
const helmet = require("helmet");
const cors = require("cors");
const { RateLimiterRedis } = require("rate-limiter-flexible");
const Redis = require("ioredis");
const logger = require("./utils/logger");
const rateLimit = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const registerUserRoute = require("./routes/identity-service.route");
const PORT = process.env.PORT || 3001;
const errorHandler = require("./middleware/errorHandler");

//coonect to mongoDb
connectToDB();
const redisClient = new Redis(process.env.REDIS_URL);

//middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  logger.info(`Recievd ${req.method} request to ${req.url}`);
  logger.info(`Request Body ${req.body}`);
  next();
});

//DDOS protection and rate-limiting

const rateLimiter = new RateLimiterRedis({
  storeClient: redisClient,
  //help distinguish rate limiting data from other redis data
  keyPrefix: "middleware",
  //maximum number of request an IP address can make
  points: 10, //10 request
  duration: 1, //1 secound
});

app.use((req, res, next) => {
  rateLimiter
    .consume(req.ip)
    .then(() => next())
    .catch(() => {
      logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
      res.status(429).json({ sucess: false, message: "Too many request" });
    });
});

const sensitiveEndPointsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`sensitive endpoint rate limit exceed for IP:${req.ip}`);
    res.status(429).json({ sucess: false, message: "Too many request" });
  },
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
  }),
});

//APPLY this senstive rate limit to out endpoints
app.use("/api/auth/register", sensitiveEndPointsLimiter);

app.use("/api/auth/", registerUserRoute);

//error handler
app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`Identity service is running on port ${PORT}`);
});

//unhandle  promise rejection handler

process.on("unhandledRejection", (reason, promise) => {
  logger.error("umhandlerRejction at ", promise, "reason", reason);
});
