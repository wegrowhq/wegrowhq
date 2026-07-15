import { SetMetadata } from "@nestjs/common";
import type { Permission } from "@wegrowhq/types";

export const PERMISSIONS_KEY = "wegrowhq:permissions";

/** Require org-scoped permissions. Enforcement completes in Phase 2 with org membership. */
export const RequirePermissions = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
