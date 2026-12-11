import { Alert, Button, Modal } from "antd";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { type OpenTab, useJobStore } from "@/stores/jobStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";

import { type createTabChangeStore, useTabChanges } from "./studioTabChanges";

type ChangeStore = ReturnType<typeof createTabChangeStore>;

interface CloseDialogProps {
  store: ChangeStore;
  tab: OpenTab;
  onCancel: () => void;
}

function useCloseStudioTab({ store, tab, onCancel }: CloseDialogProps) {
  const workspaceId = useWorkspaceStore((state) => state.currentId);
  const changes = useTabChanges(store, tab.key);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const savingRef = useRef(false);
  const dirty = Object.entries(changes).filter(([, change]) => change.dirty);
  const busy = Object.values(changes).some((change) => change.busy);
  const getChanges = () => Object.values(store.getState()[tab.key] ?? {});
  const inWorkspace = () => useWorkspaceStore.getState().currentId === workspaceId;

  const close = () => {
    if (inWorkspace()) useJobStore.getState().closeTab(tab.key);
    onCancel();
  };

  const discard = () => {
    const latest = getChanges();
    if (savingRef.current || latest.some((change) => change.busy)) return;
    for (const change of latest) change.discard?.();
    close();
  };

  const save = async () => {
    const latest = getChanges();
    if (savingRef.current || latest.some((change) => change.busy || (change.dirty && !change.canSave))) return;
    savingRef.current = true;
    setSaving(true);
    setFailed(false);
    try {
      // A new task must have a persisted ID before its graph placement is saved.
      for (const kind of ["task", "canvas", "settings"] as const) {
        for (const change of latest.filter((entry) => entry.kind === kind && entry.dirty)) {
          if (!inWorkspace() || !(await change.save())) throw new Error("Tab changes still need to be saved");
        }
      }
      close();
    } catch {
      if (inWorkspace()) useJobStore.getState().setActiveTab(tab.key);
      setFailed(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return { dirty, busy, saving, failed, discard, save };
}

export default function CloseStudioTabDialog(props: CloseDialogProps) {
  const { t } = useTranslation();
  const { tab, onCancel } = props;
  const { dirty, busy, saving, failed, discard, save } = useCloseStudioTab(props);
  return (
    <Modal
      open
      title={t("studioClose.title", { name: tab.node.name })}
      closable={false}
      mask={{ closable: false }}
      keyboard={!saving}
      onCancel={onCancel}
      footer={[
        <Button key="cancel" disabled={saving} onClick={onCancel}>
          {t("common.cancel")}
        </Button>,
        <Button key="discard" danger disabled={busy || saving} onClick={discard}>
          {t("studioClose.discard")}
        </Button>,
        <Button
          key="save"
          type="primary"
          loading={saving}
          disabled={busy || dirty.some(([, change]) => !change.canSave)}
          onClick={() => void save()}
        >
          {t("studioClose.saveAndClose")}
        </Button>,
      ]}
    >
      {dirty.length > 0 && (
        <ul className="studio-close-changes">
          {dirty.map(([id, { kind, label }]) => (
            <li key={id}>
              {kind === "settings"
                ? label
                : kind === "canvas"
                  ? t("studioClose.canvas")
                  : t("studioClose.task", { name: label ?? tab.node.name })}
            </li>
          ))}
        </ul>
      )}
      {busy && !saving && <Alert type="info" title={t("studioClose.busy")} />}
      {failed && <Alert type="error" title={t("studioClose.failed")} />}
    </Modal>
  );
}
