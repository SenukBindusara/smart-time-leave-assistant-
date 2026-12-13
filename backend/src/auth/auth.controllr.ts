import { Body, Controller, Get, HttpCode, Post } from "@nestjs/common";
import { z } from "zod"
import { AuthService } from "./auth.service.js";
import { CurrentUser, Public } from "./decorators.js";
import type { AuthUser } from "./decorators.js";

// The brower send the ID token it got from the Microsoft 
const microsoftLoginSchema = z.object({idToken: z.string().min(20)});


@Controller()
export class AuthController{
    constructor(private readonly auth: AuthService){}
    
    @Public()
    @Post('auth/microsoft')
    @HttpCode(200)

    login(@Body({ schema: microsoftLoginSchema}) body: z.infer<typeof microsoftLoginSchema>){
        return this.auth.loginWithMicrosoft(body.idToken);
    }

    @Get('me')
    me(@CurrentUser() user: AuthUser){
        return this.auth.me(user.id);
    }
}