import type { FormInstance } from "antd";
import { Form, message } from "antd";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { readAllFormValues } from "@/components/form/readAllFormValues";
import { useTrackTabChange } from "@/pages/Studio/studioTabChanges";
import { jsonFingerprint } from "@/pages/Studio/taskPayload";
import { useAuthPermissions } from "@/stores/authStore";
import { useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { JobFlow } from "@/types/entities";
import { hasPermission } from "@/utils/permission";

export type SettingsSection = "schedule" | "params" | "alerts";

function fieldsForSection(section: SettingsSection, source: Partial<JobFlow>): Partial<JobFlow> {
  if (section === "params") return { params: source.params ?? {} };
  if (section === "alerts") return { alerts: source.alerts ?? [] };
  return {
    cronExpr: source.cronExpr ?? "",
    priority: source.priority,
    config: { parallelism: source.config?.parallelism ?? 1 },
    timeout: source.timeout ?? { enable: false },
  };
}

function useSettingsValues(nodeId: string, section: SettingsSection, form: FormInstance<Partial<JobFlow>>) {
  const [attempt, setAttempt] = useState(0);
  const [baseline, setBaseline] = useState<string>();
  const [draft, setDraft] = useState<string>();
  const [loading, setLoading] = useState(true);
  const load = useJobStore((state) => state.loadJobFlow);

  useEffect(() => {
    let active = true;
    void load(nodeId).then(
      (flow) => {
        if (!active) return;
        if (flow) {
          const values = fieldsForSection(section, flow);
          form.setFields(Object.entries(values).map(([name, value]) => ({ name, value })));
          const fingerprint = jsonFingerprint(values);
          setBaseline(fingerprint);
          setDraft(fingerprint);
        }
        setLoading(false);
      },
      () => {
        if (active) setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [nodeId, section, attempt, form, load]);

  const retry = () => {
    setLoading(true);
    setAttempt((value) => value + 1);
  };
  return { loading, baseline, draft, setBaseline, setDraft, retry };
}

export function useSettingsDraft(nodeId: string, section: SettingsSection, onSaveFailed?: () => void) {
  const { t } = useTranslation();
  const [form] = Form.useForm<Partial<JobFlow>>();
  const { loading, baseline, draft, setBaseline, setDraft, retry } = useSettingsValues(nodeId, section, form);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const [messageApi, contextHolder] = message.useMessage();
  const save = useJobStore((state) => state.saveJobFlow);
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const canEdit = hasPermission(useAuthPermissions(), "TASK_EDIT");
  const inWorkspace = () => useWorkspaceStore.getState().currentId === workspaceId;
  const read = () => fieldsForSection(section, readAllFormValues(form));
  const dirty = baseline !== undefined && draft !== baseline;
  const canSave = canEdit && !loading && baseline !== undefined;
  const commit = async () => {
    if (!canSave || inFlight.current || !inWorkspace()) return false;
    if (jsonFingerprint(read()) === baseline) return true;
    inFlight.current = true;
    setSaving(true);
    try {
      await form.validateFields();
      if (!inWorkspace()) return false;
      const values = read();
      const submitted = jsonFingerprint(values);
      await save(nodeId, values);
      if (!inWorkspace()) return false;
      const latest = jsonFingerprint(read());
      setBaseline(submitted);
      setDraft(latest);
      void messageApi.success(t("common.saveSuccess"));
      return latest === submitted;
    } catch {
      onSaveFailed?.();
      return false;
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  useTrackTabChange(`settings:${section}`, {
    kind: "settings",
    label: t(`sidePanel.${section}`),
    dirty,
    busy: saving,
    canSave,
    save: commit,
  });
  return {
    form,
    contextHolder,
    loading,
    saving,
    canSave,
    loadFailed: !loading && baseline === undefined,
    retry,
    onChange: () => {
      setDraft(jsonFingerprint(read()));
    },
    saveEnabled: canSave && dirty,
    save: commit,
  };
}
