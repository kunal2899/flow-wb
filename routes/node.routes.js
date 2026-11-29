const express = require('express');
const checkWorkflowNodeExistence = require('@middlewares/checkWorkflowNodeExistence');
const checkWorkflowIdle = require('@middlewares/checkWorkflowIdle');
const { getNode, updateNode, updateNodePosition, setStartNode, deleteNode } = require('@controllers/nodes.controller');
const validateUpdateWorkflowNode = require('@middlewares/validators/nodes/validateUpdateWorkflowNode');

const router = express.Router();

router.param("workflowNodeId", checkWorkflowNodeExistence);

router.get("/:workflowNodeId", getNode);

router.put("/:workflowNodeId", checkWorkflowIdle, validateUpdateWorkflowNode, updateNode);
router.patch("/:workflowNodeId/position", updateNodePosition);
router.patch("/:workflowNodeId/start", checkWorkflowIdle, setStartNode);

router.delete("/:workflowNodeId", checkWorkflowIdle, deleteNode);

module.exports = nodeRoutes = router;