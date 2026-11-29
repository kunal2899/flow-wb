const sequelize = require('@configs/dbConfig');
const { Op } = require('sequelize');
const { get, pick, omit } = require('lodash');
const { NODE_TYPE } = require('@constants/node');
const redisCacheService = require('@services/coreServices/redisCache.service');

/**
 * @swagger
 * /nodes/{workflowNodeId}:
 *   get:
 *     summary: Get a specific workflow node
 *     description: Retrieves a specific workflow node by its ID. The user must have access to the associated workflow.
 *     tags: [Workflow Nodes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowNodeId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The workflow node ID
 *         example: 1
 *     responses:
 *       200:
 *         description: Successfully retrieved workflow node
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, data]
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                   description: Indicates if the operation was successful
 *                 data:
 *                   $ref: '#/components/schemas/WorkflowNode'
 *                   description: The retrieved workflow node data
 *                 message:
 *                   type: string
 *                   example: "Node retrieved successfully"
 *                   description: Optional success message
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       403:
 *         description: Forbidden - User doesn't have access to this workflow node
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       404:
 *         description: Workflow node not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 */
const getNode = async (req, res) => {
  try {
    await req.workflowNode.reload({
      include: [
        {
          model: Node,
          attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
        },
        {
          model: ActionNodeConfig,
          attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
          include: [
            {
              model: UserEndpoint,
              attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
              include: [
                {
                  model: Endpoint,
                  attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
                },
              ],
            },
          ],
        },
        {
          model: DelayNodeConfig,
          attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
        },
        {
          model: Rule,
          attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
        },
      ],
    });
    return res.status(200).json({
      success: true,
      data: req.workflowNode,
      message: "Node retrieved successfully",
    });
  } catch (error) {
    console.error("Error in nodesController.getNode - ", error);
    return res
      .status(400)
      .json({ success: false, message: "Something went wrong!" });
  }
};

/**
 * @swagger
 * /nodes/{workflowNodeId}:
 *   put:
 *     summary: Update a workflow node
 *     description: Updates the configuration of a specific workflow node. The user must have edit access to the associated workflow.
 *     tags: [Workflow Nodes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowNodeId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The workflow node ID
 *         example: 1
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/apiSchemas/UpdateWorkflowNodeRequest'
 *           examples:
 *             retry_config_override:
 *               summary: Retry Configuration Override
 *               value:
 *                 overrideConfig:
 *                   retry:
 *                     maxAttempts: 5
 *                     backoffStrategy: "exponential"
 *                     baseDelayMs: 1000
 *                     maxDelayMs: 60000
 *                     jitter: true
 *             custom_config_override:
 *               summary: Custom Configuration Override
 *               value:
 *                 overrideConfig:
 *                   retry:
 *                     maxAttempts: 3
 *                     backoffStrategy: "linear"
 *                     baseDelayMs: 2000
 *                     maxDelayMs: 30000
 *                     jitter: false
 *     responses:
 *       200:
 *         description: Workflow node updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, data]
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                   description: Indicates if the operation was successful
 *                 data:
 *                   $ref: '#/components/schemas/WorkflowNode'
 *                   description: The updated workflow node data
 *                 message:
 *                   type: string
 *                   example: "Node updated successfully"
 *                   description: Optional success message
 *       400:
 *         description: Bad request - Invalid input data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       403:
 *         description: Forbidden - User doesn't have edit access to this workflow node
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       404:
 *         description: Workflow node not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 */
