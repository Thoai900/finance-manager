type Kind = "income" | "expense";
type Tree = { id: string; kind: Kind; children: { id: string }[] }[];

/**
 * Danh mục hiện thành nút: theo thứ tự dùng nhiều nhất (`usedIds`), mỗi loại tối đa `limit`;
 * thiếu thì bù bằng danh mục gốc theo thứ tự trong cây.
 */
export function pickTopCategoryIds(
  usedIds: string[],
  tree: Tree,
  limit: number,
): Record<Kind, string[]> {
  const kindOf = new Map<string, Kind>();
  for (const c of tree) {
    kindOf.set(c.id, c.kind);
    for (const ch of c.children) kindOf.set(ch.id, c.kind);
  }
  const result: Record<Kind, string[]> = { income: [], expense: [] };
  const add = (id: string) => {
    const kind = kindOf.get(id);
    const list = kind ? result[kind] : null;
    if (list && list.length < limit && !list.includes(id)) list.push(id);
  };
  for (const id of usedIds) add(id);
  for (const c of tree) add(c.id);
  return result;
}
