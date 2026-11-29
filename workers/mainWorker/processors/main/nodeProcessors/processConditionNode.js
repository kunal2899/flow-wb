const { evaluateLogicWithJsonPath } = require("@utils/jsonPathLogic");
const redisCacheService = require("@services/coreServices/redisCache.service");
const { isNil } = require("lodash");

const processConditionNode = async (workflowNode, globalContext) => {
  try {
    const { id: workflowNodeId } = workflowNode;
    console.log("Processing condition node", { workflowNodeId });
    const cacheKey = `conditionRules:${workflowNodeId}`;
    let rules = await redisCacheService.get(cacheKey);
    const isValidCachedRules =
      Array.isArray(rules) &&
      rules.every((r) => r && typeof r === "object" && "expression" in r);
    if (!isValidCachedRules) {
      rules = await Rule.scope("plain").findAll({
        where: { workflowNodeId },
        attributes: ["id", "expression", "label"],
      });
      await redisCacheService.set(cacheKey, rules, 60 * 60 * 24);
    }
    const eligibleRuleIds = rules
      .filter((rule) => {
        try {
          return evaluateLogicWithJsonPath(
            rule.expression,
            globalContext,
            workflowNode
          );
        } catch (error) {
          console.warn(
            `Rule evaluation failed for rule ${rule.id}:`,
            error.message
          );
          return false;
        }
      })
      .map((rule) => rule.id);
    // If no eligible rules, return null to select the default node
    if (eligibleRuleIds.length === 0) return null;
    console.log("Eligible rule IDs", { eligibleRuleIds });
    console.log("Condition node processed successfully", { workflowNodeId });
    return eligibleRuleIds;
  } catch (error) {
    console.error("Error in nodeProcessors.processConditionNode - ", error);
    throw error;
  }
};

module.exports = processConditionNode;
