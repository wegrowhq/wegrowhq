import { Body, Controller, Get, Post, Query } from "@nestjs/common";
import { Public } from "../auth/decorators/public.decorator";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { JwtPayload } from "../auth/strategies/jwt.strategy";
import { AcceptOrganizationInviteDto } from "./dto/invite.dto";
import { OrgsService } from "./orgs.service";

@Controller("invites")
export class InvitesController {
  constructor(private readonly orgs: OrgsService) {}

  @Public()
  @Get("preview")
  preview(@Query("token") token: string) {
    return this.orgs.previewInvite(token ?? "");
  }

  @Post("accept")
  accept(
    @CurrentUser() user: JwtPayload,
    @Body() dto: AcceptOrganizationInviteDto,
  ) {
    return this.orgs.acceptInvite(user.sub, dto);
  }
}
