/**
 * Visual E2E CLI config for release / pub of @visual-e2e/cli itself.
 */
module.exports = {
  allowBranch: ["master"],
  bumpFiles: ["package.json", "package-lock.json"],
  tagPrefix: "v",
  releasePrefix: "release-v",
  changelog: false,
  hooks: {
    postpublish: "npm publish",
  },
};
