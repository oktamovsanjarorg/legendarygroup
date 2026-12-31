import { miniappMessages as t } from '@lg/i18n';
import { ErrorNotice, OkNotice } from './notice.js';
import { useNavigate, useParams } from '@tanstack/react-router';
import {
  useChildPayments,
  useReceipt,
  useReceiptPdf,
  useChildResults,
  useChildren,
  useChildSummaries,
} from '../data/guardian.js';
import { useClock } from '../data/deps.js';
import { useChildTestResult, useGuardianHome } from '../data/guardian-home.js';
import { QueryView } from '../data/query-view.js';
import { useSelectedChild } from '../data/selected-child.js';
import { monthMarks } from '../data/child-charts.js';
import { useMonthLessons } from '../data/student-panel.js';
import { GuardianHomeView } from '../screens/guardian/home.js';
import { FamilySchedule } from './family-schedule.js';
import { PaymentsView } from '../screens/guardian/payments.js';
import { ReceiptView } from '../screens/guardian/receipt.js';
import { type ChildResults, ResultsView } from '../screens/guardian/results.js';
import { TestResultView } from '../screens/guardian/test-result.js';

const NO_CHILD = {
  when: (c: readonly unknown[]) => c.length === 0,
  title: t.childHome.empty,
  hint: t.childHome.emptyHint,
};

/** Tanlangan farzand natijalari va oy kunlari. Oy darslari kelmasa — faqat belgilangan kunlar. */
function useChildMonth(childId: string | undefined) {
  const today = useClock().today();
  const results = useChildResults(childId);
  const lessons = useMonthLessons(childId).data;
  const month = (r: ChildResults) => monthMarks(r.charts.lessons, lessons ?? [], today, r.groupId);
  return { results, month };
}

/** MG-01 Ota-ona bosh sahifasi — haqiqiy API, faqat o'z farzandlari (server scope). */
export function GuardianHomePage() {
  const navigate = useNavigate();
  const children = useChildren();
  const summaries = useChildSummaries(children.data);
  const [childId, setChildId] = useSelectedChild(children.data?.map((c) => c.id) ?? []);
  // Natijalar yoki yangiliklar xato boʻlsa — faqat oʻsha boʻlimlar chiqmaydi (ekran ishlayveradi).
  const { results, month } = useChildMonth(childId);
  const home = useGuardianHome(childId);
  const clock = useClock();
  const go =
    (to: '/pay' | '/payments' | '/chat' | '/absence' | '/results' | '/schedule' | '/settings') =>
    () =>
      void navigate({ to });
  return (
    <QueryView query={children} empty={NO_CHILD}>
      {() => (
        <QueryView query={summaries}>
          {(items) => (
            <GuardianHomeView
              items={items}
              selected={childId ?? ''}
              onSelect={setChildId}
              today={clock.today()}
              nowMs={clock.nowMs()}
              results={results.data}
              month={results.data && month(results.data)}
              home={home.data}
              onPay={go('/pay')}
              onPayments={go('/payments')}
              onReceipt={(number) => void navigate({ to: '/receipt/$number', params: { number } })}
              onChat={go('/chat')}
              onAbsence={go('/absence')}
              onResults={go('/results')}
              onSchedule={go('/schedule')}
              onSettings={go('/settings')}
              onTest={(testId) => void navigate({ to: '/child-test/$testId', params: { testId } })}
            />
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

/** MG-10 Tanlangan farzandning dars jadvali. */
export function GuardianSchedulePage() {
  const children = useChildren();
  const [childId] = useSelectedChild(children.data?.map((c) => c.id) ?? []);
  return (
    <QueryView query={children} empty={NO_CHILD}>
      {(list) => {
        const child = list.find((c) => c.id === childId);
        return child && <FamilySchedule studentId={child.id} name={child.fullName} />;
      }}
    </QueryView>
  );
}

export function GuardianPaymentsPage() {
  const navigate = useNavigate();
  const { number: openNo } = useParams({ strict: false });
  const children = useChildren();
  const [childId] = useSelectedChild(children.data?.map((c) => c.id) ?? []);
  const payments = useChildPayments(childId);
  const clock = useClock();
  const child = children.data?.find((c) => c.id === childId);
  return (
    <QueryView query={children} empty={NO_CHILD}>
      {() => (
        <QueryView query={payments}>
          {(d) => (
            <PaymentsView
              childName={child?.fullName ?? ''}
              debt={d.debt}
              invoices={d.invoices}
              payments={d.payments}
              now={new Date(clock.nowMs())}
              openNo={openNo}
              onPay={() => void navigate({ to: '/pay' })}
              onReceipt={(p) =>
                void navigate({ to: '/receipt/$number', params: { number: p.receiptNo } })
              }
            />
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

export function GuardianResultsPage() {
  const children = useChildren();
  const [childId, setChildId] = useSelectedChild(children.data?.map((c) => c.id) ?? []);
  const { results, month } = useChildMonth(childId);
  // 42-band (Sanjar): ota-onaga fayl (PDF/Excel) kerak emas — «Toʻliq hisobot» havolasi yoʻq,
  // grafiklar shu sahifada. Hisobot ekrani (T-214) xodimlar uchun qoladi.
  return (
    <QueryView query={children} empty={NO_CHILD}>
      {(list) => (
        <QueryView query={results}>
          {(data) => (
            <ResultsView
              childTabs={list.map((c) => ({ id: c.id, name: c.fullName }))}
              selected={childId ?? ''}
              onSelect={setChildId}
              data={data}
              month={month(data)}
            />
          )}
        </QueryView>
      )}
    </QueryView>
  );
}

/** MG-05a Chek: to'lovlar tarixidan (FR-PAY-8). */
export function GuardianReceiptPage({ number }: { number: string }) {
  const receipt = useReceipt(number);
  const pdf = useReceiptPdf();
  return (
    <QueryView query={receipt}>
      {(r) => (
        <>
          <ErrorNotice error={pdf.error} />
          <OkNotice text={pdf.isSuccess ? t.receiptSent : null} />
          <ReceiptView r={r} onPdf={() => pdf.mutate(number)} pdfLoading={pdf.isPending} />
        </>
      )}
    </QueryView>
  );
}

/** T-261 MG-03: tanlangan farzandning onlayn test natijasi (Diqqat → «Yangi natija», «Oxirgi test»). */
export function GuardianTestResultPage({ testId }: { testId: string }) {
  const children = useChildren();
  const [childId] = useSelectedChild(children.data?.map((c) => c.id) ?? []);
  const result = useChildTestResult(childId, testId);
  return (
    <QueryView query={children}>
      {() => <QueryView query={result}>{(r) => <TestResultView r={r} />}</QueryView>}
    </QueryView>
  );
}
