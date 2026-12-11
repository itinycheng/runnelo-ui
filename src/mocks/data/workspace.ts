import { en, Faker } from "@faker-js/faker";

import type { Workspace } from "@/types/workspace";

let wsSeq = 1;
const faker = new Faker({ locale: [en] });
faker.seed(20261125);

export function nextWorkspaceId(): number {
  return ++wsSeq;
}

export const mockWorkspaces: Workspace[] = [
  {
    id: 1,
    name: "Default Workspace",
    description: "System default workspace",
    status: "ENABLE",
    isDefault: true,
    createdAt: faker.date.past({ years: 1 }).toISOString(),
  },
  ...Array.from({ length: 3 }, () => ({
    id: nextWorkspaceId(),
    name: faker.company.name(),
    description: faker.lorem.sentence({ min: 3, max: 8 }),
    status: faker.helpers.arrayElement(["ENABLE", "DISABLE"] as const),
    createdAt: faker.date.past({ years: 1 }).toISOString(),
  })),
];
