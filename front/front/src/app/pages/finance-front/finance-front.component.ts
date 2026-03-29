import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe, PercentPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import {
  CompteTypeApi,
  CreateRegleRemboursementRequest,
  CreateRemboursementRequest,
  CreateTransactionRequest,
  FinanceService,
  FinanceCreditApi,
  RegleRemboursementApi,
  RemboursementApi,
  Transaction,
  TransactionApi,
  TransactionStatutApi,
  TransactionTypeApi
} from '../../services/finance';
import { Chatbot } from '../../components/chatbot/chatbot';
import { UserService } from '../../core/services/user.service';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-finance-front',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    PercentPipe,
    FormsModule,
    RouterLink,
    Chatbot
  ],
  templateUrl: './finance-front.component.html',
  styleUrls: ['./finance-front.component.scss']
})
export class FinanceFrontComponent implements OnInit {
  private financeService = inject(FinanceService);
  private userService = inject(UserService);
  private authService = inject(AuthService);

  user = this.financeService.currentUser;
  account = this.financeService.currentAccount;
  transactions = this.financeService.transactions;

  hasAccount = this.financeService.hasFinancialAccount;
  creditStats = this.financeService.creditStats;
  productSales = this.financeService.productSales;
  budget = this.financeService.budget;

  loadingApi = signal(false);
  apiMessage = signal<string | null>(null);
  apiError = signal<string | null>(null);

  remboursementsApi = signal<RemboursementApi[]>([]);
  reglesApi = signal<RegleRemboursementApi[]>([]);
  availableCredits = signal<FinanceCreditApi[]>([]);

  selectedCreditId: number | null = null;
  selectedTransaction: TransactionApi | null = null;

  accountForm = {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    idType: 'CIN',
    idFile: null as File | null,
    initialBalance: 0,
    typeCompte: 'BENEFICIAIRE' as CompteTypeApi
  };

  remboursementForm = {
    creditId: null as number | null,
    montant: null as number | null,
    mode: 'automatique',
    transactionId: null as number | null
  };

  regleForm = {
    creditId: null as number | null,
    typeRegle: 'POURCENTAGE_SUR_VENTE' as const,
    valeur: null as number | null
  };

  searchTerm = '';
  statusFilter = 'Tous les statuts';

  private extractApiError(err: unknown, fallback: string): string {
    if (!err || typeof err !== 'object') {
      return fallback;
    }

    const anyErr = err as { error?: unknown; message?: string };
    const errorPayload = anyErr.error;

    if (typeof errorPayload === 'string' && errorPayload.trim()) {
      return errorPayload;
    }

    if (errorPayload && typeof errorPayload === 'object') {
      const payloadObj = errorPayload as Record<string, unknown>;

      const preferred = payloadObj['message'] ?? payloadObj['error'];
      if (typeof preferred === 'string' && preferred.trim()) {
        return preferred;
      }

      const firstReadable = Object.values(payloadObj).find(
        (value) => typeof value === 'string' && value.trim()
      );

      if (typeof firstReadable === 'string') {
        return firstReadable;
      }
    }

    if (typeof anyErr.message === 'string' && anyErr.message.trim()) {
      return anyErr.message;
    }

    return fallback;
  }

  ngOnInit(): void {
    if (!this.authService.isLoggedIn()) {
      this.loadingApi.set(false);
      this.apiError.set('Veuillez vous connecter pour acceder aux donnees financieres.');
      return;
    }

    this.bootstrapFromBackend();
  }

  get filteredTransactions(): Transaction[] {
    const term = this.searchTerm.toLowerCase().trim();
    const status = this.statusFilter;

    return this.transactions().filter(t => {
      const matchesSearch =
        t.client.toLowerCase().includes(term) ||
        t.id_transaction_str?.toLowerCase().includes(term);

      const matchesStatus =
        status === 'Tous les statuts' || t.statut === status;

      return matchesSearch && matchesStatus;
    });
  }

  private bootstrapFromBackend(): void {
    this.loadingApi.set(true);
    this.apiError.set(null);
    this.apiMessage.set(null);

    this.userService.getMyProfile().subscribe({
      next: (profile) => {
        this.user.set({
          id_utilisateur: profile.id ?? this.user().id_utilisateur,
          nom: profile.fullName,
          role: this.mapProfileRole(profile.userType)
        });
        this.loadFinanceCollections();
      },
      error: () => {
        this.loadFinanceCollections();
      }
    });
  }

