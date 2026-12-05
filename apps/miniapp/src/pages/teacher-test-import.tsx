import type { ImportColumns, ImportPreviewResponse, TestDetailResponse } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useParams } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { QueryView } from '../data/query-view.js';
import { useTeacherGroup } from '../data/teacher.js';
import {
  confirmImportBody,
  fileBase64,
  previewColumnMaps,
  toColumnMaps,
  toImportRows,
  validateExcelFile,
} from '../data/tests-map.js';
import {
  useImportConfirm,
  useImportPreview,
  useImportPreviewFile,
  useSendTemplate,
  usePublishTest,
  useTestDetail,
} from '../data/tests.js';
import { ImportColumnsView } from '../screens/teacher/test-import-columns.js';
import { type ImportRow, TestImportView } from '../screens/teacher/test-import.js';
import { useMe } from '../session/session.js';
import { useOnline } from '../use-online.js';
import { OkNotice } from './notice.js';

const FROM = '/group/$id/tests/$testId/import';

type Source = { fileBase64: string } | { importId: string };

/** Oldindan ko'rish (fayl yoki botga yuborilgan import); `columns` — MT-08a tanlovi. */
function usePreviewRun(testId: string, onDone: (src: Source, res: ImportPreviewResponse) => void) {
  const previewMutation = useImportPreview(testId);
  const fileMutation = useImportPreviewFile(testId);
  const run = (src: Source, o: { columns?: ImportColumns; onError?: () => void } = {}) => {
    const opts = {
      onSuccess: (res: ImportPreviewResponse) => onDone(src, res),
      ...(o.onError ? { onError: o.onError } : {}),
    };
    const columns = o.columns ? { columns: o.columns } : {};
    if ('importId' in src) fileMutation.mutate({ ...src, ...columns }, opts);
    else previewMutation.mutate({ ...src, ...columns }, opts);
  };
  return { run, isPending: previewMutation.isPending || fileMutation.isPending };
}

function useTestImport(testId: string, importId?: string) {
  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [decisions, setDecisions] = useState<ReadonlyMap<number, 'accept' | 'reject'>>(new Map());
  const [fileName, setFileName] = useState<string | undefined>();
  const [fileError, setFileError] = useState<string | undefined>();
  const [source, setSource] = useState<Source | null>(null);
  const [editing, setEditing] = useState(false);
  const pendingName = useRef<string | undefined>(undefined);
  const { run, isPending } = usePreviewRun(testId, (src, res) => {
    setPreview(res);
    setDecisions(new Map());
    setSource(src);
    setEditing(false);
    if (pendingName.current) setFileName(pendingName.current);
  });

  const handleFileSelect = async (file: File) => {
    const valid = validateExcelFile(file);
    if (!valid.ok) return setFileError(valid.error);
    setFileError(undefined);
    try {
      pendingName.current = file.name;
      run({ fileBase64: await fileBase64(file) });
    } catch {
      setFileError(t.testImport.fileUnreadable);
    }
  };

  /** Import saqlangach — ko'rib chiqish yopiladi, ro'yxat serverdagi natijalardan (e'lon qilish ochiladi). */
  const reset = () => {
    setPreview(null);
    setFileName(undefined);
    setDecisions(new Map());
    setSource(null);
  };

  // B-04: botga yuborilgan fayl — ekran ochilishi bilan bir marta oldindan ko'riladi.
  const started = useRef(false);
  useEffect(() => {
    if (!importId || started.current) return;
    started.current = true;
    pendingName.current = t.testImport.fromBot;
    run({ importId }, { onError: () => setFileError(t.testImport.fromBotFailed) });
  });

  const handleDecide = (row: number, decision: 'accept' | 'reject') => {
    setDecisions((prev) => new Map(prev).set(row, decision));
  };

  return {
    preview,
    decisions,
    fileName,
    fileError,
    editing,
    isPending,
    handleFileSelect,
    handleDecide,
    reset,
    editColumns: source && preview?.columns ? () => setEditing(true) : undefined,
    cancelColumns: () => setEditing(false),
    applyColumns: (columns: ImportColumns) => source && run(source, { columns }),
  };
}

/** MT-08 Excel import va ko'rib chiqish (FR-GRD-4, BR-35). */
export function TeacherTestImportPage() {
  const { id, testId } = useParams({ from: FROM });
  const me = useMe();
  const groupQuery = useTeacherGroup(id, me.id);
  // Q-62: yordamchi ustoz natijalarni ko'radi, o'zgartirmaydi (API ham shunday).
  return (
    <TestImportScreen
      groupId={id}
      testId={testId}
      canManage={groupQuery.data?.group.role === 'main'}
    />
  );
}

