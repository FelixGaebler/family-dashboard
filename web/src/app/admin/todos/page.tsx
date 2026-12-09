"use client";

import { AdminList } from "../admin-list";
import { useLists } from "../use-lists";

export default function Todos() {
  return <AdminList list="todos" title="To-dos" items={useLists().todos} />;
}
