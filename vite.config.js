import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 8000,
    host: '0.0.0.0',
    allowedHosts: ['.monkeycode-ai.online'],
    proxy: {
      '/api/fund/nav': {
        target: 'https://api.fund.eastmoney.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/fund\/nav/, '/f10/lsjz'),
        headers: { Referer: 'https://fund.eastmoney.com/' }
      },
      '/api/market/flow': {
        target: 'https://push2.eastmoney.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/market\/flow/, '/api/qt/stock/fflow/kline/get'),
        headers: { Referer: 'https://data.eastmoney.com/' }
      },
      '/api/market/north': {
        target: 'https://push2.eastmoney.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/market\/north/, '/api/qt/kamt.kline/get'),
        headers: { Referer: 'https://data.eastmoney.com/' }
      },
      '/api/index': {
        target: 'https://push2.eastmoney.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/index/, '/api/qt/stock/get'),
        headers: { Referer: 'https://quote.eastmoney.com/' },
        agent: false
      }
    }
  }
})
