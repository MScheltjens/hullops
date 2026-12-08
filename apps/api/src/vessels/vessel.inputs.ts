import { Field, Float, InputType } from "@nestjs/graphql";
import {
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
} from "class-validator";
import { IsImoNumber } from "./imo-number";
import { VESSEL_LIMITS } from "./vessel-limits";

@InputType()
export class CreateVesselInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(VESSEL_LIMITS.name)
  name: string;

  @Field(() => String, {
    nullable: true,
    description: '7 digits, without the "IMO" prefix',
  })
  @IsOptional()
  @IsImoNumber()
  imoNumber?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(VESSEL_LIMITS.vesselType)
  vesselType?: string;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsPositive()
  lengthM?: number;
}
