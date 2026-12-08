import { Field, InputType } from '@nestjs/graphql';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ACCESS_TOKEN_LIMITS } from './access-token-limits';

@InputType()
export class CreatePersonalAccessTokenInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ACCESS_TOKEN_LIMITS.name)
  name: string;
}
