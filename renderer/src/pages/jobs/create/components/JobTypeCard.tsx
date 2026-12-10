import { useNavigate } from "react-router";
import { ArrowRight, Captions, FileText, FileType, Terminal, type LucideIcon } from "lucide-react";

import { CardLock } from "#components/CardLock";
import { HexFrame, HexLoader } from "#components/Hex";
import { SubscribeButton } from "#components/SubscribeButton";
import { JobLockStrings } from "#lib/account-text";
import { Card, CardContent } from "#ui/card";
import { Button } from "#ui/button";

import crownDark from "../../../../assets/stickers/coroa-dark.svg";
import crownLight from "../../../../assets/stickers/coroa-light.svg";
import { JobNameOptions, type JobType } from "../../types/job.types";
import type { JobTypeLock } from "../lock";

interface JobTypeCardProps {
  jobType: JobType;
  onSelect: (jobType: JobType) => void;
  /** Por que o cartão não pode ser usado agora; ele fica desfocado com o aviso por cima. */
  lock?: JobTypeLock | null;
}

const ICONS: Record<string, LucideIcon> = {
  [JobNameOptions.VIDEO_TO_TRANSCRIPT]: Captions,
  [JobNameOptions.VIDEO_TO_SUMMARY]: FileText,
  [JobNameOptions.PDF_TO_SUMMARY]: FileType,
};

export function JobTypeCard({ jobType, onSelect, lock = null }: JobTypeCardProps) {
  const Icon = ICONS[jobType.type] ?? Terminal;

  return (
    <CardLock overlay={lock && <JobLockNotice lock={lock} />}>
      <Card className="rounded-[4px] transition-[box-shadow,border-color] duration-200 hover:border-primary/50 hover:ring-3 hover:ring-primary/15">
        <CardContent className="flex h-full flex-col gap-4">
          <div className="flex items-start gap-3">
            <HexFrame className="size-11">
              <Icon className="size-4" />
            </HexFrame>

            <div className="min-w-0 space-y-1">
              <h2 className="font-medium">{jobType.label}</h2>

              <p className="font-mono text-xs text-muted-foreground/70">./{jobType.type}</p>
            </div>
          </div>

          <p className="text-sm text-muted-foreground">{jobType.description}</p>

          <Button onClick={() => onSelect(jobType)} className="mt-auto self-end">
            Criar
            <ArrowRight />
          </Button>
        </CardContent>
      </Card>
    </CardLock>
  );
}

/** O aviso por cima de um cartão travado: o que está acontecendo e, quando dá, o próximo passo. */
function JobLockNotice({ lock }: { lock: JobTypeLock }) {
  return lock === "in-progress" ? <InProgressNotice /> : <QuotaNotice />;
}

function InProgressNotice() {
  const navigate = useNavigate();

  return (
    <>
      <HexLoader label={JobLockStrings.inProgressTitle} className="size-6 text-primary" />
      <p className="text-sm font-semibold">{JobLockStrings.inProgressTitle}</p>
      <p className="text-xs text-muted-foreground">{JobLockStrings.inProgressHint}</p>

      <Button
        size="xs"
        variant="outline"
        className="mt-1"
        onClick={() => void navigate("/jobs/track")}
      >
        {JobLockStrings.inProgressAction}
      </Button>
    </>
  );
}

function QuotaNotice() {
  return (
    <>
      <span aria-hidden="true" className="pointer-events-none -mb-1">
        <img src={crownDark} alt="" draggable={false} className="hidden size-12 dark:block" />
        <img src={crownLight} alt="" draggable={false} className="size-12 dark:hidden" />
      </span>
      <p className="text-sm font-semibold">{JobLockStrings.quotaTitle}</p>
      <p className="text-xs text-muted-foreground">{JobLockStrings.quotaHint}</p>

      <div className="mt-1">
        <SubscribeButton />
      </div>
    </>
  );
}
