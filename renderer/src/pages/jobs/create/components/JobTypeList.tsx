import type { CSSProperties } from "react";

import { useAccount } from "#hooks/use-account";

import type { JobType } from "../../types/job.types";
import { jobTypeLock } from "../lock";

import { JobTypeCard } from "./JobTypeCard";

interface JobTypeListProps {
  jobTypes: JobType[];
  onSelect: (jobType: JobType) => void;
}

export function JobTypeList({ jobTypes, onSelect }: JobTypeListProps) {
  const { data: account } = useAccount();

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {jobTypes.map((jobType, index) => (
        <div
          key={jobType.type}
          className="animate-enter [&>*]:h-full"
          style={{ "--i": index } as CSSProperties}
        >
          <JobTypeCard
            jobType={jobType}
            onSelect={onSelect}
            lock={jobTypeLock(jobType.type, account?.daily)}
          />
        </div>
      ))}
    </div>
  );
}
