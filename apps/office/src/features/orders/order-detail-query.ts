import { graphql } from "@hullops/graphql";
import { queryOptions } from "@tanstack/react-query";
import { request } from "@/shared/api/api";

/**
 * Everything the detail page shows, in one request. `order` is `null` for an
 * order that doesn't exist and for one the user may not see: the page treats
 * both as "not found", like the API does.
 *
 * Photo URLs are signed and expire after a few minutes, so they are never
 * stored: the page shows them as they come and refetches on remount.
 */
export const ORDER_DETAIL = graphql(`
  query OrderDetail($id: ID!) {
    order(id: $id) {
      id
      title
      description
      serviceType
      status
      overdue
      shipyard
      berth
      areaSqm
      startDate
      dueDate
      vessel {
        id
        name
      }
      cleaningDetails {
        method
        surface
      }
      protectionDetails {
        kind
        materials
        layers
        protectedItem
        coatingProduct
        targetThicknessUm
      }
      team {
        id
        name
        role
      }
      history {
        id
        status
        note
        createdAt
        author {
          id
          name
        }
        photos {
          id
          url
          mimeType
        }
      }
      comments {
        id
        text
        source
        createdAt
        author {
          id
          name
        }
      }
    }
  }
`);

export const ADD_ORDER_COMMENT = graphql(`
  mutation AddOrderComment($input: AddOrderCommentInput!) {
    addOrderComment(input: $input) {
      id
    }
  }
`);

export function orderDetailQuery(orderId: string) {
  return queryOptions({
    queryKey: ["order", orderId],
    queryFn: () => request(ORDER_DETAIL, { id: orderId }),
  });
}
