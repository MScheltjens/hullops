import { Args, ID, Mutation, Query, Resolver } from "@nestjs/graphql";
import { CurrentUser, type AuthUser } from "../auth/auth-context";
import { CreatePersonalAccessTokenInput } from "./access-token.inputs";
import {
  CreatedPersonalAccessToken,
  PersonalAccessToken,
} from "./access-token.model";
import { AccessTokensService } from "./access-tokens.service";

/**
 * Every role may create tokens: a token carries exactly its owner's rights,
 * and the MCP tools filter with the same rules as the web app.
 *
 * These operations live on GraphQL, which doesn't accept personal access
 * tokens (see AuthGuard). So a leaked token can't be used to create more
 * tokens or to revoke the owner's others.
 */
@Resolver(() => PersonalAccessToken)
export class AccessTokensResolver {
  constructor(private readonly accessTokens: AccessTokensService) {}

  @Query(() => [PersonalAccessToken], {
    description: "Your personal access tokens, newest first",
  })
  myAccessTokens(@CurrentUser() user: AuthUser) {
    return this.accessTokens.listMine(user.id);
  }

  @Mutation(() => CreatedPersonalAccessToken, {
    description: "Create a personal access token to connect an AI assistant",
  })
  createAccessToken(
    @CurrentUser() user: AuthUser,
    @Args("input") input: CreatePersonalAccessTokenInput,
  ) {
    return this.accessTokens.create(user.id, input.name);
  }

  @Mutation(() => ID, {
    description: "Revoke one of your tokens. Returns its id.",
  })
  revokeAccessToken(
    @CurrentUser() user: AuthUser,
    @Args("id", { type: () => ID }) id: string,
  ) {
    return this.accessTokens.revoke(user.id, id);
  }
}
