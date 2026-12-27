const { Sequelize } = require('sequelize');
const dotenv = require("dotenv");
const envConfigs = require("./config.json");
const initModelDefaultConfig = require('../services/coreServices/initModelDefaultConfig');
const { has } = require('lodash');

dotenv.config({ path: ".env", quiet: true});
const currEnvironment = process.env.NODE_ENV || "development";

if (currEnvironment === "test") {
  dotenv.config({ path: ".env.test", quiet: true });
}

let { [currEnvironment]: config } = envConfigs;

config = Object.entries(config).reduce((configValues, [key, envKey]) => {
  if (has(process.env, envKey)) {
    configValues[key] = process.env[envKey];
  }
  return configValues;
}, {});

const { dbUrl, host, database, port, user, password } = config;

// Provide default values if environment variables are missing
const dbHost = host || 'localhost';
const dbUser = user || 'postgres';
const dbPassword = password || '';
const dbName = database || 'flow_wb';
const dbPort = port || '5432';

let connectionString =
  dbUrl || `postgres://${dbUser}:${dbPassword}@${dbHost}:${dbPort}/${dbName}`;

// Validate the connection string
if (!dbUrl && (!dbUser || !dbHost || !dbName)) {
  throw new Error('Database configuration is incomplete. Please check your environment variables.');
}

const sequelizeConfig = {
  dialect: 'postgres'
};

if (currEnvironment === 'production') {
  sequelizeConfig.dialectOptions = {
    ssl: {
      require: true,
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
    },
  };
} else if (currEnvironment === 'local') {
  try {
    const parsedUrl = new URL(connectionString);
    const sslMode = parsedUrl.searchParams.get('sslmode');
    if (sslMode && sslMode !== 'disable') {
      parsedUrl.searchParams.delete('sslmode');
      connectionString = parsedUrl.toString();
      sequelizeConfig.dialectOptions = {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
      };
    }
  } catch {
    // Ignore URL parse errors for non-standard connection strings
  }
}
sequelizeConfig.logging = false;

const sequelize = new Sequelize(connectionString, sequelizeConfig);

initModelDefaultConfig();

module.exports = sequelize;
