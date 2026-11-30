import { App } from './app';
import { Container } from './container';

async function bootstrap() {
  const container = new Container();
  await container.prismaProvider.connect();
  const app = new App(container);
  app.listen();
}

bootstrap().catch((err) => {
  console.error('Failed to start backend server:', err);
  process.exit(1);
});
