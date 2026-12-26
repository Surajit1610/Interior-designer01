import type { Db } from "mongodb";
import type { z } from "zod";
import type { documentSchemas } from "./schemas";

export type CollectionName = keyof typeof documentSchemas;
export type BusinessDocument<Name extends CollectionName> = z.output<(typeof documentSchemas)[Name]>;

export function collection<Name extends CollectionName>(db: Db, name: Name) {
  return db.collection<BusinessDocument<Name>>(name);
}