const updateNode = async (req, res) => {
  try {
    const { workflowNodeId } = req.params;
    const workflowNodeData = req.body;
    const existingWorkflowNode = req.workflowNode;

    await sequelize.transaction(async (transaction) => {
      const wnUpdate = pick(workflowNodeData, ["overrideConfig", "onErrorAction"]);
      if (Object.keys(wnUpdate).length > 0) {
        await WorkflowNode.update(wnUpdate, {
          where: { id: workflowNodeId },
          transaction,
        });
      }

      const nodeMetaUpdate = pick(workflowNodeData, ["name", "description"]);
      if (Object.keys(nodeMetaUpdate).length > 0) {
        await Node.update(nodeMetaUpdate, {
          where: { id: existingWorkflowNode.nodeId },
          transaction,
        });
      }

      if (workflowNodeData.data) {
        const nodeType = existingWorkflowNode.node.type;
        if (nodeType === NODE_TYPE.ACTION && workflowNodeData.data.endpoint) {
          const epData = workflowNodeData.data.endpoint;
          const actionConfig = await ActionNodeConfig.findOne({
            where: { workflowNodeId },
            include: [{ model: UserEndpoint }],
            transaction,
          });
          if (actionConfig && actionConfig.userEndpoint) {
            await Endpoint.update(
              omit(epData, ["headers", "body", "authConfig"]),
              { where: { id: actionConfig.userEndpoint.endpointId }, transaction }
            );
            await UserEndpoint.update(
              pick(epData, ["headers", "body", "authConfig"]),
              { where: { id: actionConfig.userEndpoint.id }, transaction }
            );
          }
        } else if (nodeType === NODE_TYPE.CONDITION) {
          if (Array.isArray(workflowNodeData.data.rules)) {
            const incomingRules = workflowNodeData.data.rules;
            const existingRules = await Rule.findAll({
              where: { workflowNodeId },
              transaction,
            });
            const incomingIds = new Set(
              incomingRules.filter((r) => r.id).map((r) => Number(r.id))
            );
            const removedIds = existingRules
              .filter((r) => !incomingIds.has(r.id))
              .map((r) => r.id);

            if (removedIds.length > 0) {
              await WorkflowNodeConnection.update(
                { ruleId: null },
                {
                  where: { sourceNodeId: workflowNodeId, ruleId: { [Op.in]: removedIds } },
                  transaction,
                }
              );
              await Rule.destroy({
                where: { id: { [Op.in]: removedIds }, workflowNodeId },
                transaction,
              });
            }

            for (const r of incomingRules) {
              if (r.id) {
                await Rule.update(
                  { label: r.label, expression: r.expression },
                  { where: { id: r.id, workflowNodeId }, transaction }
                );
              } else {
                await Rule.create(
                  { workflowNodeId, label: r.label, expression: r.expression },
                  { transaction }
                );
              }
            }
          } else {
            const rulePayload = pick(workflowNodeData.data, ["expression", "label"]);
            const existingRule = await Rule.findOne({
              where: { workflowNodeId },
              transaction,
            });
            if (existingRule) {
              await existingRule.update(rulePayload, { transaction });
            } else {
              await Rule.create(
                { workflowNodeId, ...rulePayload },
                { transaction }
              );
            }
          }
        } else if (nodeType === NODE_TYPE.DELAY) {
          const delayPayload = pick(workflowNodeData.data, ["duration", "unit"]);
          await DelayNodeConfig.update(delayPayload, {
            where: { workflowNodeId },
            transaction,
          });
        }
      }
    });

    await Promise.all([
      redisCacheService.delete(`nodeConfig:${workflowNodeId}`),
      redisCacheService.delete(`conditionRules:${workflowNodeId}`),
    ]);

    const updatedWorkflowNode = await WorkflowNode.findByPk(workflowNodeId, {
      attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
      include: [
        {
          model: Node,
          attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
        },
        {
          model: ActionNodeConfig,
          attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
          include: [
            {
              model: UserEndpoint,
              attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
              include: [
                {
                  model: Endpoint,
                  attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
                },
              ],
            },
          ],
        },
        {
          model: DelayNodeConfig,
          attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
        },
        {
          model: Rule,
          attributes: { exclude: ["createdAt", "updatedAt", "deletedAt"] },
        },
      ],
    });

    return res.status(200).json({
      success: true,
      data: updatedWorkflowNode,
      message: "Node updated successfully",
    });
  } catch (error) {
    console.error("Error in nodesController.updateNode - ", error);
    return res
      .status(400)
      .json({ success: false, message: "Something went wrong!" });
  }
};

/**
 * @swagger
 * /nodes/{workflowNodeId}:
 *   delete:
 *     summary: Delete a workflow node
 *     description: Deletes a specific workflow node from its associated workflow. The user must have edit access to the associated workflow, and that node shouldn't have any active connections and node must not be the start node.
 *     tags: [Workflow Nodes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowNodeId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The workflow node ID
 *         example: 1
 *     responses:
 *       200:
 *         description: Workflow node deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, data]
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                   description: Indicates if the operation was successful
 *                 data:
 *                   type: "null"
 *                   description: No data returned for delete operations
 *                   example: null
 *                 message:
 *                   type: string
 *                   example: "Node deleted successfully"
 *                   description: Optional success message
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       401:
 *         description: Unauthorized - Invalid or missing token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       403:
 *         description: Forbidden - User doesn't have edit access to this workflow node
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 *       404:
 *         description: Workflow node not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/apiSchemas/ErrorResponse'
 */