  private loadFinanceCollections(): void {
    forkJoin({
      accounts: this.financeService.getAccountsApi(),
      transactions: this.financeService.getTransactionsApi(),
      remboursements: this.financeService.getRemboursementsApi(),
      regles: this.financeService.getReglesRemboursementApi(),
      summary: this.financeService.getFinanceSummary(),
      credits: this.financeService.getCreditsApi()
    }).subscribe({
      next: ({ accounts, transactions, remboursements, regles, summary, credits }) => {
        this.transactions.set(transactions.map((item) => this.mapTransactionApiToLegacy(item)));
        this.remboursementsApi.set(remboursements);
        this.reglesApi.set(regles);
        this.availableCredits.set(credits);

        this.creditStats.set({
          totalCredit: Math.max(summary.totalRevenue + summary.totalExpenses, 1),
          repaid: summary.totalRemboursements,
          remaining: Math.max(summary.totalRevenue + summary.totalExpenses - summary.totalRemboursements, 0)
        });

        const profileUserId = this.user().id_utilisateur;
        const accountForUser = accounts.find((acc) => acc.utilisateurId === profileUserId);

        if (accountForUser) {
          this.applyAccount(accountForUser.idCompte, accountForUser.solde, accountForUser.typeCompte, accountForUser.utilisateurId);
          this.loadTransactionsForCompte(accountForUser.idCompte);
        } else {
          this.loadCurrentAccountByUser();
        }

        this.loadingApi.set(false);
      },
      error: () => {
        this.loadingApi.set(false);
        this.apiError.set('Impossible de charger les donnees finance depuis le backend.');
      }
    });
  }

  private loadCurrentAccountByUser(): void {
    const userId = this.user().id_utilisateur;
    if (!userId) {
      this.hasAccount.set(false);
      return;
    }

    this.financeService.getAccountByUserIdApi(userId).subscribe({
      next: (account) => {
        this.hasAccount.set(true);
        this.applyAccount(account.idCompte, account.solde, account.typeCompte, account.utilisateurId);
        this.loadTransactionsForCompte(account.idCompte);
      },
      error: () => {
        this.hasAccount.set(false);
      }
    });
  }

  private applyAccount(id: number, solde: number, typeCompte: CompteTypeApi, utilisateurId: number): void {
    this.account.set({
      id_compte: id,
      solde,
      type_compte: this.mapCompteType(typeCompte),
      id_utilisateur: utilisateurId
    });
    this.hasAccount.set(true);
  }

  private mapCompteType(typeCompte: CompteTypeApi): 'bénéficiaire' | 'partenaire' | 'plateforme' {
    if (typeCompte === 'PARTENAIRE') {
      return 'partenaire';
    }
    if (typeCompte === 'PLATEFORME') {
      return 'plateforme';
    }
    return 'bénéficiaire';
  }

  private mapProfileRole(userType: string | undefined): 'bénéficiaire' | 'partenaire' | 'admin' {
    if (userType === 'ADMIN') {
      return 'admin';
    }
    if (userType === 'PARTNER') {
      return 'partenaire';
    }
    return 'bénéficiaire';
  }

  private mapApiStatus(statut: TransactionStatutApi): Transaction['statut'] {
    if (statut === 'COMPLETED') {
      return 'Complété';
    }
    if (statut === 'FAILED') {
      return 'Annulé';
    }
    return 'En attente';
  }

  private mapApiType(type: TransactionTypeApi): Transaction['type_transaction'] {
    if (type === 'ACHAT') {
      return 'Achat';
    }
    if (type === 'REMBOURSEMENT') {
      return 'Remboursement';
    }
    return 'Vente';
  }

  private mapTransactionApiToLegacy(item: TransactionApi): Transaction {
    return {
      id_transaction: item.idTransaction,
      id_transaction_str: `TRX-${String(item.idTransaction).padStart(3, '0')}`,
      client: `Client #${item.compteDestinationId}`,
      type_transaction: this.mapApiType(item.typeTransaction),
      montant: item.montant,
      date_transaction: new Date(item.dateTransaction),
      statut: this.mapApiStatus(item.statut),
      id_compte_source: item.compteSourceId,
      id_compte_destination: item.compteDestinationId
    };
  }

  private loadTransactionsForCompte(compteId: number): void {
    this.financeService.getTransactionsByCompteApi(compteId).subscribe({
      next: (items) => {
        this.transactions.set(items.map((item) => this.mapTransactionApiToLegacy(item)));
      },
      error: () => {
        this.apiError.set('Impossible de charger les transactions du compte.');
      }
    });
  }

