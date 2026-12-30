import type { TestSection } from '@lg/contracts';
import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { AudienceStudent } from './test-targets.repository.js';

@Injectable()
export class ExcelTestService {
  async generateTemplate(params: {
    testTitle: string;
    maxScore: number;
    sections: TestSection[];
    students: Pick<AudienceStudent, 'id' | 'code' | 'fullName'>[];
  }): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Natijalar');

    const headers = ['Oʻquvchi kodi', 'F.I.Sh', `Umumiy ball (maks. ${params.maxScore})`];
    for (const sec of params.sections) {
      headers.push(`${sec.name} (maks. ${sec.maxScore})`);
    }

    const headerRow = worksheet.addRow(headers);
    headerRow.font = { bold: true };

    for (const st of params.students) {
      const rowValues: Array<string | number> = [st.code, st.fullName, ''];
      for (let i = 0; i < params.sections.length; i++) {
        rowValues.push('');
      }
      worksheet.addRow(rowValues);
    }

    worksheet.columns.forEach((col) => {
      col.width = 25;
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }
}
