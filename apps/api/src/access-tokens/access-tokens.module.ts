import { Module } from "@nestjs/common";
import { AccessTokensResolver } from "./access-tokens.resolver";
import { AccessTokensService } from "./access-tokens.service";

@Module({
  providers: [AccessTokensResolver, AccessTokensService],
})
export class AccessTokensModule {}
