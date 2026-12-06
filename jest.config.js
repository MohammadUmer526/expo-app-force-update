/** @type {import("jest").Config} **/
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  // Only look at the source, and only run *.test.ts files inside __tests__ folders
  roots: ["<rootDir>/src"],
  testMatch: ["**/__tests__/**/*.test.ts"],
  // Never run compiled copies of the tests
  testPathIgnorePatterns: ["/node_modules/", "/dist/"],
};
