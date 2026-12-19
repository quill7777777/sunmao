module.exports = !process.browser
  ? require("../dist/three-node.cjs")
  : require("three");
