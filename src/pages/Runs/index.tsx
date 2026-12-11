import { lazy, Suspense } from "react";
import { useLocation, useParams } from "react-router-dom";

import Loading from "@/components/Loading";
import { isNonEmptyString } from "@/utils/isNonEmptyString";

import RunList from "./RunList";

const RunDetail = lazy(() => import("./RunDetail"));

export default function RunsPage() {
  const { runId } = useParams();
  const { search } = useLocation();

  return (
    <>
      {/* Keep the list form and pagination mounted when opening a run. */}
      <div hidden={runId != null}>
        <RunList key={search} active={runId == null} />
      </div>
      {isNonEmptyString(runId) && (
        <Suspense fallback={<Loading />}>
          <RunDetail key={runId} runId={runId} backTo={{ pathname: "/runs", search }} />
        </Suspense>
      )}
    </>
  );
}
