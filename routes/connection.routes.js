const express = require("express");
const {
  createConnection,
  updateConnection,
  deleteConnection,
  updateConnectionStatus,
} = require("@controllers/connections.controller");
const {
  validateConnection,
  validateConnectionStatus,
} = require("@middlewares/validators/workflows/validateConnection");
const checkConnectionExistence = require("@middlewares/checkConnectionExistence");
const checkWorkflowIdle = require("@middlewares/checkWorkflowIdle");

const router = express.Router({ mergeParams: true });

router.param("connectionId", checkConnectionExistence);

router.post("/", checkWorkflowIdle, validateConnection, createConnection);

router.put("/:connectionId", checkWorkflowIdle, validateConnection, updateConnection);

router.patch(
  "/:connectionId/status",
  checkWorkflowIdle,
  validateConnectionStatus,
  updateConnectionStatus
);

router.delete("/:connectionId", checkWorkflowIdle, deleteConnection);

module.exports = connectionRoutes = router;