  createAccount(): void {
    const userId = this.user().id_utilisateur;
    const initialBalance = Number(this.accountForm.initialBalance || 0);

    if (!userId || Number.isNaN(initialBalance) || initialBalance < 0) {
      this.apiError.set('Veuillez verifier les donnees du compte.');
      return;
    }

    this.loadingApi.set(true);
    this.apiError.set(null);

    this.financeService.createAccountApi({
      solde: initialBalance,
      typeCompte: this.accountForm.typeCompte,
      utilisateurId: userId
    }).subscribe({
      next: (created) => {
        this.financeService.getAccountByIdApi(created.idCompte).subscribe({
          next: (account) => {
            this.applyAccount(account.idCompte, account.solde, account.typeCompte, account.utilisateurId);
            this.loadTransactionsForCompte(account.idCompte);
            this.apiMessage.set('Compte financier cree avec succes.');
            this.loadingApi.set(false);
          },
          error: () => {
            this.applyAccount(created.idCompte, created.solde, created.typeCompte, created.utilisateurId);
            this.loadTransactionsForCompte(created.idCompte);
            this.apiMessage.set('Compte cree (lecture detail indisponible).');
            this.loadingApi.set(false);
          }
        });
      },
      error: () => {
        this.apiError.set('Echec de creation du compte financier.');
        this.loadingApi.set(false);
      }
    });
  }

  updateCurrentBalance(): void {
    if (!this.hasAccount()) {
      this.apiError.set('Aucun compte a mettre a jour.');
      return;
    }

    const current = this.account();
    const input = prompt('Nouveau solde:', String(current.solde));
    if (input === null) {
      return;
    }

    const newBalance = Number(input);
    if (Number.isNaN(newBalance) || newBalance < 0) {
      this.apiError.set('Le solde doit etre un nombre positif ou nul.');
      return;
    }

    this.financeService.updateAccountApi(current.id_compte, {
      solde: newBalance,
      typeCompte: this.accountForm.typeCompte,
      utilisateurId: current.id_utilisateur
    }).subscribe({
      next: (updated) => {
        this.applyAccount(updated.idCompte, updated.solde, updated.typeCompte, updated.utilisateurId);
        this.apiMessage.set(`Solde du compte mis a jour: ${updated.solde}.`);
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Echec de mise a jour du compte.'));
      }
    });
  }

  deleteCurrentAccount(): void {
    if (!this.hasAccount()) {
      return;
    }

    const current = this.account();
    const confirmed = confirm('Supprimer ce compte financier ?');
    if (!confirmed) {
      return;
    }

    this.financeService.deleteAccountApi(current.id_compte).subscribe({
      next: () => {
        this.hasAccount.set(false);
        this.transactions.set([]);
        this.selectedTransaction = null;
        this.apiMessage.set('Compte supprime avec succes.');
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Echec de suppression du compte.'));
      }
    });
  }

  refreshTransactions(): void {
    if (!this.hasAccount()) {
      this.apiError.set('Aucun compte actif pour rafraichir les transactions.');
      return;
    }

    this.loadTransactionsForCompte(this.account().id_compte);
    this.apiMessage.set('Liste des transactions rafraichie.');
  }

  createQuickTransaction(): void {
    if (!this.hasAccount()) {
      this.apiError.set('Veuillez creer un compte avant de creer une transaction.');
      return;
    }

    const current = this.account();
    const payload: CreateTransactionRequest = {
      typeTransaction: 'VENTE',
      montant: 100,
      compteSourceId: current.id_compte,
      compteDestinationId: current.id_compte,
      orderId: Date.now()
    };

    this.financeService.createTransactionApi(payload).subscribe({
      next: (tx) => {
        this.apiMessage.set(`Transaction #${tx.idTransaction} creee.`);
        this.viewTransaction(tx.idTransaction);
        this.loadTransactionsForCompte(current.id_compte);
      },
      error: () => {
        this.apiError.set('Echec de creation de transaction.');
      }
    });
  }

  viewTransaction(id: number): void {
    this.financeService.getTransactionByIdApi(id).subscribe({
      next: (tx) => {
        this.selectedTransaction = tx;
        this.apiMessage.set(`Transaction #${tx.idTransaction}: ${tx.typeTransaction} ${tx.montant}`);
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Impossible de charger le detail de la transaction.'));
      }
    });
  }

  loadCreditOperations(): void {
    const creditId = Number(this.selectedCreditId);
    if (!creditId) {
      this.apiError.set('Saisissez un Credit ID valide.');
      return;
    }

    if (!this.isKnownCredit(creditId)) {
      const known = this.availableCredits().map((credit) => credit.id).join(', ');
      this.apiError.set(`Credit inexistant (#${creditId}). Credits disponibles: ${known || 'aucun'}.`);
      return;
    }

    forkJoin({
      remboursements: this.financeService.getRemboursementsByCreditApi(creditId),
      regles: this.financeService.getReglesRemboursementByCreditApi(creditId)
    }).subscribe({
      next: ({ remboursements, regles }) => {
        this.remboursementsApi.set(remboursements);
        this.reglesApi.set(regles);

        if (remboursements.length === 0 && regles.length === 0) {
          this.apiMessage.set(`Aucune operation trouvee pour le credit #${creditId}.`);
        } else {
          this.apiMessage.set(`Operations chargees pour le credit #${creditId}.`);
        }
      },
      error: () => {
        this.apiError.set('Impossible de charger les operations de credit.');
      }
    });
  }

