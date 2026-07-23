import { ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AuthGuard } from "@nestjs/passport";
import type { Request } from "express";
import { ApiKeysService } from "../../api-keys/api-keys.service";
import { API_KEY_PREFIX } from "../../api-keys/api-key.constants";
import { AuthErrors } from "../auth.errors";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  constructor(
    private readonly reflector: Reflector,
    private readonly apiKeys: ApiKeysService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const bearer = this.extractBearer(request);

    if (bearer?.startsWith(API_KEY_PREFIX)) {
      const principal = await this.apiKeys.authenticate(bearer);
      if (!principal) {
        throw AuthErrors.unauthorized();
      }
      (request as Request & { user: unknown }).user = principal;
      return true;
    }

    const result = await super.canActivate(context);
    return result as boolean;
  }

  handleRequest<TUser>(err: Error | null, user: TUser): TUser {
    if (err || !user) {
      throw err ?? AuthErrors.unauthorized();
    }

    return user;
  }

  private extractBearer(request: Request): string | null {
    const header = request.headers.authorization;
    if (!header || typeof header !== "string") {
      return null;
    }

    const [scheme, token] = header.split(" ");
    if (scheme?.toLowerCase() !== "bearer" || !token) {
      return null;
    }

    return token.trim();
  }
}
