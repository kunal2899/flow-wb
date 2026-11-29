const { Op } = require("sequelize");
const { WORKFLOW_EXECUTION_STATUS } = require("@constants/workflowExecution");

const ACTIVE_EXECUTION_STATUSES = [
  WORKFLOW_EXECUTION_STATUS.QUEUED,
  WORKFLOW_EXECUTION_STATUS.RUNNING,
  WORKFLOW_EXECUTION_STATUS.PENDING,
  WORKFLOW_EXECUTION_STATUS.PAUSED,
];

/**
 * Blocks workflow, node, and connection mutations while any execution of the workflow is active.
 */
const checkWorkflowIdle = async (req, res, next) => {
  try {
    const workflowId =
      req.workflowNode?.workflowId ??
      req.userWorkflow?.workflow?.id ??
      req.params.workflowId;

    if (!workflowId) {
      return res.status(400).json({
        success: false,
        message: "Unable to verify workflow execution state",
      });
    }

    const activeExecution = await WorkflowExecution.findOne({
      where: {
        status: { [Op.in]: ACTIVE_EXECUTION_STATUSES },
      },
      include: [
        {
          model: UserWorkflow,
          where: { workflowId },
          attributes: ["id"],
          required: true,
        },
      ],
      attributes: ["id", "status"],
    });

    if (activeExecution) {
      return res.status(409).json({
        success: false,
        message: `Workflow is currently ${activeExecution.status}. Configuration changes are allowed only when idle.`,
      });
    }

    next();
  } catch (error) {
    console.error("Error in middlewares.checkWorkflowIdle - ", error);
    return res
      .status(400)
      .json({ success: false, message: "Something went wrong!" });
  }
};

module.exports = checkWorkflowIdle;
