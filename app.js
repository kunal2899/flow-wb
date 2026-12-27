const express = require("express");
require("module-alias/register");
const cors = require("cors");
const swaggerUi = require("swagger-ui-express");
const swaggerSpecs = require("./configs/swagger");
const { renderWelcomePage } = require("./utils/welcomePage");
const { renderStatusPage } = require("./utils/statusPage");
const sequelize = require("./configs/dbConfig");
const { getRedisConnection } = require("./configs/redisConfig");
const { version } = require("./package.json");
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

// Welcome page
app.get("/", (_, res) => {
  res.status(200).type("html").send(
    renderWelcomePage({
      frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
      apiDocsPath: "/api-docs",
      apiPrefix: API_VERSION_PREFIX,
      version,
      env: process.env.NODE_ENV || "development",
    })
  );
});

// Healthcheck endpoint
app.get("/health", (_, res) => {
  res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Server-side status page
app.get("/status", async (_, res) => {
  const checkService = async (name, checkStatus) => {
    const start = Date.now();
    try {
      await checkStatus();
      return { name, status: "ok", latencyMs: Date.now() - start };
    } catch {
      return { name, status: "down", detail: "Connection check failed" };
    }
  };

  const [dbStatus, redisStatus] = await Promise.all([
    checkService("Database Service", () => sequelize.authenticate()),
    checkService("Background Services", () => getRedisConnection().ping()),
  ]);

  const services = [
    { name: "API Server", status: "ok", detail: "Accepting requests" },
    dbStatus,
    redisStatus,
  ];
  const healthy = services.every((s) => s.status === "ok");

  res.status(healthy ? 200 : 503).type("html").send(
    renderStatusPage({
      healthy,
      uptime: process.uptime(),
      version,
      env: process.env.NODE_ENV || "development",
      checkedAt: new Date().toISOString(),
      services,
    })
  );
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