  createRemboursement(): void {
    const creditId = Number(this.remboursementForm.creditId);
    const montant = Number(this.remboursementForm.montant);
    const transactionId = this.remboursementForm.transactionId ? Number(this.remboursementForm.transactionId) : undefined;

    if (!creditId || !montant || montant <= 0) {
      this.apiError.set('Remboursement: creditId et montant valides sont obligatoires.');
      return;
    }

    if (!this.isKnownCredit(creditId)) {
      const known = this.availableCredits().map((credit) => credit.id).join(', ');
      this.apiError.set(`Credit inexistant (#${creditId}). Credits disponibles: ${known || 'aucun'}.`);
      return;
    }

    const payload: CreateRemboursementRequest = {
      creditId,
      montant,
      mode: this.remboursementForm.mode || 'automatique',
      transactionId
    };

    this.financeService.createRemboursementApi(payload).subscribe({
      next: (created) => {
        this.viewRemboursement(created.idRemboursement);
        this.loadCreditOperations();
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Echec de creation du remboursement.'));
      }
    });
  }

  viewRemboursement(id: number): void {
    this.financeService.getRemboursementByIdApi(id).subscribe({
      next: (item) => {
        this.apiMessage.set(`Remboursement #${item.idRemboursement}: ${item.montant}`);
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Impossible de charger le detail du remboursement.'));
      }
    });
  }

  createRegle(): void {
    const creditId = Number(this.regleForm.creditId);
    const valeur = Number(this.regleForm.valeur);
    if (!creditId || !valeur || valeur <= 0) {
      this.apiError.set('Regle: creditId et valeur valides sont obligatoires.');
      return;
    }

    if (!this.isKnownCredit(creditId)) {
      const known = this.availableCredits().map((credit) => credit.id).join(', ');
      this.apiError.set(`Credit inexistant (#${creditId}). Credits disponibles: ${known || 'aucun'}.`);
      return;
    }

    const payload: CreateRegleRemboursementRequest = {
      creditId,
      typeRegle: this.regleForm.typeRegle,
      valeur
    };

    this.financeService.createRegleRemboursementApi(payload).subscribe({
      next: (created) => {
        this.viewRegle(created.idRegle);
        this.loadCreditOperations();
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Echec de creation de la regle.'));
      }
    });
  }

  viewRegle(id: number): void {
    this.financeService.getRegleRemboursementByIdApi(id).subscribe({
      next: (regle) => {
        this.apiMessage.set(`Regle #${regle.idRegle}: ${regle.typeRegle} (${regle.valeur})`);
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Impossible de charger le detail de la regle.'));
      }
    });
  }

  updateRegle(regle: RegleRemboursementApi): void {
    const input = prompt('Nouvelle valeur de regle:', String(regle.valeur));
    if (input === null) {
      return;
    }

    const valeur = Number(input);
    if (Number.isNaN(valeur) || valeur <= 0) {
      this.apiError.set('Valeur de regle invalide.');
      return;
    }

    this.financeService.updateRegleRemboursementApi(regle.idRegle, {
      creditId: regle.creditId,
      typeRegle: regle.typeRegle,
      valeur
    }).subscribe({
      next: () => {
        this.apiMessage.set('Regle mise a jour.');
        this.loadCreditOperations();
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Echec de mise a jour de la regle.'));
      }
    });
  }

  deleteRegle(regle: RegleRemboursementApi): void {
    const confirmed = confirm(`Supprimer la regle #${regle.idRegle} ?`);
    if (!confirmed) {
      return;
    }

    this.financeService.deleteRegleRemboursementApi(regle.idRegle).subscribe({
      next: () => {
        this.apiMessage.set('Regle supprimee.');
        this.loadCreditOperations();
      },
      error: (err) => {
        this.apiError.set(this.extractApiError(err, 'Echec de suppression de la regle.'));
      }
    });
  }

  chooseCredit(creditId: number): void {
    this.selectedCreditId = creditId;
    this.remboursementForm.creditId = creditId;
    this.regleForm.creditId = creditId;
    this.apiMessage.set(`Credit #${creditId} selectionne.`);
  }

  private isKnownCredit(creditId: number): boolean {
    const knownCredits = this.availableCredits();

    // If list is unavailable, keep backend as source of truth.
    if (knownCredits.length === 0) {
      return true;
    }

    return knownCredits.some((credit) => credit.id === creditId);
  }
}