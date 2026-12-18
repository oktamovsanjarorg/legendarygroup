import { type StudentMonth, StudentMonthQuery } from '@lg/contracts';
import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { StudentMonthService } from './student-month.service.js';

@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('attendance/students')
export class StudentMonthController {
  constructor(@Inject(StudentMonthService) private readonly service: StudentMonthService) {}

  @Get(':id/month')
  @RequirePermission('student.view')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'R-02a: oy davomati ketma-ketligi (nur tasmasi) va hozirgi dars' })
  month(
    @Param('id', ParseUUIDPipe) id: string,
    @ZodQuery(StudentMonthQuery) q: StudentMonthQuery,
    @CurrentUser() user: RequestUser,
  ): Promise<StudentMonth> {
    return this.service.month(user, id, q.month);
  }
}
