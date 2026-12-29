const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { execFile } = require("node:child_process");
const compile = require("node:util").promisify(execFile);
let built;
async function prepare() {
  const root = process.env.SystemRoot;
  const framework = path.join(
    root,
    "Microsoft.NET",
    "Framework64",
    "v4.0.30319",
  );

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "notenest-reader-"));
  process.once("exit", () => {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {}
  });
  const target = path.join(dir, "ReadIdentity.exe");
  const refs = [];
  refs.push(
    ...[
      "System.Runtime",
      "System.Runtime.WindowsRuntime",
      "System.Runtime.InteropServices.WindowsRuntime",
      "System.Threading.Tasks",
    ].map((x) => path.join(framework, x + ".dll")),
  );
  await compile(
    path.join(framework, "csc.exe"),
    [
      "/nologo",
      "/out:" + target,
      ...refs.map((r) => "/reference:" + r),
      path.join(__dirname, "ReadIdentity.cs"),
    ],
    { windowsHide: true, timeout: 12000 },
  );
  return target;
}
module.exports = () => (built ||= prepare());
