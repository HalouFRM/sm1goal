import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import exercisesRouter from './routes/exercises';
import statisticsRouter from './routes/statistics';
import adminRouter from './routes/admin';
import authRouter from './routes/auth';
import usersRouter from './routes/users';
import workoutsRouter from './routes/workouts';
import mealsRouter from './routes/meals';
import productsRouter from './routes/products';
import connectionsRouter from './routes/connections';
import { errorHandler } from './middleware/errorHandler';

dotenv.config();
const app = express();
const allowedOrigins = (
  process.env.CORS_ORIGINS || process.env.CORS_ORIGIN ||
  'https://sm1goal.onrender.com,http://localhost:5173,http://localhost:4173,http://localhost:5174'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/statistics', statisticsRouter);
app.use('/api/exercises', exercisesRouter);
app.use('/api/admin', adminRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/workouts', workoutsRouter);
app.use('/api/meals', mealsRouter);
app.use('/api/products', productsRouter);
app.use('/api/connections', connectionsRouter);

app.use(errorHandler);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Sm1Goal Backend running on http://localhost:${PORT}`);
});
