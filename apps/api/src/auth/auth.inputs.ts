import { Field, InputType } from "@nestjs/graphql";
import { IsEmail, IsNotEmpty, IsString, MaxLength } from "class-validator";
import { USER_LIMITS } from "../users/user-limits";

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
