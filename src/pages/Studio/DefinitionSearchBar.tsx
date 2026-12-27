import { FilterOutlined, SearchOutlined } from "@ant-design/icons";
import { Badge, Button, Flex, Input, Popover, Typography } from "antd";
import type { Dispatch, SetStateAction } from "react";
import { useTranslation } from "react-i18next";

import { enumOptions, JOB_FLOW_STATUSES, WORKFLOW_SEARCH_TYPES } from "@/constants/enums";
import type { DefinitionSearchFilters } from "@/types/job";

interface SearchBarProps {
  filters: DefinitionSearchFilters;
  setFilters: Dispatch<SetStateAction<DefinitionSearchFilters>>;
}

function advancedCount({ status, type }: DefinitionSearchFilters): number {
  return Number(status !== undefined) + Number(type !== undefined);
}

function FilterOptions<Value extends string>({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string;
  options: { label: string; value: Value }[];
  selected: Value | undefined;
  onSelect: (value: Value | undefined) => void;
}) {
  return (
    <div role="group" aria-label={title}>
      <Typography.Text type="secondary" className="app-meta-text">
        {title}
      </Typography.Text>
      <Flex wrap gap={4} style={{ marginTop: "var(--ant-margin-xxs)" }}>
        {options.map(({ label, value }) => {
          const checked = selected === value;
          return (
            <Button
              key={value}
              size="small"
              type={checked ? "primary" : "text"}
              aria-pressed={checked}
              onClick={() => {
                onSelect(checked ? undefined : value);
              }}
            >
              {label}
            </Button>
          );
        })}
      </Flex>
    </div>
  );
}

function DefinitionFilterOptions({ filters, setFilters }: SearchBarProps) {
  const { t } = useTranslation();
  return (
    <Flex vertical gap="small" style={{ width: 208 }}>
      <FilterOptions
        title={t("common.type")}
        options={enumOptions(WORKFLOW_SEARCH_TYPES, "JobFlowType", t)}
        selected={filters.type}
        onSelect={(type) => {
          setFilters((current) => ({ ...current, type }));
        }}
      />
      <FilterOptions
        title={t("sider.filterStatus")}
        options={enumOptions(JOB_FLOW_STATUSES, "JobFlowStatus", t)}
        selected={filters.status}
        onSelect={(status) => {
          setFilters((current) => ({ ...current, status }));
        }}
      />
      {advancedCount(filters) > 0 && (
        <Button
          type="link"
          size="small"
          style={{ padding: 0, height: "auto", alignSelf: "flex-start" }}
          onClick={() => {
            setFilters(({ keyword }) => ({ keyword }));
          }}
        >
          {t("sider.clearFilter")}
        </Button>
      )}
    </Flex>
  );
}

export default function DefinitionSearchBar({ filters, setFilters }: SearchBarProps) {
  const { t } = useTranslation();
  const count = advancedCount(filters);
  return (
    <Flex className="studio-sider-filter" gap={4}>
      <Input
        aria-label={t("workflow.searchPlaceholder")}
        placeholder={t("workflow.searchPlaceholder")}
        prefix={<SearchOutlined aria-hidden />}
        allowClear
        size="small"
        autoFocus
        value={filters.keyword ?? ""}
        onChange={(event) => {
          const { value } = event.target;
          setFilters((current) => ({ ...current, keyword: value }));
        }}
      />
      <Popover
        trigger="click"
        placement="bottomRight"
        content={<DefinitionFilterOptions filters={filters} setFilters={setFilters} />}
      >
        <Badge count={count} size="small" offset={[-2, 2]}>
          <Button
            size="small"
            aria-label={t("sider.filter")}
            icon={<FilterOutlined />}
            type={count > 0 ? "primary" : "default"}
          />
        </Badge>
      </Popover>
    </Flex>
  );
}
