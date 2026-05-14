import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";
import { JwtStrategy } from "./jwt.strategy";
import { TwoFaService } from "./two-fa.service";
import { PasswordResetService } from "./password-reset.service";
import { OperatorChannelModule } from "../notifications/operator-channel.module";

@Module({
  imports: [
    PassportModule,
    OperatorChannelModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        privateKey: config.getOrThrow<string>("JWT_PRIVATE_KEY").replace(/\\n/g, "\n"),
        publicKey: config.getOrThrow<string>("JWT_PUBLIC_KEY").replace(/\\n/g, "\n"),
        signOptions: {
          algorithm: "RS256",
          expiresIn: config.get<string>("JWT_ACCESS_TTL") ?? "15m",
        },
      }),
    }),
  ],
  providers: [AuthService, JwtStrategy, TwoFaService, PasswordResetService],
  controllers: [AuthController],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
