// 雨夜便利店 · PM2 进程配置
// 用法（项目根目录）：
//   npm i -g pm2
//   pm2 start deploy/ecosystem.config.cjs
//   pm2 save && pm2 startup
// 注意：房间状态保存在进程内存中，必须保持 instances: 1（fork 模式），不要开 cluster。

const path = require('node:path');

module.exports = {
  apps: [
    {
      name: 'rainy-night',
      cwd: path.resolve(__dirname, '..'),
      script: 'server/index.js',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '320M',
      min_uptime: '10s',
      max_restarts: 20,
      restart_delay: 2000,
      kill_timeout: 8000,
      node_args: '--max-old-space-size=384',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
        HOST: '127.0.0.1',
        MAX_PLAYERS: 120,
        MAX_CONN_PER_IP: 8,
        TRUST_PROXY: 1,
      },
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
};
