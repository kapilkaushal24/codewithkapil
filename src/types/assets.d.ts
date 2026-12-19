// Lets TypeScript accept stylesheet imports such as `import "./globals.css"`
// (newer TypeScript versions report them as errors when nothing declares them).
declare module "*.css";
