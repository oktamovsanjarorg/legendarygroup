import { Controller, Get, Inject, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type GroupAttendance,
  GroupAttendanceQuery,
  type GroupAttendanceQueryInput,
  type GroupLessonDays,
} from '@lg/contracts';
import { NoAudit } from '../../common/audit/audit.decorator.js';
import { RequirePermission } from '../../common/decorators/access.decorators.js';
import { ZodQuery } from '../../common/decorators/zod.decorators.js';
import { CurrentUser, type RequestUser } from '../auth/index.js';
import { AttendanceGridService } from './attendance-grid.service.js';
import { GroupDaysService } from './group-days.service.js';

@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('attendance/groups')
export class AttendanceGridController {
  constructor(
    @Inject(AttendanceGridService) private readonly svc: AttendanceGridService,
    @Inject(GroupDaysService) private readonly groupDays: GroupDaysService,
  ) {}

  @Get()
  @RequirePermission('attendance.mark')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'W-12: guruh davomati jadvali (darslar × oʻquvchilar)' })
  async grid(
    @CurrentUser() user: RequestUser,
    @ZodQuery(GroupAttendanceQuery) query: GroupAttendanceQueryInput,
  ): Promise<GroupAttendance> {
    return this.svc.grid(user, query);
  }

  @Get(':groupId/days')
  @RequirePermission('attendance.mark')
  @NoAudit('GET query')
  @ApiOperation({ summary: 'MT-02: guruhning bugungacha boʻlgan darslari (sana tanlash)' })
  days(
    @CurrentUser() user: RequestUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<GroupLessonDays> {
    return this.groupDays.days(user, groupId);
  }
}
