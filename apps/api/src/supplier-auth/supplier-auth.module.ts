import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { SupplierAuthService } from "./supplier-auth.service";
import {
  SupplierAuthController,
  SupplierMeController,
} from "./supplier-auth.controller";
import { SupplierJwtStrategy } from "./jwt.strategy";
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
          // The default; controller call sites override per-request.
          expiresIn: config.get<string>("SUPPLIER_JWT_TTL") ?? "12h",
        },
      }),
    }),
  ],
  providers: [SupplierAuthService, SupplierJwtStrategy],
  controllers: [SupplierAuthController, SupplierMeController],
  exports: [SupplierAuthService],
})
export class SupplierAuthModule {}
