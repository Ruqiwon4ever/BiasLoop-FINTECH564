const {defineConfig}=require('@playwright/test');
const path=require('node:path');
module.exports=defineConfig({
  testDir:__dirname, testMatch:'copy-flow.spec.cjs', workers:1, timeout:90000,
  use:{baseURL:'http://127.0.0.1:4173',browserName:'chromium'},
  webServer:{command:'node scripts/serve.cjs',cwd:path.resolve(__dirname,'..'),url:'http://127.0.0.1:4173',reuseExistingServer:false}
});
