import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { Inject } from "@nestjs/common";
import type { AppEnv } from "../config/env";
import { APP_ENV } from "../config/config.module";
import { AuthService, isTwoFactorChallenge } from "./auth.service";
import { CurrentUser } from "./decorators/current-user.decorator";
import { Public } from "./decorators/public.decorator";
import {
  ForgotPasswordDto,
  LoginDto,
  ResendVerificationDto,
  ResetPasswordDto,
  SignupDto,
  TwoFactorCodeDto,
  UpdateProfileDto,
  ChangePasswordDto,
  VerifyEmailDto,
  VerifyTwoFactorLoginDto,
} from "./dto/auth.dto";
import { GoogleOAuthGuard } from "./guards/google-oauth.guard";
import type { OAuthProfile } from "./oauth.types";
import type { JwtPayload } from "./strategies/jwt.strategy";
import { TwoFactorService } from "./two-factor.service";

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly twoFactor: TwoFactorService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  @Public()
  @Post("signup")
  async signup(
    @Body() dto: SignupDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.signup(dto, this.getSessionMeta(req));
    this.setRefreshCookie(res, result.refreshToken);

    return {
      accessToken: result.accessToken,
      user: result.user,
      ...(result.verificationToken
        ? { verificationToken: result.verificationToken }
        : {}),
    };
  }

  @Public()
  @Post("login")
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, this.getSessionMeta(req));

    if (isTwoFactorChallenge(result)) {
      return result;
    }

    this.setRefreshCookie(res, result.refreshToken);

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post("2fa/verify-login")
  async verifyTwoFactorLogin(
    @Body() dto: VerifyTwoFactorLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.completeTwoFactorLogin(
      dto,
      this.getSessionMeta(req),
    );
    this.setRefreshCookie(res, result.refreshToken);

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Get("google")
  @UseGuards(GoogleOAuthGuard)
  googleAuth() {
    // Passport redirects to Google.
  }

  @Public()
  @Get("google/callback")
  @UseGuards(GoogleOAuthGuard)
  async googleCallback(
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    const profile = req.user as OAuthProfile | undefined;
    if (!profile?.email) {
      res.redirect(
        `${this.env.WEB_ORIGIN}/login?oauth_error=${encodeURIComponent("Google sign-in failed")}`,
      );
      return;
    }

    try {
      const result = await this.authService.loginWithOAuth(
        profile,
        this.getSessionMeta(req),
      );

      if (isTwoFactorChallenge(result)) {
        res.redirect(
          `${this.env.WEB_ORIGIN}/login?two_factor_token=${encodeURIComponent(result.twoFactorToken)}`,
        );
        return;
      }

      this.setRefreshCookie(res, result.refreshToken);
      res.redirect(`${this.env.WEB_ORIGIN}/auth/oauth/callback`);
    } catch {
      res.redirect(
        `${this.env.WEB_ORIGIN}/login?oauth_error=${encodeURIComponent("Google sign-in failed")}`,
      );
    }
  }

  @Public()
  @Post("refresh")
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.[this.env.REFRESH_COOKIE_NAME] as
      | string
      | undefined;

    if (!refreshToken) {
      this.clearRefreshCookie(res);
      return { accessToken: null, user: null };
    }

    const result = await this.authService.refresh(
      refreshToken,
      this.getSessionMeta(req),
    );
    this.setRefreshCookie(res, result.refreshToken);

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @HttpCode(204)
  @Post("logout")
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.[this.env.REFRESH_COOKIE_NAME] as
      | string
      | undefined;

    if (refreshToken) {
      await this.authService.logout(refreshToken);
    }

    this.clearRefreshCookie(res);
  }

  @HttpCode(204)
  @Post("logout-all")
  async logoutAll(
    @CurrentUser() user: JwtPayload,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.logoutAll(user.sub);
    this.clearRefreshCookie(res);
  }

  @Get("me")
  getMe(@CurrentUser() user: JwtPayload) {
    return this.authService.getProfile(user.sub);
  }

  @Patch("me")
  updateMe(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.authService.updateProfile(user.sub, dto);
  }

  @Post("me/change-password")
  changePassword(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
  ) {
    const refreshToken = req.cookies?.[this.env.REFRESH_COOKIE_NAME] as
      | string
      | undefined;

    return this.authService.changePassword(user.sub, dto, refreshToken);
  }

  @Public()
  @Post("forgot-password")
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Public()
  @HttpCode(204)
  @Post("reset-password")
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.authService.resetPassword(dto);
  }

  @Public()
  @Post("verify-email")
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto);
  }

  /** Public resend by email — does not reveal whether the account exists. */
  @Public()
  @Post("resend-verification")
  resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendVerification(dto);
  }

  /** Authenticated resend for the signed-in user. */
  @Post("me/resend-verification")
  resendVerificationForMe(@CurrentUser() user: JwtPayload) {
    return this.authService.resendVerificationForUser(user.sub);
  }

  @Post("2fa/setup")
  setupTwoFactor(@CurrentUser() user: JwtPayload) {
    return this.twoFactor.beginSetup(user.sub);
  }

  @Post("2fa/enable")
  enableTwoFactor(
    @CurrentUser() user: JwtPayload,
    @Body() dto: TwoFactorCodeDto,
  ) {
    return this.twoFactor.enable(user.sub, dto.code);
  }

  @Post("2fa/disable")
  disableTwoFactor(
    @CurrentUser() user: JwtPayload,
    @Body() dto: TwoFactorCodeDto,
  ) {
    return this.twoFactor.disable(user.sub, dto.code);
  }

  @Post("2fa/recovery-codes")
  regenerateRecoveryCodes(
    @CurrentUser() user: JwtPayload,
    @Body() dto: TwoFactorCodeDto,
  ) {
    return this.twoFactor.regenerateRecoveryCodes(user.sub, dto.code);
  }

  private getSessionMeta(req: Request) {
    return {
      userAgent: req.headers["user-agent"],
      ipAddress: req.ip,
    };
  }

  private setRefreshCookie(res: Response, refreshToken: string) {
    res.cookie(this.env.REFRESH_COOKIE_NAME, refreshToken, {
      httpOnly: true,
      secure: this.env.COOKIE_SECURE,
      sameSite: "lax",
      path: "/auth",
      maxAge: this.env.JWT_REFRESH_TTL_SECONDS * 1000,
    });
  }

  private clearRefreshCookie(res: Response) {
    res.clearCookie(this.env.REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: this.env.COOKIE_SECURE,
      sameSite: "lax",
      path: "/auth",
    });
  }
}
