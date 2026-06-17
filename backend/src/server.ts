import express from 'express';
import { config } from './config.js';
import { planRouter } from './routes/plan.js';
import { coverageRouter } from './routes/coverage.js';

const app = express();

app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', env: config.nodeEnv });
});

app.use('/api', planRouter);
app.use('/api', coverageRouter);

app.listen(config.port, () => {
  console.log(`Trace backend listening on http://localhost:${config.port}`);
  console.log(`  GET  /health`);
  console.log(`  POST /api/plan`);
  console.log(`  GET  /api/coverage`);
});
