package tn.esprit.pi_back.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FinanceSummaryResponse {

    private long totalTransactions;
    private double totalRevenue;
    private double totalExpenses;
    private long totalAccounts;
    private long pendingTransactions;
    private long totalRemboursements;
}
