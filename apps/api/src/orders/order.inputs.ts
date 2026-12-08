import { ArgsType, Field, Float, ID, InputType, Int } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  OrderStatus,
  ProtectionKind,
  ProtectionMaterial,
  ServiceType,
} from '../graphql/enums';
import { ORDER_LIMITS } from './order-limits';

@InputType()
export class CleaningDetailsInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ORDER_LIMITS.method)
  method: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ORDER_LIMITS.surface)
  surface: string;
}

@InputType()
export class ProtectionDetailsInput {
  @Field(() => ProtectionKind)
  @IsEnum(ProtectionKind)
  kind: ProtectionKind;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ORDER_LIMITS.protectedItem)
  protectedItem?: string;

  @Field(() => [ProtectionMaterial], { defaultValue: [] })
  @IsArray()
  @ArrayUnique()
  @IsEnum(ProtectionMaterial, { each: true })
  materials: ProtectionMaterial[];

  @Field(() => String, { nullable: true, description: 'Coatings only' })
  @IsOptional()
  @IsString()
  @MaxLength(ORDER_LIMITS.coatingProduct)
  coatingProduct?: string;

  @Field(() => Int, { nullable: true, description: 'Coatings only' })
  @IsOptional()
  @IsInt()
  @IsPositive()
  layers?: number;

  @Field(() => Int, {
    nullable: true,
    description: 'Coatings only: target thickness in µm',
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  targetThicknessUm?: number;
}

/**
 * Rules that involve several fields (details must match serviceType,
 * start ≤ due, …) are checked in order-rules.ts.
 */
@InputType()
export class CreateOrderInput {
  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ORDER_LIMITS.title)
  title: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ORDER_LIMITS.description)
  description?: string;

  @Field(() => ServiceType)
  @IsEnum(ServiceType)
  serviceType: ServiceType;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ORDER_LIMITS.shipyard)
  shipyard: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ORDER_LIMITS.berth)
  berth?: string;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsPositive()
  areaSqm?: number;

  @Field()
  @IsDate()
  startDate: Date;

  @Field()
  @IsDate()
  dueDate: Date;

  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  vesselId: string;

  // Nested inputs need @ValidateNested and @Type, or their own rules are
  // skipped: @Type tells the validator which class to check them against.
  @Field(() => CleaningDetailsInput, {
    nullable: true,
    description: 'Required for cleaning orders',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => CleaningDetailsInput)
  cleaning?: CleaningDetailsInput;

  @Field(() => ProtectionDetailsInput, {
    nullable: true,
    description: 'Required for protection orders',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ProtectionDetailsInput)
  protection?: ProtectionDetailsInput;

  @Field(() => [ID], { defaultValue: [], description: 'Initial team' })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  teamIds: string[];
}

@InputType()
export class AddStatusUpdateInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @Field(() => OrderStatus, {
    description:
      'The new status: the current one (to add a note) or the next step',
  })
  @IsEnum(OrderStatus)
  status: OrderStatus;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(ORDER_LIMITS.statusNote)
  note?: string;

  // No @ArrayUnique/@ArrayMaxSize: validatePhotoKeys reports duplicates and
  // too many keys together with the other violations.
  @Field(() => [String], {
    defaultValue: [],
    description: 'Storage keys from requestPhotoUploads, once uploaded',
  })
  @IsArray()
  @IsString({ each: true })
  photoKeys?: string[];
}

@InputType()
export class AddOrderCommentInput {
  @Field(() => ID)
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @Field()
  @IsString()
  @IsNotEmpty()
  @MaxLength(ORDER_LIMITS.comment)
  text: string;

  @Field(() => String, {
    nullable: true,
    description:
      'Where it came from, e.g. "Hafenwerft Nord, J. Meyer, by mail"',
  })
  @IsOptional()
  @IsString()
  @MaxLength(ORDER_LIMITS.commentSource)
  source?: string;
}

/** Filters and paging for the `orders` query. */
@ArgsType()
export class OrdersArgs {
  @Field(() => OrderStatus, { nullable: true })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @Field(() => ServiceType, { nullable: true })
  @IsOptional()
  @IsEnum(ServiceType)
  serviceType?: ServiceType;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsString()
  vesselId?: string;

  @Field(() => Boolean, {
    nullable: true,
    description: 'true: only overdue orders; false: only orders on time',
  })
  @IsOptional()
  @IsBoolean()
  overdue?: boolean;

  @Field(() => Int, { defaultValue: 0 })
  @IsInt()
  @Min(0)
  skip: number;

  @Field(() => Int, { defaultValue: 50, description: 'At most 100' })
  @IsInt()
  @Min(1)
  @Max(ORDER_LIMITS.pageSize)
  take: number;
}
