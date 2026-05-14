import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { CustomerAuthService } from "./customer-auth.service";
import {
  CustomerAuthController,
  CustomerMeController,
} from "./customer-auth.controller";
import { CustomerJwtStrategy } from "./jwt.strategy";
import { WhatsAppModule } from "../whatsapp/whatsapp.module";

@Module({
  imports: [
    PassportModule,
    WhatsAppModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        privateKey: config.getOrThrow<string>("JWT_PRIVATE_KEY").replace(/\\n/g, "\n"),
        publicKey: config.getOrThrow<string>("JWT_PUBLIC_KEY").replace(/\\n/g, "\n"),
        signOptions: {
          algorithm: "RS256",
          expiresIn: config.get<string>("CUSTOMER_JWT_TTL") ?? "30d",
        },
      }),
    }),
  ],
  providers: [CustomerAuthService, CustomerJwtStrategy],
  controllers: [CustomerAuthController, CustomerMeController],
  exports: [CustomerAuthService],
})
export class CustomerAuthModule {}
