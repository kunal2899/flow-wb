const express = require("express");
require("module-alias/register");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const swaggerSpecs = require("./configs/swagger");
const {
  connectToServices,
} = require("./services/coreServices/dbConnectionService");
const routes = require("./routes");
const app = express();
app.set("trust proxy", 1);
const rateLimit = require("express-rate-limit");
require("dotenv").config({ quiet: true });

const { PORT = 3000 } = process.env;
const API_VERSION_PREFIX = "/v1";

// Connect to DB and Redis services
connectToServices();

// Middlewares
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json());

// Swagger documentation
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpecs, {
    explorer: true,
    customCss: ".swagger-ui .topbar { display: none }",
    customSiteTitle: "Flow Workflow Builder API Docs",
  })
);

// Create rate limiter middleware
const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "local" ? 5000 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests, please try again later.",
  },
});

// Routes
app.use(API_VERSION_PREFIX, rateLimiter, routes);

app.listen(PORT, (error) => {
  if (error) {
    console.error("Something went wrong while starting the server!", error);
    return;
  }
  console.log(`Server is listening on ${PORT}!`);
});
