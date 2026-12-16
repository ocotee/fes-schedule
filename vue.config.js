const { defineConfig } = require("@vue/cli-service");
module.exports = defineConfig({
  transpileDependencies: true,
  // GitHub Pages 는 https://<계정>.github.io/fes-schedule/ 아래에서 열리므로 배포 빌드에서만 경로를 맞춘다.
  publicPath: process.env.NODE_ENV === "production" ? "/fes-schedule/" : "/",
});
