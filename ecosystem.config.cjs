module.exports = {
  apps: [{
    name: 'crm-backend',
    script: './server/index.js',
    cwd: '/var/www/cri12/CRI12',
    interpreter: 'node',
    node_args: '--experimental-vm-modules',
    instances: 1,
    autorestart: true,
    watch: false,
    max_restarts: 10,
    restart_delay: 3000,
    min_uptime: '5s',
    env: {
      NODE_ENV: 'production',
      PORT: 3001
    }
  }]
};
