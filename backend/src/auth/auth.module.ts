import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AuthController } from "./auth.controllr.js";
import { AuthService } from "./auth.service.js";
import { JwtAuthGuard, RolesGuard } from "./guard.js";

@Module({
    imports: [
        JwtModule.registerAsync({
            global: true,
            useFactory: () => ({
                secret: process.env.JWT_SECRET,
                signOptions: {expiresIn: '8h'}

            }),
        }),
    ],

    controllers: [AuthController],
    providers: [
        AuthService,

        //APP_GUARD = apply to every route, in the whole app, in this order.
        {provide: 'APP_GUARD',useClass:JwtAuthGuard},
        {provide: 'APP_GUARD',useClass:RolesGuard},


    ],
})

export class AuthModule{}