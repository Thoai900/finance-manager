export type ActionResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; error: string };

export const fail = (error: string): { ok: false; error: string } => ({
  ok: false,
  error,
});
export const OK: ActionResult = { ok: true };
