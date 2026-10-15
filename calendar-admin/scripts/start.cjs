process.env.BABEL_ENV = "development";
process.env.NODE_ENV = "development";
require("react-scripts/config/env");

const configPath = require.resolve("react-scripts/config/webpackDevServer.config");
const createConfig = require(configPath);

require.cache[configPath].exports = (...args) => {
  const config = createConfig(...args);
  // React Scripts already prints compilation status, errors and warnings.
  config.devMiddleware.stats = "none";
  return config;
};

require("react-scripts/scripts/start");
