require("esbuild").buildSync({
  entryPoints: ["frontend/src/main.jsx"],
  bundle: true,
  define: { "process.env.NOTENEST_CATALOGUE": JSON.stringify("0") },
  outfile: "frontend/public/app.js",
  minify: true,
});
