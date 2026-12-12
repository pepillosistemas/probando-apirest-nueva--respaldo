module.exports = {
  apps: [
    {
      name: 'tu-compra-practica',
      script: 'node_modules/next/dist/bin/next',
      args: 'dev -p 3002 -H 0.0.0.0',
      cwd: __dirname,
      watch: false,
      windowsHide: true,
      env: {
        NODE_ENV: 'development',
      },
    },
  ],
};
