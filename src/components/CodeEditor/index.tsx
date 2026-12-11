import { Flex } from "antd";
import { lazy, type Ref, Suspense } from "react";

import Loading from "@/components/Loading";

import type { CodeEditorHandle, CodeEditorProps } from "./MonacoEditor";

export type {
  CodeCompletion,
  CodeCompletionProvider,
  CodeCompletionRequest,
  CodeEditorHandle,
  CodeEditorLanguage,
  CodeEditorProps,
} from "./MonacoEditor";

const MonacoEditor = lazy(() => import("./MonacoEditor"));

export default function CodeEditor({ ref, ...props }: CodeEditorProps & { ref?: Ref<CodeEditorHandle> }) {
  return (
    <Suspense
      fallback={
        <Flex
          align="center"
          justify="center"
          style={{ minHeight: props.minHeight ?? 120, flex: props.fill === true ? 1 : undefined }}
        >
          <Loading size="small" />
        </Flex>
      }
    >
      <MonacoEditor ref={ref} {...props} />
    </Suspense>
  );
}
