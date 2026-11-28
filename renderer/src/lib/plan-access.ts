import type { AccountState } from "#shared/contracts/account";

/** Permissões que só o Pro tem (as mesmas do site): cada recurso bloqueado aponta para uma. */
export const ProPermission = {
  books: "books.access",
  chat: "ai.chat",
} as const;

export type ProPermissionId = (typeof ProPermission)[keyof typeof ProPermission];

/** O plano da conta inclui a permissão? (`*` é o acesso total de desenvolvimento.) */
export function planAllows(state: Pick<AccountState, "permissions">, permission: string): boolean {
  return state.permissions.includes("*") || state.permissions.includes(permission);
}
