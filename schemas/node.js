const Joi = require("joi");
const { NODE_TYPE } = require("@constants/node");
const { BACKOFF_STRATEGY, TIME_UNIT } = require("@constants/common");
const { pickFields } = require("@utils/joiUtils");
const { endpointSchema } = require("./endpoint");

const retryConfigSchema = Joi.object().keys({
  maxAttempts: Joi.number(),
  backoffStrategy: Joi.string().valid(...Object.values(BACKOFF_STRATEGY)),
  baseDelayMs: Joi.number(),
  maxDelayMs: Joi.number(),
  jitter: Joi.boolean(),
});

const actionNodeConfigSchema = Joi.object()
  .keys({
    endpointId: Joi.number(),
    endpoint: endpointSchema,
    overrides: Joi.object(),
  })
  .or("endpointId", "endpoint");

const singleRuleSchema = Joi.object().keys({
  id: Joi.number().optional(),
  expression: Joi.object().required(),
  label: Joi.string().allow(""),
});

const conditionNodeConfigSchema = Joi.alternatives().try(
  singleRuleSchema,
  Joi.object().keys({
    rules: Joi.array().items(singleRuleSchema).min(1).required(),
  })
);

const delayNodeConfigSchema = Joi.object().keys({
  duration: Joi.number().required(),
  unit: Joi.string().valid(...Object.values(TIME_UNIT)),
});

const validationRules = {
  name: Joi.string(),
  description: Joi.string(),
  type: Joi.string().valid(...Object.values(NODE_TYPE)),
  overrideConfig: Joi.object().keys({
    retry: retryConfigSchema,
  }),
  position: Joi.object().keys({
    x: Joi.number().required(),
    y: Joi.number().required(),
  }),
};

const createWorkflowNodeSchema = Joi.object().keys({
  ...pickFields(validationRules, [], ["name", "type"]),
  data: Joi.alternatives().conditional("type", [
    {
      is: NODE_TYPE.ACTION,
      then: actionNodeConfigSchema.required(),
    },
    {
      is: NODE_TYPE.CONDITION,
      then: conditionNodeConfigSchema.required(),
    },
    {
      is: NODE_TYPE.DELAY,
      then: delayNodeConfigSchema.required(),
      otherwise: {},
    },
  ]),
});

const updateWorkflowNodeSchema = Joi.object().keys({
  name: validationRules.name,
  description: validationRules.description,
  onErrorAction: Joi.string().valid("continue", "stop", "retry"),
  overrideConfig: validationRules.overrideConfig,
  data: Joi.alternatives().try(
    actionNodeConfigSchema,
    conditionNodeConfigSchema,
    delayNodeConfigSchema
  ),
});

module.exports = {
  createWorkflowNodeSchema,
  updateWorkflowNodeSchema,
};
