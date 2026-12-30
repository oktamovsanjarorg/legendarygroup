import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type CashDay,
  CloseCashRequest,
  type DiscountPreview,
  DiscountPreviewQuery,
  type DiscountPreviewQueryInput,
  type DiscountListResponse,
  type PaymentHistory,
  PaymentHistoryQuery,
  type PaymentHistoryQueryInput,
  type PaymentPreview,
  PaymentPreviewQuery,
  type PaymentPreviewQueryInput,
  type PaymentView,
  type UnpaidList,
  UnpaidListQuery,
  type UnpaidListQueryInput,
  FirstMonthQuery,
  type FirstMonthQueryInput,
  type FirstMonthQuote,
} from '@lg/contracts';
import { FirstMonthQuoteService } from './first-month-quote.service.js';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { CashDayService } from './cash-day.service.js';
import { DiscountListService } from './discount-list.service.js';
import { DiscountPreviewService } from './discount-preview.service.js';
import { PaymentHistoryService } from './payment-history.service.js';
import { PaymentPreviewService } from './payment-preview.service.js';
import { UnpaidListService } from './unpaid-list.service.js';
import { PaymentViewService } from './payment-view.service.js';

@ApiTags('Billing')
@ApiBearerAuth()
@Controller('billing')
export class PaymentPreviewController {
  constructor(
    @Inject(PaymentPreviewService) private readonly svc: PaymentPreviewService,
    @Inject(PaymentViewService) private readonly views: PaymentViewService,
    @Inject(DiscountListService) private readonly discounts: DiscountListService,
    @Inject(CashDayService) private readonly cash: CashDayService,
    @Inject(PaymentHistoryService) private readonly history: PaymentHistoryService,
    @Inject(UnpaidListService) private readonly unpaid: UnpaidListService,
    @Inject(FirstMonthQuoteService) private readonly firstMonth: FirstMonthQuoteService,
    @Inject(DiscountPreviewService) private readonly discountPreview: DiscountPreviewService,
  ) {}

  @Get('discounts/preview')
  @RequirePermission('discount.grant')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'MS-17: chegirma saqlansa keyingi oy qancha (BR-18)' })
  async previewDiscount(
    @ZodQuery(DiscountPreviewQuery) query: DiscountPreviewQueryInput,
  ): Promise<DiscountPreview> {
    return this.discountPreview.preview(query);
  }

  @Get('first-month')
  @RequirePermission('student.manage')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'MS-10: BR-3 birinchi oy narxi (guruhga yozishdan oldin)' })
  async quoteFirstMonth(
    @ZodQuery(FirstMonthQuery) query: FirstMonthQueryInput,
  ): Promise<FirstMonthQuote> {
    return this.firstMonth.quote(query);
  }

  @Get('cash/day')
  @RequirePermission('cash.close')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'W-16: kun boʻyicha naqd toʻlovlar va yopilish holati (FR-PAY-10)' })
  async cashDay(
    @ZodQuery(CloseCashRequest.pick({ date: true })) query: { date: string },
  ): Promise<CashDay> {
    return this.cash.day(query.date);
  }

  @Get('discounts')
  @RequirePermission('discount.grant')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'W-18: amaldagi chegirmalar (BR-18)' })
  async listDiscounts(@CurrentUser() user: RequestUser): Promise<DiscountListResponse> {
    return this.discounts.list(user);
  }

  @Get('payments/history')
  @RequirePermission('billing.view')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'MS-24: markaz toʻlovlari tarixi (T-153)' })
  async paymentHistory(
    @CurrentUser() user: RequestUser,
    @ZodQuery(PaymentHistoryQuery) query: PaymentHistoryQueryInput,
  ): Promise<PaymentHistory> {
    return this.history.list(user, query);
  }

  @Get('payments/unpaid')
  @RequirePermission('billing.view')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'MS-24: shu oy toʻlamagan/qisman toʻlagan oʻquvchilar' })
  async unpaidList(
    @CurrentUser() user: RequestUser,
    @ZodQuery(UnpaidListQuery) query: UnpaidListQueryInput,
  ): Promise<UnpaidList> {
    return this.unpaid.list(user, query);
  }

  @Get('payments/preview')
  @RequirePermission('payment.create')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'W-13: toʻlov FIFO taqsimoti oldindan (BR-12)' })
  async preview(
    @CurrentUser() user: RequestUser,
    @ZodQuery(PaymentPreviewQuery) query: PaymentPreviewQueryInput,
  ): Promise<PaymentPreview> {
    return this.svc.preview(user, query);
  }

  @Get('payments/:id/view')
  @RequirePermission('billing.view')
  @NoAudit('GET — yozuv yoʻq')
  @ApiOperation({ summary: 'W-17: toʻlov tafsiloti — chek, taqsimot, storno holati' })
  async view(
    @CurrentUser() user: RequestUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<PaymentView> {
    return this.views.view(user, id);
  }
}
