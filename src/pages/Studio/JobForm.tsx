import { useEffect, useState } from "react";
import { Alert, Button, Flex, Spin } from "antd";
import { useTranslation } from "react-i18next";
import { useJobStore } from "@/stores/jobStore";
import type { JobInfo } from "@/types/entities";
import TaskEditor from "./TaskEditor";

type LoadResult = { key: string; task: JobInfo | null } | { key: string; failed: true };

interface JobFormProps {
  nodeId: string;
  parametersOpen?: boolean;
  onCloseParameters?: () => void;
}

export default function JobForm({ nodeId, parametersOpen, onCloseParameters }: JobFormProps) {
  const { t } = useTranslation();
  const loadJobInfo = useJobStore((state) => state.loadJobInfo);
  const saveJobInfo = useJobStore((state) => state.saveJobInfo);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult>();
  const key = JSON.stringify([nodeId, attempt]);

  useEffect(() => {
    let alive = true;
    void loadJobInfo(nodeId).then(
      (task) => {
        if (alive) setResult({ key, task });
      },
      () => {
        if (alive) setResult({ key, failed: true });
      },
    );
    return () => {
      alive = false;
    };
  }, [key, nodeId, loadJobInfo]);

  if (result?.key !== key) {
    return (
      <Flex align="center" justify="center" style={{ height: "100%" }}>
        <Spin />
      </Flex>
    );
  }
  if ("failed" in result) {
    return (
      <Alert
        type="error"
        showIcon
        title={t("taskForm.loadFailed")}
        action={<Button onClick={() => setAttempt((count) => count + 1)}>{t("common.retry")}</Button>}
      />
    );
  }
  return (
    <TaskEditor
      key={key}
      initialTask={result.task}
      saveTask={(task) => saveJobInfo(nodeId, task)}
      parametersOpen={parametersOpen}
      onCloseParameters={onCloseParameters}
    />
  );
}
