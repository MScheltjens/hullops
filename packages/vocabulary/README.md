# @hullops/vocabulary

The words of the domain: an English and a German label for every value of the API's enums (roles, service types, order statuses, protection kinds, materials). Shared by `apps/web` and `apps/office`, so a shipyard term is the same on the worker's phone and on the project lead's screen. Why: [ADR 0007](../../docs/adr/0007-shared-vocabulary.md).

## Use it in an app

Merge it into the app's messages as the `enums` namespace, and into the type of the messages:

```ts
import { VOCABULARY, type Vocabulary } from "@hullops/vocabulary/vocabulary";

const messages = { ...appMessages[locale], enums: VOCABULARY[locale] };
type Messages = typeof appMessages.en & { enums: Vocabulary };
```

Then read a label like any other key:

```tsx
t(`enums.orderStatus.${order.status}`); // "In progress" / "In Bearbeitung"
t(`enums.material.${material}`); // "Glasfasergewebe (Schweißschutzdecke)"
```

| Group            | Enum                 |
| ---------------- | -------------------- |
| `role`           | `Role`               |
| `serviceType`    | `ServiceType`        |
| `orderStatus`    | `OrderStatus`        |
| `protectionKind` | `ProtectionKind`     |
| `material`       | `ProtectionMaterial` |

## Changing it

- **A word:** edit `src/en.ts` or `src/de.ts`. Both apps show the change.
- **A new enum value from the API:** after `pnpm --filter @hullops/graphql generate`, `pnpm typecheck` fails here until `en.ts` and `de.ts` both have a label for it.
- **Not here:** UI texts, even ones that contain a label ("Mark as done"). They belong in the app's own `messages/*.json`.

```bash
pnpm typecheck   # every enum value has a label in every language
pnpm test        # no empty labels; the German terms are translated
pnpm lint
```
