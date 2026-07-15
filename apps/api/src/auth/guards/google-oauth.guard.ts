import { ExecutionContext, Injectable } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { AuthService } from "../auth.service";
import { AuthErrors } from "../auth.errors";

@Injectable()
export class GoogleOAuthGuard extends AuthGuard("google") {
  constructor(private readonly authService: AuthService) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    if (!this.authService.isGoogleOAuthEnabled()) {
      throw AuthErrors.oauthNotConfigured("Google");
    }

    return super.canActivate(context);
  }
}
