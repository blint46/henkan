import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  srcDir: "src",
  webExt: {
    startUrls: ["https://en.wikipedia.org/wiki/International_System_of_Units"],
  },
});
