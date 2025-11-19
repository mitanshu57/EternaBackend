import { start } from './server';

start().catch((err) => {
  console.error('Server failed to start', err);
  process.exit(1);
});