const deleteNode = async (req, res) => {
  try {
    const { workflowNodeId } = req.params;
    const { workflowNode } = req;
    await sequelize.transaction(async (transaction) => {
      const connectionsCount = await WorkflowNodeConnection.count({
        where: {
          [Op.or]: [
            { sourceNodeId: workflowNodeId },
            { destinationNodeId: workflowNodeId },
          ],
        },
        transaction,
      });
      if (connectionsCount > 0) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Node has active connections, disconnect them before removal.",
          });
      }
      if (workflowNode.isStart) {
        return res
          .status(400)
          .json({ success: false, message: "Cannot delete start node" });
      }
      await workflowNode.destroy({ transaction });
      return res.status(200).json({
        success: true,
        data: null,
        message: "Node deleted successfully",
      });
    });
  } catch (error) {
    console.error("Error in nodesController.deleteNode - ", error);
    return res
      .status(400)
      .json({ success: false, message: "Something went wrong!" });
  }
};

/**
 * @swagger
 * /nodes/{workflowNodeId}/position:
 *   patch:
 *     summary: Update a workflow node's canvas position
 *     description: Persists the x and y coordinates of a workflow node on the visual canvas.
 *     tags: [Workflow Nodes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowNodeId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The workflow node ID
 *         example: 1
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [x, y]
 *             properties:
 *               x:
 *                 type: number
 *                 example: 240
 *               y:
 *                 type: number
 *                 example: 160
 *     responses:
 *       200:
 *         description: Node position updated successfully
 *       400:
 *         description: Invalid position coordinates
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Workflow node not found
 */
const updateNodePosition = async (req, res) => {
  try {
    const { workflowNodeId } = req.params;
    const { x, y } = req.body || {};
    if (typeof x !== "number" || typeof y !== "number") {
      return res
        .status(400)
        .json({ success: false, message: "Invalid position coordinates" });
    }
    const [_, [updatedWorkflowNode]] = await WorkflowNode.update(
      { position: { x, y } },
      { where: { id: workflowNodeId }, returning: true }
    );
    return res.status(200).json({
      success: true,
      data: updatedWorkflowNode,
      message: "Node position updated successfully",
    });
  } catch (error) {
    console.error("Error in nodesController.updateNodePosition - ", error);
    return res
      .status(400)
      .json({ success: false, message: "Something went wrong!" });
  }
};

/**
 * @swagger
 * /nodes/{workflowNodeId}/start:
 *   patch:
 *     summary: Set a workflow node as the start node
 *     description: Promotes a workflow node to be the workflow's start node. Fails if the node has active incoming connections or if the workflow is currently running.
 *     tags: [Workflow Nodes]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: workflowNodeId
 *         required: true
 *         schema:
 *           type: integer
 *         description: The workflow node ID
 *         example: 2
 *     responses:
 *       200:
 *         description: Start node updated successfully
 *       400:
 *         description: Node has incoming connections or invalid request
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Workflow node not found
 *       409:
 *         description: Workflow is currently running
 */
const setStartNode = async (req, res) => {
  try {
    const { workflowNodeId } = req.params;
    const { workflowNode } = req;

    if (workflowNode.isStart) {
      return res.status(200).json({
        success: true,
        data: workflowNode,
        message: "Node is already the start node",
      });
    }

    await sequelize.transaction(async (transaction) => {
      const incomingConnectionsCount = await WorkflowNodeConnection.count({
        where: {
          destinationNodeId: workflowNodeId,
          isActive: true,
        },
        transaction,
      });

      if (incomingConnectionsCount > 0) {
        return res.status(400).json({
          success: false,
          message:
            "Node has incoming connections, disconnect them before setting it as start node.",
        });
      }

      await WorkflowNode.update(
        { isStart: false },
        {
          where: { workflowId: workflowNode.workflowId, isStart: true },
          transaction,
          hooks: false,
          allowStartTransfer: true,
        }
      );

      await WorkflowNode.update(
        { isStart: true },
        {
          where: { id: workflowNodeId },
          transaction,
        }
      );

      await workflowNode.reload({ transaction });

      return res.status(200).json({
        success: true,
        data: workflowNode,
        message: "Start node updated successfully",
      });
    });
  } catch (error) {
    console.error("Error in nodesController.setStartNode - ", error);
    return res
      .status(400)
      .json({ success: false, message: "Something went wrong!" });
  }
};

module.exports = {
  getNode,
  updateNode,
  updateNodePosition,
  setStartNode,
  deleteNode,
};
