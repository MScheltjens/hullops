import { Field, InputType, ObjectType } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { User } from '../users/user.model';
import { USER_LIMITS } from '../users/user-limits';

@InputType()
export class LoginInput {
  @Field()
  @IsEmail()
  @MaxLength(USER_LIMITS.email)
  email: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  // Long enough for any real password, short enough that nobody can make
  // the server hash megabytes of input.
  @MaxLength(USER_LIMITS.passwordMax)
  password: string;
}

@ObjectType()
export class AuthPayload {
  @Field({
    description:
      'Send as "Authorization: Bearer <accessToken>" with every request',
  })
  accessToken: string;

  @Field({ description: 'After this moment, log in again' })
  expiresAt: Date;

  @Field(() => User)
  user: User;
}

@ObjectType({
  description:
    'A cookie session for browser apps: the token is in an httpOnly cookie, never in this answer',
})
export class SessionPayload {
  @Field({ description: 'After this moment, log in again' })
  expiresAt: Date;

  @Field(() => User)
  user: User;
}
