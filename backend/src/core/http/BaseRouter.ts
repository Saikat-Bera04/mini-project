import { Router, type RequestHandler } from 'express';

export abstract class BaseRouter {
  private readonly _router: Router;
  private registered = false;

  constructor() {
    this._router = Router();
  }

  get router(): Router {
    if (!this.registered) {
      this.registered = true;
      this.register(this._router);
    }
    return this._router;
  }

  protected abstract register(router: Router): void;

  protected get(path: string, ...handlers: RequestHandler[]): void {
    this._router.get(path, ...handlers);
  }

  protected post(path: string, ...handlers: RequestHandler[]): void {
    this._router.post(path, ...handlers);
  }

  protected put(path: string, ...handlers: RequestHandler[]): void {
    this._router.put(path, ...handlers);
  }

  protected patch(path: string, ...handlers: RequestHandler[]): void {
    this._router.patch(path, ...handlers);
  }

  protected delete(path: string, ...handlers: RequestHandler[]): void {
    this._router.delete(path, ...handlers);
  }
}
