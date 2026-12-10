import { Roles as Role } from "../db/schema.js";
import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";

export interface AuthUser{
    id : string;
    email : string;
    name : string;
    roles : Role[];
}

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext):AuthUser=> ctx.switchToHttp().getRequest().user,
);