import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { AuthService } from './auth.service';

export class AuthController extends BaseController {
  constructor(
    private readonly service: AuthService,
    private readonly isProduction: boolean,
  ) {
    super();
  }

  private setAuthCookies(
    res: Response,
    accessToken: string,
    refreshToken: string,
    refreshExpiresAt: Date,
  ): void {
    res.cookie(AuthMiddleware.ACCESS_COOKIE, accessToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60 * 1000,
    });
    res.cookie(AuthMiddleware.REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      secure: this.isProduction,
      sameSite: 'lax',
      path: '/',
      expires: refreshExpiresAt,
    });
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie(AuthMiddleware.ACCESS_COOKIE, { path: '/' });
    res.clearCookie(AuthMiddleware.REFRESH_COOKIE, { path: '/' });
  }

  login = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.login({
      ...req.body,
      userAgent: req.get('user-agent') ?? null,
      ip: req.ip ?? null,
    });
    this.setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshExpiresAt);
    this.ok(res, { user: result.user });
  });

  refresh = this.handle(async (req: Request, res: Response) => {
    const rawRefreshToken = req.cookies?.[AuthMiddleware.REFRESH_COOKIE] as string | undefined;
    const result = await this.service.refresh({
      rawRefreshToken,
      userAgent: req.get('user-agent') ?? null,
      ip: req.ip ?? null,
    });
    this.setAuthCookies(res, result.accessToken, result.refreshToken, result.refreshExpiresAt);
    this.ok(res, { user: result.user });
  });

  logout = this.handle(async (req: Request, res: Response) => {
    const rawRefreshToken = req.cookies?.[AuthMiddleware.REFRESH_COOKIE] as string | undefined;
    await this.service.logout(rawRefreshToken);
    this.clearAuthCookies(res);
    this.ok(res, { loggedOut: true });
  });

  me = this.handle(async (req: Request, res: Response) => {
    const user = await this.service.me(req.user!.id);
    this.ok(res, { user });
  });

  register = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.register({
      ...req.body,
      ip: req.ip ?? null,
    });
    this.created(res, result);
  });

  forgotPassword = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.forgotPassword(req.body.email);
    this.ok(res, result);
  });

  resetPassword = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.resetPassword(req.body.token, req.body.password);
    this.ok(res, result);
  });

  changePassword = this.handle(async (req: Request, res: Response) => {
    const rawRefreshToken = req.cookies?.[AuthMiddleware.REFRESH_COOKIE] as string | undefined;
    const result = await this.service.changePassword(
      req.user!.id,
      req.body.currentPassword,
      req.body.newPassword,
      rawRefreshToken,
    );
    this.ok(res, result);
  });

  publicOptions = this.handle(async (_req: Request, res: Response) => {
    const data = await this.service.getPublicOptions();
    this.ok(res, data);
  });
}
