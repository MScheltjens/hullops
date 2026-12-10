import {
  Args,
  ID,
  Info,
  Int,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from "@nestjs/graphql";
import type { GraphQLResolveInfo } from "graphql";
import {
  CurrentUser,
  Roles,
  WORK_ROLES,
  type AuthUser,
} from "../auth/auth-context";
import { User } from "../users/user.model";
import {
  AddOrderCommentInput,
  AddStatusUpdateInput,
  CreateOrderInput,
  OrderFilterArgs,
  OrdersArgs,
} from "./order.inputs";
import { Order, OrderComment, StatusUpdate } from "./order.model";
import { canUpdateOrder, isOverdue } from "./order-rules";
import { orderIncludeFor, requestedFields } from "./order-selection";
import { OrdersService, type LoadedOrder } from "./orders.service";

@Resolver(() => Order)
export class OrdersResolver {
  constructor(private readonly ordersService: OrdersService) {}

  @Roles(...WORK_ROLES)
  @Query(() => [Order], {
    description:
      "Without `sort`: open orders first, soonest due date first; then done orders, latest first",
  })
  orders(
    @Args() args: OrdersArgs,
    @CurrentUser() user: AuthUser,
    @Info() info: GraphQLResolveInfo,
  ) {
    // Load only the relations the query asks for; see order-selection.ts.
    const include = orderIncludeFor(requestedFields(info));
    return this.ordersService.findAll(args, user, new Date(), include);
  }

  /**
   * A separate query rather than a connection type ({ items, totalCount }):
   * `orders` keeps returning a plain list, so existing clients don't change,
   * and a client that pages asks for both in one document (one request).
   */
  @Roles(...WORK_ROLES)
  @Query(() => Int, {
    description:
      "How many orders `orders` lists with the same filters, over all pages",
  })
  ordersCount(@Args() args: OrderFilterArgs, @CurrentUser() user: AuthUser) {
    return this.ordersService.count(args, user);
  }

  @Roles(...WORK_ROLES)
  // Returns null rather than an error when the id is unknown.
  @Query(() => Order, { nullable: true })
  order(
    @Args("id", { type: () => ID }) id: string,
    @CurrentUser() user: AuthUser,
    @Info() info: GraphQLResolveInfo,
  ) {
    return this.ordersService.findOne(
      id,
      user,
      new Date(),
      orderIncludeFor(requestedFields(info)),
    );
  }

  @Roles("PROJECT_LEAD")
  @Mutation(() => Order)
  createOrder(
    @Args("input") input: CreateOrderInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ordersService.create(input, user);
  }

  @Mutation(() => Order, {
    description: "Add a note, or move the order one step forward",
  })
  addStatusUpdate(
    @Args("input") input: AddStatusUpdateInput,
    @CurrentUser() user: AuthUser,
  ) {
    // Who may update is checked in the service: it depends on the order's team.
    return this.ordersService.addStatusUpdate(input, user);
  }

  @Roles("PROJECT_LEAD")
  @Mutation(() => Order, {
    description:
      "Add information from the shipyard that has no field of its own",
  })
  addOrderComment(
    @Args("input") input: AddOrderCommentInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ordersService.addComment(input, user);
  }

  @Roles("PROJECT_LEAD", "TEAM_LEAD")
  @Mutation(() => Order, {
    description:
      "Add someone to the order's team. A team lead can do this on his own vessels, for workers planned there this week or next week.",
  })
  assignTeamMember(
    @Args("orderId", { type: () => ID }) orderId: string,
    @Args("userId", { type: () => ID }) userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ordersService.assignTeamMember(orderId, userId, user);
  }

  @Roles("PROJECT_LEAD", "TEAM_LEAD")
  @Mutation(() => Order, {
    description:
      "Remove someone from the order's team. A team lead can do this on his own vessels.",
  })
  removeTeamMember(
    @Args("orderId", { type: () => ID }) orderId: string,
    @Args("userId", { type: () => ID }) userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.ordersService.removeTeamMember(orderId, userId, user);
  }

  // The fields below aren't columns on the order; they're derived from the
  // loaded record (see ORDER_INCLUDE), so they cost no extra queries.

  @ResolveField(() => [User], { description: "People working on the order" })
  team(@Parent() order: LoadedOrder) {
    return loaded(order.assignments, "team").map(
      (assignment) => assignment.user,
    );
  }

  @ResolveField(() => [StatusUpdate], { description: "Oldest first" })
  history(@Parent() order: LoadedOrder) {
    return loaded(order.statusUpdates, "history");
  }

  @ResolveField(() => [OrderComment], { description: "Oldest first" })
  comments(@Parent() order: LoadedOrder) {
    return loaded(order.comments, "comments");
  }

  @ResolveField(() => Int, {
    description:
      "Number of comments, so lists can show it without loading them",
  })
  commentCount(@Parent() order: LoadedOrder) {
    // Counted by the database when only the number was asked for; otherwise
    // the comments are loaded anyway and can be counted here.
    return (
      order.comments?.length ?? loaded(order._count, "commentCount").comments
    );
  }

  @ResolveField(() => Boolean, {
    description: "Due date has passed and the order is not done",
  })
  overdue(@Parent() order: LoadedOrder) {
    return isOverdue(order);
  }

  @ResolveField(() => Boolean, {
    description:
      "Whether the logged-in user may post a status update on this order. The web app shows the update form from this instead of repeating the rule.",
  })
  viewerCanUpdate(@Parent() order: LoadedOrder, @CurrentUser() user: AuthUser) {
    // The same rule addStatusUpdate enforces, so the two can't drift apart.
    return canUpdateOrder(user, {
      assignments: loaded(order.assignments, "viewerCanUpdate"),
      vessel: loaded(order.vessel, "viewerCanUpdate"),
    });
  }
}

/**
 * The relation a field needs, which the query was meant to load (see
 * order-selection.ts). If it is missing the loading and the fields have got
 * out of step; failing loudly beats returning an empty list that looks right.
 */
function loaded<T>(value: T | undefined, field: string): T {
  if (value === undefined) {
    throw new Error(`Order.${field} was asked for but not loaded`);
  }
  return value;
}
