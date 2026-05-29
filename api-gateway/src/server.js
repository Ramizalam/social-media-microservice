require("dotenv/config");

const express = require("express");
const cors = require("cors");
const Redis = require("ioredis");
const {rateLimit} = require("express-rate-limit");
const { RedisStore } = require("rate-limit-redis");
const { RateLimiterRedis } = require("rate-limiter-flexible");
const logger = require("./utils/logger");
const proxy = require("express-http-proxy");
const errorHandler = require("./middleware/errorHandler");

const app = express();
const PORT = process.env.PORT || 3000;
const helmet = require("helmet");
const decorateProxyReqOpt = require("express-http-proxy/app/steps/decorateProxyReqOpts");
const redisClient = new Redis(process.env.REDIS_URL);

app.use(express.json());
app.use(helmet());
app.use(express.json());

//rate limiting
const rateLimitOptions = rateLimit({
  windowMs: 15 * 60 * 1000, //15 min,
  max: 100,
  standardHeader: true,
  leagacyHeader: false,
  handler: (req, res) => {
    logger.warn(`sensitive endpoint rate limit exceed for IP:${req.ip}`);
    res.status(429).json({ sucess: false, message: "too many request" });
  },
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
  }),
});

app.use(rateLimitOptions);
app.use((req, res, next) => {
  logger.info(`recieved ${req.method} request to ${req.url}`);
  logger.info(`Request body ${req.body}`);
  next();
});

const proxyOptions = {
  proxyReqPathResolver: (req) => {
    return req.originalUrl.replace(/^\/v1/, "/api");
  },
  proxyErrorHandler: (err, res, next) => {
    logger.error(`proxy error${err}`);
    res.status(500).json({ sucess: false, message: "Internal Server Error" });
  },
};

app.use(
  "/v1/auth",
  proxy(process.env.IDENTITY_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["Content-Type"] = "application/json";
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Received response with status code ${proxyRes.statusCode} from identity service`,
      );
      let data = JSON.parse(proxyResData.toString("utf-8"));
      return JSON.stringify(data);
    },
  }),
);

app.use(errorHandler);

app.listen(PORT, () => {
  logger.info(`API Gateway is running on port ${PORT}`);
  logger.info(
    `Identity Service is running on port ${process.env.IDENTITY_SERVICE_URL}`,
  );
  logger.info(`Redis URL is ${process.env.REDIS_URL}`);
});
