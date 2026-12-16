const { defineConfig } = require("@vue/cli-service");
module.exports = defineConfig({
  transpileDependencies: true,
  // GitHub Pages 는 https://<계정>.github.io/fes-schedule/ 아래에서 열리므로 배포 빌드에서만 경로를 맞춘다.
  publicPath: process.env.NODE_ENV === "production" ? "/fes-schedule/" : "/",
  // 소스맵(.map)은 공개 사이트에 올리지 않는다. (용량이 크고 원본 코드가 그대로 드러남)
  productionSourceMap: false,
});
