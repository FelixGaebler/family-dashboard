"use client";

import { AdminList } from "../admin-list";
import { useLists } from "../use-lists";

export default function Einkauf() {
  return <AdminList list="shopping" title="Einkauf" items={useLists().shopping} />;
}
