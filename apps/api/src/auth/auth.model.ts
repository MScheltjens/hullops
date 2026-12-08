import { Field, ObjectType } from "@nestjs/graphql";
import { User } from "../users/user.model";

@ObjectType()
export class AuthPayload {
  @Field({
    description:
      'Send as "Authorization: Bearer <accessToken>" with every request',
  })
  accessToken: string;

  @Field({ description: "After this moment, log in again" })
  expiresAt: Date;

  @Field(() => User)
  user: User;
}

@ObjectType({
  description:
    "A cookie session for browser apps: the token is in an httpOnly cookie, never in this answer",
})
export class SessionPayload {
  @Field({ description: "After this moment, log in again" })
  expiresAt: Date;

  @Field(() => User)
  user: User;
}
