import { useLocation, useParams } from "react-router-dom";
import RunDetail from "./RunDetail";
import RunList from "./RunList";

export default function RunsPage() {
  const { runId } = useParams();
  const { search } = useLocation();

  return (
    <>
      {/* Keep the list form and pagination mounted when opening a run. */}
      <div hidden={runId != null}>
        <RunList key={search} active={runId == null} />
      </div>
      {runId && <RunDetail key={runId} runId={runId} backTo={{ pathname: "/runs", search }} />}
    </>
  );
}
