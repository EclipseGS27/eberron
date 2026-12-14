import { resolve } from "node:path";
export default {
  publicDir: resolve("../../assets"),
  server: { fs: { allow: [resolve("."), resolve("../../assets")] } },
};