/** B-04: `imp_<importId>` → bot orqali kelgan fayl bilan MT-08. */
export function TeacherTestImportFilePage() {
  const { id, testId, importId } = useParams({ from: '/group/$id/tests/$testId/import/$importId' });
  const me = useMe();
  const groupQuery = useTeacherGroup(id, me.id);
  return (
    <TestImportScreen
      groupId={id}
      testId={testId}
      importId={importId}
      canManage={groupQuery.data?.group.role === 'main'}
    />
  );
}

/** MT-08 / MS-25b: ustoz va xodim uchun bir xil oqim (T-154). */
export function TestImportScreen(p: {
  groupId: string;
  testId: string;
  canManage: boolean;
  importId?: string;
}) {
  const { groupId: id, testId, canManage } = p;
  const online = useOnline();
  const detailQuery = useTestDetail(testId);
  const confirmMutation = useImportConfirm(testId, id);
  const publishMutation = usePublishTest(testId, id);
  const sendTemplate = useSendTemplate();
  const imp = useTestImport(testId, p.importId);

  const handleImport = () => {
    if (!canManage || !imp.preview || !online || confirmMutation.isPending) return;
    confirmMutation.mutate(confirmImportBody(imp.preview, imp.decisions), {
      onSuccess: imp.reset,
    });
  };
  const handlePublish = () => {
    if (!canManage || !online || publishMutation.isPending) return;
    publishMutation.mutate();
  };
  const actionError = confirmMutation.error ?? publishMutation.error ?? sendTemplate.error;

  return (
    <>
      <OkNotice text={sendTemplate.isSuccess ? t.testImport.templateSent : null} />
      <QueryView query={detailQuery}>
        {(test) =>
          imp.editing ? (
            <ColumnsStep test={test} imp={imp} />
          ) : (
            <TestImportContent
              test={test}
              preview={imp.preview}
              decisions={imp.decisions}
              fileName={imp.fileName}
              fileError={imp.fileError ?? (actionError ? errorText(actionError) : undefined)}
              online={online}
              canManage={canManage}
              isImporting={imp.isPending || confirmMutation.isPending}
              onFileSelect={imp.handleFileSelect}
              onDownloadTemplate={() => !sendTemplate.isPending && sendTemplate.mutate(testId)}
              onDecide={imp.handleDecide}
              onImport={handleImport}
              onPublish={handlePublish}
              onChangeColumns={canManage ? imp.editColumns : undefined}
            />
          )
        }
      </QueryView>
    </>
  );
}

/** MT-08a: faylda qo'llangan moslashtirishni o'zgartirish (FR-GRD-4). */
function ColumnsStep({
  test,
  imp,
}: {
  test: TestDetailResponse;
  imp: ReturnType<typeof useTestImport>;
}) {
  if (!imp.preview?.columns) return null;
  return (
    <ImportColumnsView
      headers={imp.preview.headers}
      sections={test.sections}
      value={imp.preview.columns}
      loading={imp.isPending}
      onApply={imp.applyColumns}
      onCancel={imp.cancelColumns}
    />
  );
}

function TestImportContent(p: {
  test: TestDetailResponse;
  preview: ImportPreviewResponse | null;
  decisions: ReadonlyMap<number, 'accept' | 'reject'>;
  fileName?: string;
  fileError?: string;
  online: boolean;
  canManage: boolean;
  isImporting: boolean;
  onFileSelect: (file: File) => void;
  onDownloadTemplate: () => void;
  onDecide: (row: number, decision: 'accept' | 'reject') => void;
  onImport: () => void;
  onPublish: () => void;
  onChangeColumns?: (() => void) | undefined;
}) {
  const rows: ImportRow[] = p.preview
    ? toImportRows(p.preview, p.decisions)
    : p.test.results.map((r, i) => ({
        row: i + 1,
        kind: 'matched',
        name: r.studentName ?? '—',
        score: r.score,
      }));
  const canPublish = p.test.status === 'draft' && p.test.results.length > 0 && !p.preview;
  return (
    <TestImportView
      testName={p.test.title}
      maxScore={p.test.maxScore}
      columns={
        p.preview?.columns
          ? previewColumnMaps(p.preview.columns, p.preview.headers, p.test.sections)
          : toColumnMaps(p.test.sections)
      }
      {...(p.onChangeColumns ? { onChangeColumns: p.onChangeColumns } : {})}
      rows={rows}
      importing={p.isImporting}
      reviewing={p.preview !== null}
      canManage={p.canManage}
      fileName={p.fileName}
      fileError={p.fileError}
      isPublished={p.test.status === 'published'}
      canPublish={canPublish && p.online}
      onFileSelect={p.onFileSelect}
      onDownloadTemplate={p.onDownloadTemplate}
      onDecide={p.onDecide}
      onImport={p.onImport}
      onPublish={p.onPublish}
    />
  );
}
