import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { FinanceService, FinanceSummary, TransactionApi } from '../../services/finance';

interface DashboardCard {
  title: string;
  description: string;
  value: number;
  action: string;
}

@Component({
  selector: 'app-finance',
  standalone: true,
  imports: [CommonModule, CurrencyPipe],
  templateUrl: './finance.component.html',
  styleUrl: './finance.component.scss'
})
export class FinanceComponent implements OnInit {

  private readonly financeService = inject(FinanceService);

  readonly loading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);
  readonly summary = signal<FinanceSummary>({
    totalTransactions: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    totalAccounts: 0,
    pendingTransactions: 0,
    totalRemboursements: 0
  });
  readonly recentTransactions = signal<TransactionApi[]>([]);

  cards: DashboardCard[] = this.buildCards(this.summary());

  ngOnInit(): void {
    this.loadDashboard();
  }

  private loadDashboard(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      summary: this.financeService.getFinanceSummary(),
      transactions: this.financeService.getTransactionsApi()
    }).subscribe({
      next: ({ summary, transactions }) => {
        this.summary.set(summary);
        this.cards = this.buildCards(summary);
        this.recentTransactions.set(transactions.slice(0, 6));
        this.loading.set(false);
      },
      error: () => {
        this.errorMessage.set('Unable to load finance data. Please verify backend APIs are running.');
        this.loading.set(false);
      }
    });
  }

  private buildCards(summary: FinanceSummary): DashboardCard[] {
    return [
      {
        title: 'Transactions',
        description: 'Track incoming and outgoing financial transactions.',
        value: summary.totalTransactions,
        action: 'Open Transactions'
      },
      {
        title: 'Revenue',
        description: 'Monitor platform revenue and financial growth.',
        value: summary.totalRevenue,
        action: 'Open Revenue'
      },
      {
        title: 'Expenses',
        description: 'Manage operational expenses and cost tracking.',
        value: summary.totalExpenses,
        action: 'Open Expenses'
      },
      {
        title: 'Reports',
        description: 'Generate financial reports and summaries.',
        value: summary.totalRemboursements,
        action: 'Open Reports'
      },
      {
        title: 'Accounts',
        description: 'Manage financial accounts and balances.',
        value: summary.totalAccounts,
        action: 'Open Accounts'
      },
      {
        title: 'Risk Indicators',
        description: 'Follow KPIs and indicators related to financial risk.',
        value: summary.pendingTransactions,
        action: 'Open KPIs'
      }
    ];
  }
}