import { Field, ID, InputType, ObjectType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ACCESS_TOKEN_LIMITS } from './access-token-limits';

/**
 * A personal access token as its owner sees it in the list: never the token
 * itself (the database doesn't have it), only what tells tokens apart.
 */
@ObjectType()
export class PersonalAccessToken {
  @Field(() => ID)
  id: string;

  @Field({ description: 'What you called it, e.g. "Claude on my laptop"' })
  name: string;

  @Field({ description: "The token's last four characters" })
  lastFour: string;

  @Field()
  createdAt: Date;

  @Field(() => Date, {
    nullable: true,
    description: 'When an AI client last used it; null if never',
  })
  lastUsedAt: Date | null;
}

@ObjectType()
export class CreatedPersonalAccessToken {
  @Field({
    description:
      'The token. Shown only now: copy it into your AI client\'s config as "Authorization: Bearer <token>". It works only for /mcp.',
  })
  token: string;

  @Field(() => PersonalAccessToken)
  accessToken: PersonalAccessToken;
}

@InputType()
export class CreatePersonalAccessTokenInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ACCESS_TOKEN_LIMITS.name)
  name: string;
}
