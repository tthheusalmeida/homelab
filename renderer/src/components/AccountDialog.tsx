import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { AccountActions } from "#components/AccountActions";
import { AccountPanel } from "#components/AccountPanel";
import { AccountStrings } from "#lib/account-text";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "#ui/dialog";

const AccountDialogContext = createContext<{ open: () => void }>({ open: () => undefined });

/** Abre a modal da conta de qualquer lugar do app (menu lateral, aviso do cabeçalho). */
export const useAccountDialog = () => useContext(AccountDialogContext);

/** Guarda se a modal da conta está aberta e a desenha uma vez só, para todo o app. */
export function AccountDialogProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const popup = useRef<HTMLDivElement>(null);
  const open = useCallback(() => setIsOpen(true), []);
  const value = useMemo(() => ({ open }), [open]);

  return (
    <AccountDialogContext.Provider value={value}>
      {children}

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        {/* O foco entra na própria modal: no primeiro botão ele abria o tooltip, e o 1º Escape só o fechava. */}
        <DialogContent
          ref={popup}
          initialFocus={popup}
          className="h-[min(60rem,calc(100dvh-2rem))] sm:max-w-3xl"
        >
          <DialogHeader>
            <DialogTitle>{AccountStrings.dialogTitle}</DialogTitle>

            <DialogDescription>{AccountStrings.dialogDescription}</DialogDescription>
          </DialogHeader>

          <AccountPanel />

          <AccountActions />
        </DialogContent>
      </Dialog>
    </AccountDialogContext.Provider>
  );
}
