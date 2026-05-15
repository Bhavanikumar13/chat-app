import 'dotenv/config';

import { connectDB } from './config/database';
import { server } from './app';
import { initializeSocket } from './socket/index';

const PORT = Number(process.env.PORT) || 4000;

async function bootstrap(): Promise<void> {
  await connectDB();

  // Initialize Socket.IO
  initializeSocket(server);

  server.listen(PORT, () => {
    console.log(
      `Server running on port ${PORT} in ${process.env.NODE_ENV ?? 'development'} mode`,
    );
  });
}

bootstrap().catch((err: unknown) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
