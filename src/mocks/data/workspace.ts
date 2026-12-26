import { en, Faker } from "@faker-js/faker";

import type { Workspace } from "@/types/workspace";

let wsSeq = 103;
const faker = new Faker({ locale: [en] });
faker.seed(20261125);

export function nextWorkspaceId(): number {
  return ++wsSeq;
}

export const mockWorkspaces: Workspace[] = [
  {
    id: 101,
    name: "Personal",
    type: "PERSONAL",
    ownerId: 1,
    status: "ENABLE",
    config: { workers: [2] },
    createTime: "2026-01-01T00:00:00Z",
  },
  {
    id: 102,
    name: "Personal",
    type: "PERSONAL",
    ownerId: 2,
    status: "ENABLE",
    config: {},
    createTime: "2026-01-01T00:00:00Z",
  },
  {
    id: 103,
    name: "Personal",
    type: "PERSONAL",
    ownerId: 3,
    status: "ENABLE",
    config: {},
    createTime: "2026-01-01T00:00:00Z",
  },
  {
    id: 1,
    name: "Default Workspace",
    description: "System default workspace",
    status: "ENABLE",
    isDefault: true,
    type: "SHARED",
    config: { workers: [1, 3, 99] },
    createTime: faker.date.past({ years: 1 }).toISOString(),
  },
  ...Array.from({ length: 3 }, () => ({
    id: nextWorkspaceId(),
    name: faker.company.name(),
    description: faker.lorem.sentence({ min: 3, max: 8 }),
    type: "SHARED" as const,
    status: faker.helpers.arrayElement(["ENABLE", "DISABLE"] as const),
    createTime: faker.date.past({ years: 1 }).toISOString(),
  })),
];
