import { Module } from '@nestjs/common';
import { ExpenseArchive } from './expense.archive.js';
import { ExpensesController } from './expenses.controller.js';
import { ExpensesRepository } from './expenses.repository.js';
import { ExpensesService } from './expenses.service.js';

@Module({
  controllers: [ExpensesController],
  providers: [ExpenseArchive, ExpensesRepository, ExpensesService],
  exports: [ExpensesService, ExpensesRepository],
})
export class FinanceModule {}
