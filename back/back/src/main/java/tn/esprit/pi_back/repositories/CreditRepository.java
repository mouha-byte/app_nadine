package tn.esprit.pi_back.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.pi_back.entities.Credit;

public interface CreditRepository extends JpaRepository<Credit, Long> {
}
