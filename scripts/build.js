require("esbuild").buildSync({
  entryPoints: ["frontend/src/main.jsx"],
  bundle: true,
  outfile: "frontend/public/app.js",
  minify: true,
});
